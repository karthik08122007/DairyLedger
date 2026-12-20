# DairyLedger schema
Apply 202612190001_dairy.sql then 202612190002_server.sql once in an empty dairy namespace. Both use transactions. Stop on any name collision. Never reset a shared database.

The tenant UUID is the local shop UUID. Membership assigns an authenticated actor to that shop. Devices store a session fingerprint and revocation state. Attempts rate-limit requests. Profiles and logins support loopback development only.

The tables in src/model.ts map directly to the ledger tables in dairy. Rows keep validated JSON, with relational identifiers and constraints for ownership and references. A serial number is a reusable slot. The customer UUID owns all financial history. Amounts are integer paise. Sale lines preserve their recorded rates.

Staging holds numbered import parts. Changes orders accepted operations per tenant. Conflicts holds rejected work. Links and portal_sessions store digests. Complaints retain discussion history. Bills have a period key and version. Preferences, announcements, messages, subscriptions and deliveries support communication. Backups stores per-shop snapshots. See the migrations for exact constraints, grants and policies.
