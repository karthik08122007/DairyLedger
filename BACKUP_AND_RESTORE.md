# Recovery
Keep encrypted off-device copies of JSON exports. Server snapshots share the primary database and cannot protect against loss of that database. Schedule independent infrastructure backups and a recovery drill before commercial use.

Pause sales and sync all devices. Export pending work. Sign in again and select the intended shop snapshot. Verify its date and counts. Restore checks the digest, schema and tenant, creates a safety snapshot and replaces the selected shop in one transaction. It compares the restored data before commit, changes the sync epoch and records the event.

Review each device before reloading the restored shop. Reissue links and reconnect push subscriptions. Check balances, payment totals, complaints and bill versions. If necessary restore the safety snapshot. Authentication accounts are separate.

## Permanently deleting an archived ledger
Sync all devices while unlocked. In More → Past customers locate the correct name and balance. Delete Permanently opens a review. Download shop backup saves a private JSON copy of the local ledger before removal. It excludes server-only records such as complaint attachments. Keep it secure. Enter the local owner passcode and confirm the named customer and balance. Connected accounts require a cloud sign-in within five minutes. If requested, use More → Sync Centre to sign out and sign in again.

Deleting a ledger changes historical reports and removes the customer's data from DairyLedger's cloud snapshots. It leaves prior cash closing records and unrelated customers intact. The app keeps an internal deletion marker to prevent sync replay and rejects a ledger backup containing a previously deleted customer on that device. Previously downloaded files, independent copies and hosting-provider recovery history are outside this operation. Do not rely on deletion to erase separate exports.

Other connected devices process the deletion when next unlocked, online and running the updated app. Unsynced changes for that customer are discarded. Other customers' queued changes are retained. The device locks after applying the deletion.
