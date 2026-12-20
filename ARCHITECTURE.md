One Dexie database per local workspace (demo or real). Shop-scoped UUID records. Serial slots are permanent. Assignments link customer UUIDs over time. Sales own immutable item snapshots and optional receipts. Signed ledger entries determine balances. Reversal flags exclude superseded movements and preserve history. Atomic commands append audit and outbox identifiers. Phase 2 replays validated operations via authenticated PostgreSQL transactions with tenant RLS, idempotency keys and revision checks. Private customer access must be scoped by customer UUID and revocable server-side.

## Local design

- src/model.ts holds Zod validation, integer paise and quantity arithmetic, domain commands and IST dates. Quantity entries round half up to paise using BigInt intermediates. Rupee entries keep the exact charge and round only the displayed and stored ml or g. All financial references are UUIDs. A sale and its optional receipt deliberately share the same operation UUID in their respective stores.
- src/db.ts is the Dexie repository. Stores use id and shop_id, with relationship and business date indexes. Version 2 upgrades owner revision tracking and adds customer/date indexes to sales and payments. The seq field retains insertion order for same-day rates and postings. New history rows are appended using bulkAdd. Mutable profile and settings rows are updated by key. All stores commit together with an optimistic revision check. Reload a stale tab before resuming. Do not work in several tabs simultaneously.
- shops, owners and settings represent one local shop and one operator. The actor UUID equals the shop UUID in Phase 1. owners stores local lock metadata separately and never enters backups. src/auth.ts implements credential derivation. The demo uses its own IndexedDB name.
- serial_slots never shift. An archived customer keeps their UUID, number and ledger. serial_assignments records each assignment and release. Opening due and advance are signed adjustments. products and product_price_history hold rates by effective business date. sale_items keep rate and input snapshots.
- src/report.ts joins ledger_entries to sales, payments and adjustments. Each operation contributes sales minus receipts plus adjustments once. A negative balance represents advance. Exclude entries linked as originals by audit_logs. Corrections link immutable old and replacement IDs. A bill is a read-only projection. invoices is reserved for later issued documents. daily_closings stores cash snapshots. Re-close after a backdated change. notifications stores read keys for locally derived reminders. No background delivery is promised.
- React state owns an unlocked snapshot. App-local navigation intentionally resets on reload to the lock or Quick Sale. src/ui.tsx holds common controls, date ranges and CSV export. PDF code loads on demand from the offline cache. The service worker precaches compiled public assets. No API runtime caching is configured.

## Phase 2 roadmap

1. Introduce distinct authenticated owner IDs and shop memberships. Preserve local UUIDs when importing into PostgreSQL. Add composite shop constraints, RLS tests and server validation before allowing remote use.
2. Replace local snapshot reads with indexed queries and summarized projections for larger histories. sync_outbox currently contains audit operation IDs only. Add payloads, acknowledgments, retries, conflict resolution and server-side uniqueness before enabling synchronization.
3. Add encrypted cloud backup, account recovery and verified restore drills. Use server-controlled revocable links for one customer with access invalidation on archive. Add scheduled messaging only after consent and reliable server workflows. Leave subscription administration and inventory to subsequent phases.

## Limits

Records and reports currently load in memory. Test multi-year volumes before commercial use. Presets are positive integers in ml, g or whole rupees. Mobile contact fields accept ten digits. Bills are account statements, not tax-compliance certificates. Detailed physical-device testing and production access controls remain separate release gates.


## Phase 2
The React app commits offline work to Dexie v3. Replica exchanges ordered deltas with /api/dairy. The Node handler checks origin, identity and scope before running transactional PostgreSQL operations. Supabase provides production identity and PostgreSQL. Loopback development substitutes local credentials and embedded PostgreSQL. The customer page exchanges a private link for an account-scoped session. Vercel cron calls the same function for billing, reminders, backups and owner push.
