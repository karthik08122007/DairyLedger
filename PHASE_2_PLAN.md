# Implementation order
1. Preserve the owner UI and audit v2. Add SQL migrations, identity and tenant boundaries. Test with isolated PostgreSQL.
2. Introduce a new IndexedDB queue and cursor, batch migration, retries and review. Verify concurrent offline sales and payments.
3. Exchange customer credentials for temporary sessions. Return only scoped financial views.
4. Record complaints and apply authorized linked corrections. Reconcile overpayment as advance.
5. Issue versioned bills and enqueue reminders and announcements. Test repeat runs.
6. Verify recovery, performance, isolation, production PWA and deployment. Keep unavailable providers disabled.
