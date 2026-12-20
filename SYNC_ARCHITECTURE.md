# Synchronization
Local saves and pending operations commit together in IndexedDB. Each operation includes an ID, actor, device, shop, base revision and changed rows. An unlocked online client polls, retries with backoff and submits up to 30 operations. Pull pages carry up to 100 changes. Identical IDs are acknowledged on replay.

The server locks the tenant, checks the restore epoch, compares concurrent edits and validates ledger integrity. Each accepted change advances the revision. Conflicting assignments, prices or corrections stop replay. Save a review export before reloading a cloud copy. Reconcile unposted transactions individually against the cloud ledger to avoid double posting.

There is no guarantee of sync while the app is closed. Large shops need further testing because validation and initial downloads process complete ledgers.
