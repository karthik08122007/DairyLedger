import { afterEach, expect, test, vi } from "vitest";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { handler } from "./http.js";
import type { Run } from "./store.js";

const origin = "https://example.test";
const run: Run = (fn) =>
  fn(async (sql) => (sql.includes("attempts") ? [{ n: 1 }] : []));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
async function post(
  body: Record<string, string>,
  cookies: string[] = [],
  from = origin,
) {
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("SUPABASE_URL", "https://auth.example.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public-test");
  const req = Object.assign(new IncomingMessage(new Socket()), {
    method: "POST",
    body,
  });
  req.headers = {
    origin: from,
    "content-type": "application/json",
    cookie: cookies.map((c) => c.split(";")[0]).join("; "),
  };
  const res = new ServerResponse(req);
  let output = "";
  vi.spyOn(res, "end").mockImplementation((chunk: unknown) => {
    output = String(chunk);
    return res;
  });
  await handler(run)(req, res);
  return {
    status: res.statusCode,
    body: JSON.parse(output),
    cookies: (res.getHeader("Set-Cookie") || []) as string[],
  };
}
test("origin validation precedes authentication and cookie changes", async () => {
  const result = await post(
    { action: "login" },
    [],
    "https://different.example.test",
  );
  expect(result.status).toBe(403);
  expect(result.cookies).toEqual([]);
});
test("cloud sessions are cookie-only and renew before the next owner request", async () => {
  const user = {
    id: crypto.randomUUID(),
    email_confirmed_at: "2026-01-01",
    factors: [],
  };
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = [
    encode({ alg: "HS256", typ: "JWT" }),
    encode({
      exp: Math.floor(Date.now() / 1000) + 3600,
      sub: user.id,
      session_id: crypto.randomUUID(),
      aal: "aal1",
    }),
    "c2FtcGxl",
  ].join(".");
  let refreshes = 0;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/user")) return Response.json(user);
    if (url.includes("/logout")) return new Response(null, { status: 204 });
    if (url.includes("grant_type=refresh_token")) refreshes++;
    if (url.includes("/token?"))
      return Response.json({
        access_token: token,
        refresh_token: "refresh-" + refreshes,
        expires_in: 3600,
        token_type: "bearer",
        user,
      });
    throw Error("Unexpected endpoint");
  });
  const session = await post({
    action: "login",
    email: "owner@example.test",
    password: "temporary-test-only",
  });
  expect(session.body).toEqual({ signedIn: true });
  expect(session.cookies).toHaveLength(2);
  for (const c of session.cookies) {
    expect(c.startsWith("__Host-dairy-")).toBe(true);
    for (const flag of ["HttpOnly", "SameSite=Strict", "Secure", "Path=/"])
      expect(c).toContain(flag);
  }
  const renewed = await post(
    { action: "list" },
    session.cookies.filter((c) => c.includes("-refresh=")),
  );
  expect(renewed.body).toEqual({ actor: user.id, shops: [] });
  expect(refreshes).toBe(1);
  expect(renewed.cookies.some((c) => c.includes("refresh-1"))).toBe(true);
  expect((await post({ action: "factor" }, renewed.cookies)).status).toBe(200);
  const logout = await post({ action: "logout" }, renewed.cookies);
  expect(logout.status).toBe(200);
  expect(logout.cookies).toHaveLength(3);
  expect(logout.cookies.every((c) => c.includes("Max-Age=0"))).toBe(true);
});
test("PKCE verifier stays in a server-managed cookie through recovery", async () => {
  let challenged = false;
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    challenged = !!JSON.parse(String(init.body)).code_challenge;
    return Response.json({});
  });
  const result = await post({ action: "reset", email: "owner@example.test" });
  expect(result.status).toBe(200);
  expect(challenged).toBe(true);
  expect(result.body).toEqual({});
  expect(
    result.cookies.some(
      (c) => c.startsWith("__Host-dairy-pkce=") && c.includes("HttpOnly"),
    ),
  ).toBe(true);
});

test("new passwords are checked by prefix before registration, including padding and outages", async () => {
  const { createHash } = await import("node:crypto");
  const password = "example-credential-test";
  const digest = createHash("sha1")
    .update(password)
    .digest("hex")
    .toUpperCase();
  const { screenNewPassword } = await import("./password.js");
  let count = 5;
  vi.stubGlobal("fetch", async (url: string, options: RequestInit) => {
    expect(url).toBe(
      "https://api.pwnedpasswords.com/range/" + digest.slice(0, 5),
    );
    expect(options.body).toBeUndefined();
    expect(options.headers).toMatchObject({ "Add-Padding": "true" });
    return new Response(digest.slice(5) + ":" + count);
  });
  const result = await post({
    action: "register",
    email: "test@example.test",
    password,
  });
  expect(result.status).toBe(400);
  expect(result.body.error).toMatch(/known data breach/);
  count = 0;
  expect(await screenNewPassword(password)).toBe(password);
  vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
  await expect(screenNewPassword(password)).rejects.toThrow("unavailable");
});
