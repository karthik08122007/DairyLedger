import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { uid, check } from "../src/model.js";
import { secret, digest } from "./portal.js";
import type { SQL, RecordRow, Run, Identity } from "./store.js";
const derive = promisify(scrypt);
export async function throttle(run: Run, key: string, max: number) {
  const [v] = await run((q) =>
    q(
      "insert into attempts(key,n,expires) values($1,1,now()+interval '1 minute') on conflict(key) do update set n=case when attempts.expires<now() then 1 else attempts.n+1 end, expires=case when attempts.expires<now() then excluded.expires else attempts.expires end returning n",
      [digest(key)],
    ),
  );
  check(v.n <= max, "Try again in a minute");
}
export async function localLogin(q: SQL, input: RecordRow) {
  const email = z.string().email().parse(input.email).toLowerCase(),
    password = z.string().min(10).max(128).parse(input.password);
  const [profile] = await q("select * from profiles where email=$1", [email]);
  const salt = profile?.salt || randomBytes(16).toString("hex"),
    key = (await derive(password, salt, 64)) as Buffer;
  const actor = profile?.id || uid();
  if (input.action === "register") {
    check(!profile, "Cannot register");
    await q("insert into profiles values($1,$2,$3,$4)", [
      actor,
      email,
      salt,
      key.toString("hex"),
    ]);
  } else
    check(
      profile && timingSafeEqual(Buffer.from(profile.verifier, "hex"), key),
      "Invalid credentials",
    );
  const token = secret();
  await q("insert into logins values($1,$2,now()+interval '12 hours')", [
    digest(token),
    actor,
  ]);
  return { token, actor };
}
export async function identify(
  run: Run,
  token: string,
  name: string,
  local: boolean,
): Promise<Identity> {
  check(token, "Sign in again");
  if (local) {
    const [login] = await run((q) =>
      q("select actor,expires from logins where digest=$1 and expires>now()", [
        digest(token),
      ]),
    );
    check(login, "Sign in again");
    return {
      actor: login.actor,
      device: digest(token),
      name,
      authenticatedAt: new Date(login.expires).getTime() - 43200000,
    };
  }
  const url = process.env.SUPABASE_URL!,
    key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const res = await fetch(url + "/auth/v1/user", {
    headers: { apikey: key, Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(10000),
  });
  check(res.ok, "Sign in again");
  const user = await res.json();
  check(
    user.email_confirmed_at || user.phone_confirmed_at,
    "Verify your account",
  );
  const claims = JSON.parse(
    Buffer.from(token.split(".")[1], "base64url").toString(),
  );
  check(claims.sub === user.id && claims.session_id, "Invalid session");
  if (user.factors?.some((x: RecordRow) => x.status === "verified"))
    check(claims.aal === "aal2", "Verify second factor");
  const authenticatedAt = Math.max(
    0,
    ...(claims.amr || [])
      .filter((m: RecordRow) => ["password", "otp", "totp"].includes(m.method))
      .map((m: RecordRow) => Number(m.timestamp) * 1000),
  );
  return {
    actor: user.id,
    device: digest(claims.session_id),
    name,
    authenticatedAt,
  };
}
