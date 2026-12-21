# Daily processing and capacity checks

The authenticated Vercel cron publishes one message per shop at 04:30 UTC. Messages contain only the shop ID and business date. Each batch holds up to 50 messages. The publisher retries missing or failed results up to three total attempts using the same key. Check the API logs for "Unqueued daily jobs" after a scheduling failure. Replaying the authenticated cron on the same business date uses the same keys.

The dairy-daily consumer runs at most three jobs concurrently with five deliveries per message. Each shop locks only its own tenant for the billing and backup transaction. Push delivery runs separately after commit. Monitor worker errors, queue age, exhausted deliveries, daily backup timestamps, and database pool waits. Check failed shops individually before replaying. Network push acceptance is not exactly once.

Install the DairyLedger migrations in order through 202612210004_scope.sql. The separate legacy-advisors.sql patch belongs only to the existing shared project and is not a fresh-install migration. Existing installs retain the older download endpoint. Updated installs page by table and sequence, check the ledger version and deletion history, then validate the complete copy before saving. If records change during download, retry once writes settle. Paging limits response size but a device still needs memory for the full ledger.

Run npm test for the in-memory PostgreSQL checks. The scale test launches 200 portal sessions on one simulated shared address, checks 600 sales, reconstructs a ledger across pages, simulates partial queue rejection, and runs 200 shops plus a duplicate job. One shop has 200 customers and the other 199 each have one. The embedded database serializes transactions and the queue transport is simulated. These tests verify processing and isolation, not production latency or paid plan capacity. Use separate staging credentials for further throughput tests.

## 200 active businesses

The repeatable benchmark in bench/shops.mts needs an empty, disposable PostgreSQL 17 cluster on 127.0.0.1 port 56389, a temporary bench superuser and BENCHPASS in the environment. Start it with node --import tsx bench/shops.mts. The harness creates roles and tables and grants the local login lookup access to synthetic sessions. Never point it at an existing project. Stop and dispose of the test cluster afterward.

The test uses 200 owners, 30 customers per shop and seven days of history. It submits paced and simultaneous sales, concurrent five-sale offline batches and portal checks during billing and backup, then retries any outstanding work and checks replay and balances. It uses five foreground pools and one job pool on one machine. Each pool allows two active transactions. The benchmark measures local API performance and excludes hosted authentication, network latency, queue transport and web push. Its exit code signals any failed requests even if retries succeed.

Before taking a database connection, each server instance queues up to 128 additional transactions for up to 28 seconds. A busy response permits two staggered retries on sync and selected reads. Keep operation IDs stable on retries. Watch request times, exhausted queues, database connections and backup storage as shops grow.
