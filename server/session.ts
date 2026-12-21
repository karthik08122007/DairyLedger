import type { IncomingMessage, ServerResponse } from "node:http";
import { createClient, type Session } from "@supabase/supabase-js";
import { z } from "zod";
import { check } from "../src/model.js";
import { screenNewPassword } from "./password.js";
import { throttle } from "./auth.js";
import { request } from "./service.js";
import type { Run, RecordRow } from "./store.js";

const customerActions = ["exchange", "view", "complain", "reply", "read"];
const accountActions = [
  "login",
  "register",
  "reset",
  "phone",
  "otp",
  "newPassword",
  "code",
  "factor",
  "enroll",
  "verify",
];
export function sessionCookies(
  req: IncomingMessage,
  res: ServerResponse,
  local: boolean,
) {
  const prefix = local
    ? "dairy-local-" + process.env.PORT + "-"
    : "__Host-dairy-";
  const get = (key: string) => {
    const name = prefix + key + "=";
    const pair = req.headers.cookie
      ?.split(/;\s*/)
      .find((s) => s.startsWith(name));
    return pair ? decodeURIComponent(pair.slice(name.length)) : "";
  };
  const changes = new Map<string, string>();
  function set(key: string, value: string, seconds: number) {
    const cookie =
      prefix +
      key +
      "=" +
      encodeURIComponent(value) +
      "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
      seconds +
      (local ? "" : "; Secure");
    check(cookie.length < 4096, "Sign in again");
    changes.set(key, cookie);
    res.setHeader("Set-Cookie", [...changes.values()]);
  }
  function save(session: Session) {
    set("access", session.access_token, Math.max(1, session.expires_in - 60));
    set("refresh", session.refresh_token, 30 * 86400);
  }
  function clear() {
    for (const key of ["access", "refresh", "pkce"]) set(key, "", 0);
  }
  return { get, set, save, clear };
}
type Jar = ReturnType<typeof sessionCookies>;
function authClient(jar: Jar) {
  // Each request gets its own memory store. Only PKCE needs to survive an email redirect.
  const storage = new Map<string, string>();
  const verifier = "dairy-code-verifier";
  const code = jar.get("pkce");
  if (code) storage.set(verifier, code);
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        flowType: "pkce",
        storageKey: "dairy",
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: true,
        storage: {
          getItem: (key) => storage.get(key) ?? null,
          setItem(key, value) {
            storage.set(key, value);
            if (key === verifier) jar.set("pkce", value, 3600);
          },
          removeItem(key) {
            storage.delete(key);
            if (key === verifier) jar.set("pkce", "", 0);
          },
        },
      },
    },
  ).auth;
}
async function account(jar: Jar, input: RecordRow) {
  const auth = authClient(jar);
  const redirectTo = process.env.APP_ORIGIN + "/";
  const email = () => z.string().email().parse(input.email);
  const password = () => z.string().min(10).max(128).parse(input.password);
  const phone = () => {
    check(process.env.SMS_ENABLED === "true", "Access denied");
    return z
      .string()
      .regex(/^\+[0-9]{7,15}$/)
      .parse(input.phone);
  };
  switch (input.action) {
    case "login":
    case "register":
    case "code":
    case "otp": {
      const result =
        input.action === "login"
          ? await auth.signInWithPassword({
              email: email(),
              password: password(),
            })
          : input.action === "register"
            ? await auth.signUp({
                email: email(),
                password: await screenNewPassword(password()),
                options: { emailRedirectTo: redirectTo },
              })
            : input.action === "code"
              ? await auth.exchangeCodeForSession(
                  z.string().uuid().parse(input.code),
                )
              : await auth.verifyOtp({
                  phone: phone(),
                  token: z
                    .string()
                    .regex(/^\d{4,10}$/)
                    .parse(input.otp),
                  type: "sms",
                });
      check(!result.error, "Invalid credentials or expired code");
      if (result.data.session) jar.save(result.data.session);
      return { signedIn: !!result.data.session };
    }
    case "reset":
      check(
        !(await auth.resetPasswordForEmail(email(), { redirectTo })).error,
        "Check email and retry",
      );
      return {};
    case "phone":
      check(
        !(await auth.signInWithOtp({ phone: phone() })).error,
        "Check phone and retry",
      );
      return {};
  }
  const token = jar.get("access"),
    refresh = jar.get("refresh");
  if (input.action === "factor" && !refresh) return {};
  check(refresh, "Sign in again");
  const restored = token
    ? await auth.setSession({ access_token: token, refresh_token: refresh })
    : await auth.refreshSession({ refresh_token: refresh });
  const session = restored.data.session;
  check(!restored.error && session, "Sign in again");
  if (session.access_token !== token) jar.save(session);
  const factor = session.user.factors?.find(
    (f) => f.factor_type === "totp" && f.status === "verified",
  );
  const assurance = await auth.mfa.getAuthenticatorAssuranceLevel();
  check(!assurance.error, "Sign in again");
  if (input.action === "factor")
    return {
      factor: assurance.data.currentLevel === "aal2" ? undefined : factor?.id,
    };
  if (input.action === "verify") {
    const result = await auth.mfa.challengeAndVerify({
      factorId: z.string().uuid().parse(input.factor),
      code: z
        .string()
        .regex(/^\d{6}$/)
        .parse(input.code),
    });
    check(!result.error && result.data, "Verify your code and retry");
    jar.save(result.data);
    return {};
  }
  check(
    !factor || assurance.data.currentLevel === "aal2",
    "Verify second factor",
  );
  if (input.action === "enroll") {
    const result = await auth.mfa.enroll({ factorType: "totp" });
    check(!result.error && result.data, "Check authenticator settings");
    return { id: result.data.id, qr: result.data.totp.qr_code };
  }
  check(input.action === "newPassword", "Access denied");
  check(
    !(await auth.updateUser({ password: await screenNewPassword(password()) }))
      .error,
    "Check password and retry",
  );
  return {};
}

export async function handleSession(
  run: Run,
  jar: Jar,
  body: RecordRow,
  bearer: string,
  ip: string,
  local: boolean,
) {
  const action = z.string().max(40).parse(body.action);
  if (customerActions.includes(action))
    return request(run, body, bearer, ip, local);
  if (accountActions.includes(action)) {
    if (local) {
      check(action === "login" || action === "register", "Access denied");
      const result = (await request(run, body, "", ip, true)) as {
        token: string;
      };
      jar.set("access", result.token, 43200);
      return { signedIn: true };
    }
    if (action === "login" || action === "register") {
      await throttle(run, ip + ":account:" + action, 240);
      const subject = z
        .string()
        .trim()
        .max(320)
        .parse(body.email)
        .toLowerCase();
      await throttle(run, "account:" + action + ":" + subject, 10);
    } else
      await throttle(
        run,
        ip + ":account:" + action,
        action === "factor" ? 60 : 10,
      );
    return account(jar, body);
  }
  let token = jar.get("access");
  const refresh = jar.get("refresh");
  try {
    if (!local && !token && refresh) {
      await throttle(run, ip + ":refresh", 60);
      const { data, error } = await authClient(jar).refreshSession({
        refresh_token: refresh,
      });
      check(!error && data.session, "Sign in again");
      token = data.session.access_token;
      jar.save(data.session);
    }
    const result = await request(run, body, token, ip, local);
    if (action === "logout" && !local && token) {
      await fetch(process.env.SUPABASE_URL + "/auth/v1/logout?scope=local", {
        method: "POST",
        headers: {
          apikey: process.env.SUPABASE_PUBLISHABLE_KEY!,
          Authorization: "Bearer " + token,
        },
        signal: AbortSignal.timeout(10000),
      });
    }
    return result;
  } finally {
    if (action === "logout") jar.clear();
  }
}
