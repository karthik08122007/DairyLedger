import { check, uid } from "./model";
async function derive(pin: string, salt: string) {
  const enc = new TextEncoder(),
    key = await crypto.subtle.importKey(
      "raw",
      enc.encode(pin),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
  return Array.from(
    new Uint8Array(
      await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          hash: "SHA-256",
          iterations: 600000,
          salt: enc.encode(salt),
        },
        key,
        256,
      ),
    ),
  ).join("-");
}
export async function credential(pin: string, confirm: string, id: string) {
  check(
    /^\d{6,}$/.test(pin) && pin === confirm,
    "Enter matching numeric passcodes of at least six digits",
  );
  const salt = uid();
  return {
    id,
    shop_id: id,
    salt,
    hash: await derive(pin, salt),
    attempts: 0,
    until: 0,
    revision: 0,
  };
}
export type Owner = Awaited<ReturnType<typeof credential>>;
export async function verify(o: Owner, pin: string) {
  check(Date.now() >= o.until, "Too many attempts. Wait a minute and retry.");
  return o.hash === (await derive(pin, o.salt));
}
