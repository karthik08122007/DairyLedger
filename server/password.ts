import { createHash } from "node:crypto";

// Pwned Passwords range protocol. Only the five-character prefix leaves this server.
// SHA-1 is used for the public lookup protocol only, never to store credentials.
export async function screenNewPassword(value: string) {
  const hash = createHash("sha1")
    .update(value, "utf8")
    .digest("hex")
    .toUpperCase();
  let match = false;
  try {
    const response = await fetch(
      "https://api.pwnedpasswords.com/range/" + hash.slice(0, 5),
      {
        headers: {
          "Add-Padding": "true",
          "User-Agent": "DairyLedger-Password-Check",
        },
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) throw Error();
    const lines = (await response.text()).trim().split(/\r?\n/);
    if (
      !lines.length ||
      lines.some((line) => !/^[A-F0-9]{35}:\d+$/i.test(line))
    )
      throw Error();
    match = lines.some(
      (line) =>
        line.slice(0, 35).toUpperCase() === hash.slice(5) &&
        Number(line.slice(36)) > 0,
    );
  } catch {
    throw Error("Try again shortly. Password safety check unavailable.");
  }
  if (match)
    throw Error(
      "Choose a different password. This one appears in a known data breach.",
    );
  return value;
}
