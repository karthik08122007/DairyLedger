# Security review
The deployment requires HTTPS, same-origin JSON requests, validated bearer sessions, restricted database roles, tenant policies and private, uncached API responses. Token holders have access until expiry or revocation. Keep link fragments, exports, authentication tokens and credentials out of logs and tickets.

Residual risks include offline device access, browser storage loss, shared-project configuration, broad server credentials and large request sizes. Review provider redirects, database privileges, rate limits, retention, incident handling, independent backups and real-device revocation before admitting customers. Local isolation tests alone cannot certify a production installation.

## Review 1
- 3.1 confirmed. Owner access and refresh tokens are handled by the server. The local development handler also returns only sign-in status. The app removes only the previous owner session keys. This upgrade does not revoke provider tokens on devices still running an older version.
- 3.2 checked on the existing production hostname. HSTS was already present at the edge. Vercel configuration now explicitly preserves the same two-year policy.
- 3.3 confirmed. Stylesheets and network connections are restricted to the app origin. Images use CSS sizing and report bars use native progress elements. The policy retains the restrictions on frames, objects and base URLs.
- 3.4 checked against the production alias and GitHub commit. The pre-update release matched fb37293507e78cf47d855e4cdbada150336a0388. Verify each release by matching the production alias Git SHA to main.
- Exact Origin validation and JSON-only POST remain mandatory. Owner cookies do not prevent malicious script from performing actions within an already open app. Keep the device lock enabled. Independent exports are outside this session policy.

## Advisor review

The DairyLedger server screens new and replacement passwords through the padded Pwned Passwords range protocol (https://haveibeenpwned.com/API/v3). It sends only the first five hexadecimal characters of the lookup hash and checks the returned suffixes locally. If the service is unavailable, registration and password changes must be retried later. Existing sign-ins are unaffected. This application check does not cover direct Supabase Auth calls or the older application. Project-wide leaked password protection is a separate setting.

The shared legacy schema still permits kiosk lookup and entry creation for unsigned visitors. PIN verification returns false without authentication. Do not assume a generic function permission warning proves an owner operation succeeded. Changes to the older app's kiosk identity model require a compatible kiosk update. The legacy SQL patch is specific to the reviewed baseline, with tests comparing policy behavior on synthetic identities. Retain newly created indexes until a representative usage window has been observed.
