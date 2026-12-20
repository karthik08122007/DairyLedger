# Owner access
A passcode unlocks one local shop. Cloud sign-out and revocation leave local records intact. Use device encryption and an OS lock.

Production uses Supabase Auth. The API checks the user remotely, requires verified email or phone and identifies the session. Verified authenticator users must present a second factor. Account security includes enrollment and password change. Password reset and registration require the deployed origin on the redirect allowlist. SMS requires an enabled provider. Restore requires a sign-in within five minutes.

Local mode binds to loopback and uses scrypt with individual salts and 12-hour bearer sessions. Never expose that service to the internet. Hosted verification, password recovery, SMS and authenticator flows still require provider tests.

## Session storage update
The updated app removes the legacy DairyLedger local session and Supabase session keys on startup. It leaves the device passcode, IndexedDB, sync queue and workspace selection intact. After updating, unlock the existing shop and sign back in through More → Sync Centre using the same account. Never clear site data to fix a sign-in issue.

The browser talks to /api/dairy for owner authentication. The production API stores owner tokens in host-only HttpOnly, Secure, SameSite=Strict cookies. Access expires just before the provider token. A separate refresh cookie rotates on renewal and expires after 30 days without renewal. PKCE email flows use an hour-long verifier cookie. Loopback development uses a port-named HttpOnly cookie with a 12-hour lifetime. Customer links use a separate in-memory session. Portal requests omit owner cookies.
