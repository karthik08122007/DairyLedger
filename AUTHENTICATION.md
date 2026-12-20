# Owner access
A passcode unlocks one local shop. Cloud sign-out and revocation leave local records intact. Use device encryption and an OS lock.

Production uses Supabase Auth. The API checks the user remotely, requires verified email or phone and identifies the session. Verified authenticator users must present a second factor. Account security includes enrollment and password change. Password reset and registration require the deployed origin on the redirect allowlist. SMS requires an enabled provider. Restore requires a sign-in within five minutes.

Local mode binds to loopback and uses scrypt with individual salts and 12-hour bearer sessions. Never expose that service to the internet. Hosted verification, password recovery, SMS and authenticator flows still require provider tests.
