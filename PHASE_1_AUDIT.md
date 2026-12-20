# Phase 1 audit

Inspected the existing React/Vite checkout, owner forms, reports, statements, PWA, Dexie v2 repository, package lock and Chrome/Vitest suites.

Working paths include PIN setup and lock, separate demo, fixed slots and assignment history, multi-line sales, paid/partial/credit, receipts and advances, corrections and voids, customer profiles, daily/monthly registers, prices, reporting, closing, CSV, PDF, JSON recovery and offline shell. The previous tests cover synthetic examples, not all device combinations.

Partial features include computed statements without issued versions, local notifications without delivery, audit links without remote identities and a sync_outbox that references audit IDs without payloads. Full history is materialized on unlock. The local PIN is a convenience lock and neither encrypts storage nor supplies tenant authorization.

Integration defects include a paid correction losing the overpaid amount if replaced with a smaller payment, no conflict preservation across devices, plaintext exported records and a restore path that could overwrite unsent work if reused after cloud connection. Phase 2 must preserve received cash, isolate restore, add durable operations and keep credentials outside exported business data.

Missing dependencies include a PostgreSQL environment, verified identity provider, server-side RLS and mutation service, private portal sessions, scheduler, private backup storage, VAPID and optional messaging providers. No live customer data is needed for development.
