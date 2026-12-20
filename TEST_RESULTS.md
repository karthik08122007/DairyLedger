# Production checks · 19 Dec 2026

- TypeScript and ESLint passed. Vite produced dist, with 21 entries in the Workbox precache. Build warnings concerned third-party annotations and module directives.
- Vitest passed 13/13. Tests cover UUID reassignment, archived collections, multiple visits, partial and advance payments, rate scheduling, rupee rounding, walk-ins, reconciliation, linked corrections, Indian date boundaries, rollback, isolated restore, schema upgrade and rejection of stale writes.
- Playwright passed 2/2 in Windows Chrome against local production output. Checked manifest parsing, icon dimensions, service worker control, install prompt, offline page reload, offline customer creation, billing and collection, closing and reopening the page, offline PDF download, export and restore, archiving and reassignment, and walk-in checkout. Chrome installed in an isolated profile with windowed display selected and launched standalone online and again offline. The test removed that installation.
- Checked document width and checkout action bounds at 360, 390, 430, 768, 1366 and 1920 CSS pixels. Checked primary navigation screens for horizontal page overflow at 360. Inspected desktop setup and checkout screenshots.
- The private Sites copy loaded the owner onboarding form. Browser tests ran on localhost. No physical Android/iOS installation, keyboard, printer, WhatsApp delivery, long-running load benchmark, or live service worker upgrade across releases was verified. No checkout speed guarantee. Repeat device and offline testing on the final stable origin before a commercial rollout.
- Vercel production returned HTTP 200 in a fresh Chrome profile. Verified DairyLedger onboarding, standalone manifest, service worker activation and successful reload after disabling networking. Run node browser/hosted.mjs to repeat.
- Simplified interface release. TypeScript, ESLint, 13 unit and integration checks and both offline and standalone Chrome tests passed. Checkout layout checked with a bill present at six widths.

## Phase 2 local production build
- npm installation, TypeScript, lint and Vite build passed. Workbox includes 24 files. The main bundle exceeds the 500 kB warning threshold. The Workbox glob override cleared four moderate findings. npm audit reported zero remaining.
- Vitest passed 22/22 including the original 13. Embedded PostgreSQL applied both migrations. Checks covered two tenants with identical serials, the server role, migration retry, idempotent replay, concurrent edits, 200 bills, late changes, settlement, backup restoration and stale authentication.
- Chrome passed 3/3 in 36.4 seconds. In addition to installation and offline checks, two browser contexts shared a local server. Ten offline sales and five payments were replayed alongside an independent payment. Both accounts showed ₹860. A complaint correction produced ₹780 and a revoked link was denied. The observed 75 ms checkout confirmation is one local measurement.
- No production database write, real customer transfer, provider authentication or external message delivery was tested. Browser contexts do not establish real handset performance.

## Production verification
Both migrations completed in a separate schema with 39 tables. All 12 pre-existing public tables were still present. A verified TLS session as the restricted login returned zero unscoped shops after switching to the runtime role. The API rejected unauthenticated owner access and a missing customer token. Supabase email sign-in and registration are enabled.

The first hosted two-browser test exceeded 25 seconds during replay. The database eventually held 17 changes including all six receipts, with zero conflicts. The app was redeployed with one batched ledger read and a Mumbai function region. A further local retry test verified one backup and one notice across two scheduled runs. The updated suite passed 23/23, lint and TypeScript.

The Mumbai deployment reached ₹860 on both devices within the original replay timeout. The test exposed a delayed view response that closed an open complaint form. The subsequent release preserves the form across view updates and ignores late responses after closing the account. Vercel listed /api/dairy at 04:30 UTC daily. A fresh hosted Chrome profile verified the manifest and offline reload after allowing up to 90 seconds for installation.

Final deployment 3xZdJoQZhYGqVuSQ9J1jzdbVZq2o passed the live two-device browser test in 30.3 seconds. Synthetic owner sign-in, shop import, second-device download, sale, offline replay, concurrent collection, matched ₹860 balances, private portal, approval to ₹780 and link revocation passed. One local checkout confirmation took 54 ms. Final hosted manifest and offline reload passed. The three temporary Auth identities and their synthetic shops were removed. No real customer records were migrated.

## Navigation and responsive layout
All 23 unit and database checks and four Chrome scenarios passed after the navigation update. The navigation scenario covers Home fallback, customer search retention, Account → Statement, browser Back and Forward, Edit customer, Register search restoration and all eight unconnected More menu destinations. Rectangle checks cover the heading, account actions and register controls at widths of 320, 360, 390, 768, 1366 and 1920 CSS pixels. Large tables remain horizontally scrollable inside their cards. These are Chrome viewport checks, not physical device tests.

## Archived ledger deletion
25 unit and database checks and all six local Chrome scenarios passed. The new tests cover active-account rejection, a changed balance or revision, recent authentication, membership, restoration of a sanitized snapshot, independent serial reuse, offline queue preservation, incorrect device passcode, backup download, cancellation and deletion across two Chrome contexts. The cloud path used a local embedded PostgreSQL test database.
