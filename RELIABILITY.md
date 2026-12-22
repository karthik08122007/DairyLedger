# Five-year reliability trial

## What was measured

One synthetic shop, 200 customers, January 2021 through December 2025. A local PostgreSQL 17 instance ran the application migrations. Monthly batches used the sale, payment, audit, validation, reporting and statement code. Each customer bought one litre daily for ₹80. Half paid immediately in cash and half settled at month end by UPI.

| Check | Result |
| --- | --- |
| Days including leap day | 1,826 |
| Sales | 365,200 |
| Payments | 188,600 |
| Monthly statements | 12,000 |
| Sales and receipts, each | ₹2,92,16,000 |
| Customer balances at each month end | All zero |
| Two snapshots of unchanged history | 5,453 blocks and 249 MB after each |
| Local database after snapshots | 1,605 MB |
| First and second verified backups | 106 and 58 seconds |
| Full rebuild and check | 280 seconds |
| Recovery with unchanged blocks retained, including check | 91 seconds |

After an immediate database shutdown during an uncommitted test log write, the log marker was absent and all counts and balances matched. The recovery checks compare transaction totals and the restored data against the snapshot hashes. A separate extra paid sale through the owner sync handler took 1,595 ms. Replaying the same operation took 43 ms and did not duplicate it. Restoring removed that extra transaction.

The original fixture omitted the empty list of disputed entries from monthly bills. The first billing run issued 12,000 revisions. Comparing every pair showed only the empty field differed. The retry issued no further revisions. The fixture now includes the field.

## Operational limits

These are local timings. Monthly batches omit normal per-sale change history and multi-device traffic. Plan for additional storage for sync records, indexes, retained changes and maintenance. A real shop may need more space. The run did not model five years of continuous uptime or load the full history into a phone. Opening a large register, importing a large JSON file, full downloads, corrections and permanent erasure can still need substantial memory. A backup or restore can delay cloud writes to that shop. Full rebuilds can approach or exceed the hosted five-minute limit. Check cloud status before repeating an interrupted restore.

Keep regular independent exports in a secure place. The JSON is unencrypted. The verified snapshots live in the same database and cannot cover loss of that entire database. Browser storage protection depends on the browser granting permission. Never clear local data with pending changes.

## Repeating the test

Use a disposable empty PostgreSQL instance with a local bench administrator, database postgres, loopback port 56391 and a unique BENCHPASS environment variable. The script does not use the production connection string. Run from the repository root with dependencies installed.

1. Run `node --import tsx bench/five-years.mts seed`. At INTERRUPT_READY immediately stop only this temporary cluster with PostgreSQL immediate shutdown mode, then restart it.
2. Run `node --import tsx bench/five-years.mts check` to reconcile and compare verified snapshots.
3. Run `node --import tsx bench/five-years.mts restore append` to send a sale twice and recover the earlier state.
4. Shut down and remove the disposable cluster. Keep credentials and test logs out of source control.

For releases apply the additive backup table migration before the app. Leave the table in place on rollback. Older code cannot read version 2 snapshots, so suspend restore and permanent erasure until compatible code is running.
