# DairyLedger

## Phase 2

Run npm run build followed by npm run local to use the complete local test server at http://127.0.0.1:4290. Use synthetic records only. For cloud setup see DEPLOYMENT.md and DATA_MIGRATION.md. Check PHASE_2_STATUS.md before using any live service.

## Offline-only edition

Phase 1 is an offline-first owner application. Use one stable HTTPS address, one browser profile and one primary device per shop. Each host, port and browser profile has its own database. The private Sites copy, local preview, Vercel and installed apps may have separate data. Transfer by backup before switching. Avoid live billing on temporary URLs.

## Run locally

Use Node 24 and npm. From this directory run the following commands.

```sh
npm ci
npm run dev
```

To run the production service worker and installation flow use the following commands instead.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4288 --strictPort
```

Open http://127.0.0.1:4288. For hosting, serve the contents of dist at the root of a dedicated HTTPS origin. No backend credentials or environment variables are required. Keep sw.js revalidating. Only use an available update once unsaved edits are finished.

## Install

Open the final HTTPS address online in a regular browser. Sign in to the host if required. Let the first load finish. On Android Chrome use Settings → Install app or Chrome's menu. On iPhone Safari use Share → Add to Home Screen and enable Open as Web App where offered. In desktop Chrome or Edge choose Install from the address bar or browser menu, select windowed mode and launch from Applications. Test a reload in airplane mode before taking real orders. Browser storage permission and installation prompts are controlled by the browser.

## Counter guide

1. Choose Explore demo shop to create a separate sample shop with your own passcode. Exit demo returns to the real workspace. For a new shop enter the actual rates, contact information and at least six passcode digits. No sample sales enter the real register.
2. Add customers through Customers or download the CSV template in More → Settings → Backup and files. Keep the column order serial,name,mobile,due,advance. Use ten digits or leave mobile blank. Enter opening amounts in rupees. Do not supply both due and advance. Allocate enough vacant slots before importing.
3. In Quick Sale enter an assigned number such as 001, choose product and tap a preset. Choose Pay later, Paid or Part paid. Check projected dues and save. Tap a bill item to edit it. Select Other for a custom amount. Tap Today to change the sale date. Alt+1 through Alt+9 add the corresponding available preset. Ctrl+Enter saves when focus is in checkout. Alt+S, Alt+R, Alt+P and Alt+L open sale, register, payments and lock respectively.
4. Use Payments for old dues or advances. Open an archived profile to collect against the original UUID. In Register → Transactions choose Correct or Void and give a reason. To replace a product remove the old line and add the intended product. Each correction preserves the original. A short Undo also records a reversal.
5. Use More → Monthly bills → Preview or open a customer and select a date range for weekly or custom bills. Download PDF uses Rs. for portability. Use Print for Unicode names or the ₹ symbol. Review the WhatsApp draft and recipient before sending. Reports includes daily cash counts and audit history.
6. In More → Prices select an effective day. Initial prices cover earlier dates. Latest entry wins on equal effective dates. Daily dues fall on the first unpaid day, weekly on day seven, monthly on that month's last day. Flexible accounts have no automatic due date. These conventions never add charges.

## Protect and restore records

Export JSON from More → Settings → Backup and files at each closing and before updates or device changes. Save it in a secure location away from the device and verify the file exists. The export date records a requested download. CSV exports cannot restore the database. JSON and CSV contain private unencrypted business information.

On a fresh device set up an empty shop and passcode first. Use the corresponding real or demo workspace. In More → Settings → Backup and files choose Restore JSON, accept the existing backup offer, compare shop and counts, then explicitly confirm replacement. Restore validates before a single replacement transaction. It keeps the receiving passcode. Check the daily register, customer balance and price history against the original before retiring it.

The passcode is a local screen lock using salted PBKDF2-SHA256 with 600,000 iterations. Five incorrect attempts trigger a one-minute delay. It does not encrypt IndexedDB or protect against anyone controlling the profile or developer tools. Cloud features require a configured Phase 2 backend and a connected account. Site data deletion, storage eviction or device loss can destroy local records. Storage persistence is requested where supported.

## Reproduce checks

Run npm run lint, npm test, npm run build, then npm run e2e. The browser tests use installed Chrome, a disposable profile and port 4196. They install and remove a temporary test PWA. See TEST_RESULTS.md and ARCHITECTURE.md.

## Production hosting

Use https://dist-six-rose-83.vercel.app/ as the primary Vercel address. The Vercel project is named dist. Its static deployment contains the compiled app only. Preserve this origin to retain access to local data. A new build may clear the generated dist directory. Link to the existing Vercel project before redeploying if the CLI metadata has been cleared. No Git auto-deploy is configured. The original owner-private Sites copy is independent.


