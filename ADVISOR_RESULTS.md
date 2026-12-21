# Capacity and Supabase review, 21 December 2026

## Scope

The original and updated 200-shop runs used PostgreSQL 17.12 on loopback with synthetic owners. Each shop began with 30 customers, seven days of history and 210 sales. Five foreground pools and one job pool each allowed two connections. The client sent one sale per shop over 60 seconds, another at the same instant for all shops, then concurrent offline batches of five sales each. The last stage also ran three daily job workers and 15 concurrent portal readers. The previous run used commit 8edcac8.

The test directly invoked the daily job function. Real Supabase Auth, hosted queue delivery, mobile network delay and Vercel scaling are outside this benchmark. Timing varies across local runs. Do not infer service guarantees or maximum capacity from one run.

## First-attempt results

The last column gives the time within which 95% of successful requests finished on the updated build.

| Scenario | Previous | Updated | 95th percentile |
| --- | ---: | ---: | ---: |
| Sales over a minute | 200/200 | 200/200 | 281 ms |
| Simultaneous sale syncs | 101/200 | 200/200 | 6.54 s |
| Customer portal before jobs | 200/200 | 200/200 | 495 ms |
| Offline batches during jobs | 186/200 | 200/200 | 4.67 s |
| Portal during jobs | 162/200 | 200/200 | 6.09 s |
| Billing and backup jobs | 200/200 | 200/200 | 855 ms |

All 200 daily jobs completed in 33.88 seconds together. The slowest portal check during processing took 9.07 seconds. A prior intermediate build showed more variation, with a slowest portal check of 20.53 seconds. Monitor latency before expanding a rollout.

The final run recorded 43,400 sales, 21,600 payments, 6,000 bills, 1,400 changes, 200 shops with backups and zero conflicts. Replaying the last operation in every shop preserved the expected revision, shop ID, sales count and first customer balance. No retry batches were needed. The database occupied 197 MB with one round of backups. Longer histories and retained snapshots still require capacity planning.

## Live Advisor results

| Finding | Before | After |
| --- | ---: | ---: |
| Anonymous privileged function warnings | 8 | 3 |
| Authenticated privileged function warnings | 8 | 7 |
| Project-wide password protection warning | 1 | 1 |
| Repeated identity check warnings | 3 | 0 |
| Overlapping policy warnings | 3 | 0 |
| Missing foreign-key indexes | 13 | 0 |
| Indexes with no observed use | 11 | 24 |

The 13 new indexes had no recorded reads at the time of the final scan. Keep them under observation. No indexes were dropped. The remaining function warnings are in the legacy public schema. The anonymous kiosk still allows customer lookup and entry creation. The PIN verification function returns false for an anonymous caller. Signed-in functions still require their internal authorization checks. No legitimate kiosk calls were run against live customer records.

The server now screens new DairyLedger passwords without changing the shared Supabase Auth setting. This is application-level coverage only. See SECURITY.md for details.
