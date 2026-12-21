# Daily processing and capacity checks

The authenticated Vercel cron publishes one message per shop at 04:30 UTC. Messages contain only the shop ID and business date. Each batch holds up to 50 messages. The publisher retries missing or failed results up to three total attempts using the same key. Check the API logs for "Unqueued daily jobs" after a scheduling failure. Replaying the authenticated cron on the same business date uses the same keys.

The dairy-daily consumer runs at most three jobs concurrently with five deliveries per message. Each shop locks only its own tenant for the billing and backup transaction. Push delivery runs separately after commit. Monitor worker errors, queue age, exhausted deliveries, daily backup timestamps, and database pool waits. Check failed shops individually before replaying. Network push acceptance is not exactly once.

No schema migration is required. Existing installs retain the older download endpoint. Updated installs page by table and sequence, check the ledger version and deletion history, then validate the complete copy before saving. If records change during download, retry once writes settle. Paging limits response size but a device still needs memory for the full ledger.

Run npm test for the in-memory PostgreSQL checks. The scale test launches 200 portal sessions on one simulated shared address, checks 600 sales, reconstructs a ledger across pages, simulates partial queue rejection, and runs 200 shops plus a duplicate job. One shop has 200 customers and the other 199 each have one. The embedded database serializes transactions and the queue transport is simulated. These tests verify processing and isolation, not production latency or paid plan capacity. Use separate staging credentials for further throughput tests.
