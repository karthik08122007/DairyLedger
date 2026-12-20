You are continuing the development of DairyLedger, a
commercial, multi-tenant dairy retail billing Progressive
Web Application (PWA).

You are acting as a senior full-stack engineer, backend
architect, database engineer, cybersecurity engineer,
cloud infrastructure engineer and product designer.

We are now beginning PHASE 2.

Read this complete document before implementation.

IMPORTANT:

Do not recreate the existing application from scratch.

Do not replace the existing frontend unnecessarily.

Do not remove working Phase 1 functionality.

Do not destroy existing customer records or transactions.

Do not replace functional features with mock implementations.

Do not introduce breaking changes without a migration plan.

Inspect the existing project, source code, documentation,
database structure, dependencies and implemented features
before making modifications.

Preserve the existing visual identity and improve it only
where necessary.

============================================================
1. PROJECT CONTEXT
============================================================

Application name:
DairyLedger.

Business model:
Multi-tenant SaaS.

Target market:
Indian retail dairy shop owners.

Platform:
Installable Progressive Web Application.

Devices:
Android, iOS, Windows, laptops, desktops and tablets.

Currency:
Indian Rupee (₹).

Timezone:
Asia/Kolkata.

Language:
English.

Each dairy shop typically manages approximately 200
registered customers.

Customers physically visit the dairy shop.

There is no home delivery requirement.

Products:

1. Buffalo milk.
2. Cow milk.
3. Curd.

Milk is measured in litres and millilitres.

Curd is measured in kilograms and grams.

Customers may purchase multiple times per day.

Customers may pay daily, weekly, monthly, partially
or in advance.

The owner manually records cash, UPI, bank transfer
and other payments.

The existing application uses permanent serial numbers.

Removing a customer must leave their serial number vacant.

Reassigning a serial number must never transfer the previous
customer's financial records to the new customer.

The business objective is to sell DairyLedger to multiple
independent dairy shop owners through subscriptions.

============================================================
2. PHASE 1 EXISTING FUNCTIONALITY
============================================================

The intended Phase 1 features include:

- Installable PWA.
- Offline application functionality.
- IndexedDB local database.
- Owner onboarding.
- Owner passcode lock.
- Dashboard.
- Permanent serial numbers.
- Customer management.
- Archived customers.
- Buffalo milk billing.
- Cow milk billing.
- Curd billing.
- Quantity-based billing.
- Rupee-based billing.
- Customizable billing presets.
- Walk-in billing.
- Multiple transactions per day.
- Credit purchases.
- Partial payments.
- Advance payments.
- Customer ledger.
- Daily register.
- Monthly register.
- Transaction register.
- Product price management.
- Historical price preservation.
- Monthly invoices.
- Weekly statements.
- PDF generation.
- Manual WhatsApp sharing.
- Outstanding accounts.
- Business reports.
- Transaction corrections.
- Audit history.
- Daily closing.
- Local backup and restore.
- Responsive mobile and laptop layouts.

Inspect the actual repository.

Do not assume every feature has already been completed.

Create a PHASE_1_AUDIT.md file describing:

- Completed features.
- Partially implemented features.
- Missing features.
- Existing bugs.
- Database limitations.
- Security limitations.
- Dependencies required for Phase 2.

Fix critical issues that prevent Phase 2 integration.

Preserve all working functionality.

============================================================
3. PHASE 2 OBJECTIVES
============================================================

Implement the following:

1. Cloud database.
2. Secure owner authentication.
3. Multiple independent dairy businesses.
4. Strict tenant data isolation.
5. Cross-device synchronization.
6. Offline-first cloud synchronization.
7. Existing local data migration.
8. Customer private access links.
9. Customer portal.
10. Customer purchase verification.
11. Quantity mismatch complaints.
12. Complaint management.
13. Automatic monthly billing.
14. Automatic weekly statements.
15. Customer payment reminders.
16. Price increase notifications.
17. Owner notifications.
18. Web push notifications.
19. WhatsApp sharing.
20. Cloud backups.
21. Data recovery.
22. Security hardening.
23. Production deployment.
24. Automated testing.
25. Monitoring and error handling.

The application must continue performing local billing
when internet connectivity is unavailable.

============================================================
4. TECHNOLOGY AND INFRASTRUCTURE
============================================================

Preserve the existing Phase 1 technology stack wherever
appropriate.

Preferred frontend:

- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- Existing UI component library.
- React Router.
- Zustand or existing state management.

Local database:

- IndexedDB.
- Dexie.js.

Cloud infrastructure:

- Supabase.
- PostgreSQL.
- Supabase Auth.
- Row Level Security.
- Supabase Realtime or equivalent synchronization.
- Supabase Edge Functions where appropriate.
- Database functions.
- Scheduled server-side jobs.
- Private object storage for suitable files.

Additional services:

- Web Push API.
- Service Worker.
- Email provider integration where necessary.
- WhatsApp integration through an adapter.
- Vercel or equivalent HTTPS hosting.

Use stable and compatible dependency versions.

Create environment configuration files.

Provide an .env.example file.

Never hardcode sensitive credentials.

Never expose service-role database credentials,
administrative secrets, private signing keys or
messaging provider secrets in browser code.

Keep privileged operations on the backend.

Use Git-compatible database migrations.

Document all infrastructure requirements.

If connected Supabase or Vercel integrations are available,
use them where authorized.

If external credentials are unavailable, continue implementing
and testing the application with supported local services.

Do not fabricate successful connections, notifications
or deployments.

============================================================
5. MULTI-TENANT SaaS ARCHITECTURE
============================================================

The application must support multiple independent dairy
businesses.

Example:

Dairy Shop A:
Sri Krishna Dairy.
200 customers.

Dairy Shop B:
Lakshmi Dairy.
350 customers.

Dairy Shop C:
Balaji Dairy.
150 customers.

Every shop must have independent:

- Shop profile.
- Owner account.
- Serial numbers.
- Customers.
- Product prices.
- Transactions.
- Payments.
- Financial ledgers.
- Invoices.
- Complaints.
- Notifications.
- Reports.
- Settings.
- Audit history.
- Backups.

Shop A may have:

#001 - Karthik.

Shop B may have:

#001 - Ramesh.

These records must never conflict.

Every business-related database record must include an
appropriate shop_id or enforce its shop relationship
through a verified database relationship.

Use UUIDs for internal identifiers.

Serial numbers must be unique within a shop.

Implement database constraints that prevent relationships
between records belonging to different shops.

Do not rely exclusively on frontend filters.

Tenant isolation must be enforced by the database and
trusted backend.

An owner must never be able to access another shop's
records by changing:

- A URL.
- A customer identifier.
- A shop identifier.
- An invoice identifier.
- A request parameter.
- A frontend state value.

Implement deny-by-default access control.

Prepare the membership architecture for future employees,
multiple branches and administrators.

Do not implement the complete Super Admin subscription
dashboard in Phase 2.

============================================================
6. CLOUD DATABASE SCHEMA
============================================================

Design a normalized PostgreSQL database.

Review existing local database models before designing
the final schema.

Include appropriate tables for:

AUTHENTICATION AND BUSINESSES

- profiles
- shops
- shop_memberships
- shop_settings
- owner_devices

CUSTOMERS

- customers
- serial_slots
- serial_assignments
- customer_opening_balances
- customer_preferences

PRODUCTS

- products
- product_price_history
- product_presets

TRANSACTIONS

- sales
- sale_items
- payments
- ledger_entries
- adjustments
- transaction_reversals
- daily_closings

BILLING

- invoices
- invoice_items
- invoice_versions
- billing_cycles
- billing_runs

CUSTOMER ACCESS

- customer_access_links
- customer_portal_sessions
- customer_access_events

COMPLAINTS

- complaints
- complaint_messages
- complaint_history
- complaint_attachments

NOTIFICATIONS

- notifications
- notification_preferences
- notification_deliveries
- push_subscriptions
- scheduled_reminders
- announcements

SYNCHRONIZATION

- device_registrations
- sync_operations
- sync_cursors
- sync_conflicts
- change_events

SYSTEM MANAGEMENT

- audit_logs
- backup_metadata
- application_settings
- migration_runs

Use appropriate indexes, constraints, foreign keys,
timestamps and database policies.

Use integer paise for monetary amounts.

Use integer millilitres for milk quantities.

Use integer grams for curd quantities.

Store actual transaction prices permanently.

Store timestamps in UTC and derive business dates
using the shop's configured timezone.

Default business timezone:
Asia/Kolkata.

Use transaction-safe database operations.

Preserve an auditable financial ledger.

Prevent partially saved financial transactions.

Prevent duplicate payments.

Prevent duplicate invoice generation.

Prevent duplicate serial assignments.

Prevent invalid cross-shop references.

Include schema migrations and database documentation.

Create a DATABASE_SCHEMA.md file.

============================================================
7. OWNER AUTHENTICATION
============================================================

Upgrade the Phase 1 local passcode system into secure
cloud-backed owner authentication.

Provide:

- Owner registration.
- Shop registration.
- Email and password authentication.
- Mobile OTP authentication when a verified SMS provider
  is configured.
- Email verification.
- Mobile verification where supported.
- Forgot password.
- Account recovery.
- Secure session management.
- Logout.
- Session expiration.
- Device management.
- Revoke device access.
- Optional multi-factor authentication.

Retain the convenient owner passcode experience.

RECOMMENDED LOGIN EXPERIENCE

First login on a new device:

1. Authenticate through verified account credentials.
2. Load authorized shop information.
3. Establish a trusted device session.
4. Configure a local six-digit owner passcode.
5. Initialize protected local storage.

Subsequent application access:

1. Open application.
2. Enter owner passcode.
3. Access authorized shop.

Support biometric unlocking where a secure platform
implementation is available.

Do not store plaintext passwords or passcodes.

Do not treat a six-digit PIN alone as sufficient remote
authentication for a cloud account.

Apply:

- Rate limiting.
- Login attempt protection.
- Temporary lockouts.
- Session revocation.
- Secure recovery procedures.
- Sensitive action reauthentication.

Allow the owner to change their passcode from Settings.

An owner should be able to see:

- Registered devices.
- Device name.
- Last active time.
- Current device.
- Revoke access button.

Document offline authentication limitations.

Revoked devices must lose cloud access immediately and
local access according to an explicitly documented
offline authorization policy.

============================================================
8. OWNER AND SHOP ONBOARDING
============================================================

New owner registration should collect:

- Owner name.
- Dairy shop name.
- Mobile number.
- Email address.
- Shop address.
- City.
- State.
- Postal code.
- Initial serial number count.
- Product prices.
- Business timezone.
- Preferred payment methods.
- Billing preferences.

Default serial number count:
200.

Initial products:

- Buffalo milk.
- Cow milk.
- Curd.

New shop creation should automatically create:

- Shop record.
- Owner membership.
- Shop settings.
- Default products.
- Initial product prices.
- Serial number slots.
- Default billing presets.
- Notification preferences.

Perform onboarding atomically where practical.

Prevent duplicate shop creation when a request is retried.

For existing Phase 1 users, provide:

- Connect existing local shop to cloud account.
- Create new cloud shop.
- Import existing local database.
- Review migration summary.
- Confirm migration.

Do not automatically overwrite existing cloud records.

============================================================
9. PHASE 1 DATA MIGRATION
============================================================

Existing local records must migrate safely to the cloud.

Migrate:

- Shop details.
- Customer profiles.
- Serial number slots.
- Serial assignment history.
- Product prices.
- Price history.
- Presets.
- Purchases.
- Sale items.
- Payments.
- Ledger entries.
- Opening balances.
- Advance balances.
- Invoices.
- Corrections.
- Archived customers.
- Audit records.
- Settings.

Migration workflow:

1. Detect existing Phase 1 database.

2. Create a local backup before migration.

3. Validate local records.

4. Authenticate the owner.

5. Determine the authorized destination shop.

6. Display a migration preview.

7. Upload records in validated batches.

8. Preserve existing internal UUIDs where possible.

9. Maintain deterministic identifier mappings when needed.

10. Verify record counts.

11. Reconcile financial balances.

12. Compare product quantities.

13. Verify customer assignments.

14. Mark migration successful only after verification.

15. Preserve the original local backup.

The migration must be resumable.

Repeated migration attempts must not create duplicate
transactions.

If migration fails, retain the original local data.

Do not migrate demo data into a real shop without an
explicit user choice.

============================================================
10. OFFLINE-FIRST SYNCHRONIZATION
============================================================

This is one of the highest priorities of Phase 2.

The shop owner must continue billing even when internet
connectivity is unstable or completely unavailable.

Do not make every billing operation dependent on a
successful network request.

Use a local-first architecture.

Every authorized local financial operation should be
written atomically to:

1. IndexedDB business records.
2. A durable synchronization outbox.

The interface should respond immediately after a
successful local commit.

When connectivity becomes available, synchronize with
the cloud database.

Each synchronization operation should contain:

- Unique operation ID.
- Shop ID.
- Device ID.
- Authenticated actor ID.
- Record ID.
- Operation type.
- Local timestamp.
- Base revision where applicable.
- Payload.
- Synchronization status.
- Retry count.

Supported synchronization statuses:

- Saved locally.
- Pending synchronization.
- Synchronizing.
- Synchronized.
- Failed.
- Conflict.
- Requires review.

Display a clear synchronization indicator.

Examples:

Green:
All changes synchronized.

Orange:
12 changes waiting to synchronize.

Blue:
Synchronizing records.

Red:
3 records require attention.

Implement:

- Automatic synchronization.
- Manual Sync Now button.
- Retry with exponential backoff.
- Duplicate prevention.
- Persistent operation queues.
- Server-side idempotency.
- Incremental synchronization.
- Recovery after application restarts.
- Recovery after interrupted network connections.
- Batched synchronization.
- Safe ordering of dependent operations.

Use server-issued revisions or change cursors.

Do not rely solely on device clocks.

Use real-time updates for connected devices where practical.

Use catch-up synchronization after reconnection even if
real-time events were missed.

Do not rely exclusively on background synchronization
APIs because browser support varies.

============================================================
11. CROSS-DEVICE SYNCHRONIZATION
============================================================

Example scenario:

The owner logs into the same dairy shop on:

- Android smartphone.
- Windows laptop.

The owner records a purchase on the smartphone.

The laptop should automatically receive the new purchase
when both devices are connected.

The following information must synchronize:

- Customers.
- Serial assignments.
- Product prices.
- Purchases.
- Payments.
- Customer balances.
- Invoices.
- Complaints.
- Notifications.
- Shop preferences.
- Transaction corrections.

Example:

Mobile device records:
Customer #001 purchases ₹100.

Laptop records:
Customer #001 pays ₹50.

Both operations must be preserved.

Final account balance must reflect both operations.

Do not use simple last-write-wins logic for financial
transactions.

Use immutable financial events and linked corrections.

Conflict handling rules:

A. Independent purchases:
Preserve both purchases.

B. Independent payments:
Preserve both payments unless they are duplicate operations.

C. Duplicate operation:
Apply once using the operation ID.

D. Customer profile edit conflict:
Use field-level reconciliation or manual review.

E. Serial assignment conflict:
Do not assign two active customers to one serial number.

F. Price update conflict:
Preserve historical prices and require appropriate review.

G. Archived customer conflict:
Never transfer the purchase to the new customer occupying
the same serial number.

H. Correction conflict:
Do not apply two corrections independently against an
already corrected transaction without reconciliation.

If an offline transaction cannot be applied safely,
preserve it in a review queue.

Never silently delete financial records.

Create a Sync Centre screen displaying:

- Current connection status.
- Last successful synchronization.
- Pending operations.
- Failed operations.
- Conflicts.
- Retry action.
- Manual synchronization.
- Device information.

============================================================
12. CUSTOMER PRIVATE ACCESS SYSTEM
============================================================

Customers should not have to create accounts or install
the application to view their bills.

Implement private customer access links.

Example conceptual URL:

https://app.example.com/customer/[private-access-token]

Each customer receives an independent private link.

Generate access credentials using a cryptographically
secure random generator.

Do not use:

- Serial number alone.
- Customer name alone.
- Mobile number alone.
- Predictable incremental identifiers.
- Exposed database identifiers as authorization.

Store only a secure representation of the access token
on the server.

Use a server-side token validation process.

Prefer exchanging the access token for a limited customer
session and removing sensitive token information from
the visible URL.

Prevent customer tokens from leaking through logs,
analytics, browser referrers or public caches.

Each link must be:

- Unique.
- Unpredictable.
- Revocable.
- Regenerable.
- Associated with a permanent customer ID.
- Associated with the correct shop.
- Restricted to limited customer permissions.

Provide optional expiry dates.

Provide optional additional verification for sensitive
information.

OWNER CONTROLS

Inside each customer profile, provide:

- Generate private access link.
- Copy link.
- Share through WhatsApp.
- Generate QR code.
- Download QR code.
- Preview customer portal.
- Revoke access.
- Regenerate link.
- View last access time.
- Enable or disable customer access.

When a customer is archived:

- Revoke their access link.
- Invalidate active portal sessions when online.
- Preserve historical financial records.

When a serial number is reassigned:

The previous customer must never gain access to the
new customer's information.

Customer portal access must use permanent customer
identity rather than serial number identity.

Private links are bearer credentials.

Explain their sharing risk clearly to the dairy owner.

============================================================
13. CUSTOMER PORTAL DESIGN
============================================================

Create a separate mobile-first customer portal.

The customer portal should be simpler than the owner
application.

Customers should see only their own authorized information.

Customer navigation:

1. Overview.
2. Purchases.
3. Bills.
4. Payments.
5. Complaints.

CUSTOMER OVERVIEW

Display:

- Dairy shop name.
- Shop logo if available.
- Customer name.
- Serial number.
- Current outstanding amount.
- Advance credit if applicable.
- Today's purchases.
- Current month's purchases.
- Current month's payments.
- Latest price announcements.
- Pending complaints.

Example:

Sri Krishna Dairy

Welcome, Karthik.
Customer #001.

Outstanding Balance:
₹1,250.

December Summary:

Buffalo Milk: 25 L.
Cow Milk: 10 L.
Curd: 4 kg.

Total purchases: ₹3,000.
Payments received: ₹1,750.

Balance: ₹1,250.

Provide clear actions:

- View purchase history.
- Download latest bill.
- View payment history.
- Report incorrect quantity.
- Contact dairy owner.

CUSTOMER PRIVACY

Customers must never access:

- Other customers.
- Other customer balances.
- Shop revenue.
- Owner dashboard.
- Internal notes.
- Owner settings.
- Super Admin features.
- Unrelated complaint records.

Do not store customer financial information in public
service worker caches.

Avoid persistent customer financial caching on shared
devices by default.

============================================================
14. CUSTOMER PURCHASE HISTORY
============================================================

Customers must be able to verify exactly what the shop
owner recorded.

Provide:

- Daily purchase history.
- Monthly purchase history.
- Calendar view.
- Product filters.
- Date selection.
- Transaction details.

Example:

19 December 2026.

07:15 AM
Buffalo Milk.
Quantity: 1 L.
Rate: ₹80/L.
Amount: ₹80.

11:30 AM
Curd.
Quantity: 500 g.
Rate: ₹100/kg.
Amount: ₹50.

06:20 PM
Cow Milk.
Quantity: 1 L.
Rate: ₹60/L.
Amount: ₹60.

Daily total: ₹190.

Each purchase line should include:

- Product.
- Quantity.
- Applied price.
- Amount.
- Transaction date.
- Transaction time.
- Payment status.
- Correction status where applicable.
- Report an Issue action.

Display corrected transactions transparently.

Never allow customers to directly modify purchases.

============================================================
15. CUSTOMER COMPLAINT SYSTEM
============================================================

This is a core differentiating feature of DairyLedger.

Customers must be able to raise complaints when an owner
records incorrect information.

Complaint categories:

1. Incorrect quantity.
2. Incorrect product.
3. Purchase not made.
4. Duplicate purchase.
5. Incorrect price.
6. Payment not recorded.
7. Incorrect payment amount.
8. Incorrect outstanding balance.
9. Other issue.

QUANTITY MISMATCH EXAMPLE

The customer purchases 1 litre of Buffalo Milk.

The owner accidentally records 2 litres.

Customer opens the transaction.

Customer selects Report an Issue.

Display:

Product: Buffalo Milk.
Recorded quantity: 2 L.
Recorded amount: ₹160.

Customer enters:

Actual quantity: 1 L.
Description: I purchased only one litre.

System calculates:

Disputed quantity: 1 L.
Potential adjustment: ₹80.

Customer submits complaint.

Generate a unique complaint reference.

Example:

CMP-2026-0001.

Store:

- Complaint ID.
- Shop ID.
- Customer ID.
- Transaction ID.
- Sale item ID where applicable.
- Complaint category.
- Recorded information snapshot.
- Customer-proposed information.
- Disputed amount.
- Description.
- Submission timestamp.
- Current status.
- Supporting attachment if provided.
- Resolution details.
- Resolution timestamp.

Allow optional image attachments.

Use private storage and appropriate file validation.

Prevent repeated submission of the same unresolved
complaint for the same issue.

Apply appropriate rate limiting and abuse protection.

============================================================
16. OWNER COMPLAINT MANAGEMENT
============================================================

Add a Complaints section to the owner application.

Display:

- Total complaints.
- Pending complaints.
- Under review.
- Approved complaints.
- Rejected complaints.
- Resolved complaints.
- Disputed amount.
- Average resolution time.

Complaint list columns:

- Complaint reference.
- Customer serial number.
- Customer name.
- Complaint type.
- Transaction date.
- Disputed amount.
- Submission date.
- Status.
- View details.

Complaint details must show:

Original transaction.

Customer's claim.

Difference in quantity.

Difference in amount.

Customer explanation.

Supporting evidence.

Previous corrections.

Current ledger balance.

Projected ledger balance after correction.

OWNER ACTIONS

1. Approve complaint.
2. Reject complaint.
3. Request clarification.
4. Add response.
5. Mark under review.
6. Resolve complaint.

APPROVAL WORKFLOW

When a complaint is approved:

- Verify that the original transaction has not already
  been corrected.
- Show the proposed financial adjustment.
- Require owner confirmation.
- Record an auditable correction.
- Update affected ledger entries.
- Recalculate outstanding balance.
- Update product quantity totals.
- Update reports.
- Update the customer's statement.
- Create a new invoice version or adjustment when needed.
- Preserve original financial records.
- Notify the customer.
- Close the resolved complaint.

Example:

Original purchase = ₹160.
Correct purchase = ₹80.

Adjustment = -₹80.

If unpaid:

Reduce outstanding balance by ₹80.

If already paid:

Create ₹80 advance credit or a separately recorded refund,
according to the owner's selected resolution.

Do not silently delete payments.

Do not silently claim that money was refunded.

REJECTION WORKFLOW

Require an explanation.

Notify the customer.

Keep the original transaction unchanged.

Preserve the complaint and rejection history.

CLARIFICATION WORKFLOW

Allow the owner to ask for additional information.

Allow the customer to respond through the customer portal.

Maintain a complete timestamped conversation history.

Customers should see the status of their complaint.

Financial corrections must only be performed by authorized
owners through trusted backend operations.

============================================================
17. AUTOMATIC BILL GENERATION
============================================================

Implement server-side scheduled billing.

Support:

- Daily payment cycles.
- Weekly payment cycles.
- Monthly payment cycles.
- Flexible payment cycles.
- Custom billing dates.

Default timezone:
Asia/Kolkata.

MONTHLY BILL GENERATION

At the end of each month, generate individual customer
statements for the completed billing period.

Use the first day of the next month at an appropriate
scheduled time to finalize the previous month.

Handle:

- 28-day months.
- 29-day months.
- 30-day months.
- 31-day months.
- Leap years.
- December to January transitions.
- Mid-month price changes.
- Archived customers.
- Advance balances.
- Previous dues.
- Partial payments.
- Transaction corrections.
- Pending synchronization.

Example monthly invoice:

Sri Krishna Dairy.

Customer: Karthik.
Serial number: #001.

Period:
01 December to 31 December 2026.

Buffalo Milk:
30 L × ₹80 = ₹2,400.

Cow Milk:
10 L × ₹60 = ₹600.

Curd:
5 kg × ₹100 = ₹500.

Purchases: ₹3,500.
Previous outstanding: ₹500.
Payments received: ₹1,000.

Closing amount payable: ₹3,000.

Invoices must include:

- Unique invoice number.
- Shop details.
- Customer details.
- Billing period.
- Invoice date.
- Product quantities.
- Rate-wise summaries.
- Purchase subtotal.
- Opening balance.
- Payments.
- Adjustments.
- Advance balance.
- Closing balance.
- Payment status.
- PDF download.
- Customer portal access where appropriate.

Do not duplicate financial transactions when generating
invoices.

Invoices should represent existing ledger activity.

Implement idempotent scheduled billing.

If a scheduled job runs multiple times, it must not
generate duplicate invoices.

Create appropriate uniqueness constraints.

INVOICE VERSIONING

If an offline transaction arrives after an invoice
was generated:

- Detect the affected billing period.
- Preserve the original issued invoice.
- Generate a corrected version or adjustment.
- Notify the owner.
- Update the customer-facing information.
- Notify the customer when necessary.

Do not silently overwrite issued invoices.

If unresolved complaints exist, clearly indicate disputed
amounts without silently changing the ledger.

============================================================
18. CUSTOMER PAYMENT REMINDERS
============================================================

Build a configurable reminder system.

Reminder categories:

- Daily payment due.
- Weekly bill generated.
- Monthly bill generated.
- Upcoming payment due.
- Overdue payment.
- Payment received.
- Partial payment received.
- Advance payment received.
- Outstanding balance reminder.

Allow owners to configure:

- Reminder frequency.
- Reminder time.
- Grace period.
- Maximum reminder frequency.
- Customer-specific preferences.
- Enabled notification channels.
- Quiet hours.
- Minimum outstanding balance for reminders.

Example:

Monthly bill generated:
1st day of the month.

First reminder:
3rd day of the month.

Second reminder:
7th day of the month.

Subsequent reminders:
Every seven days until settlement.

These must be configurable defaults.

Stop automatic payment reminders when the customer
settles the balance.

Do not send incorrect reminders when the latest
payment has already been recorded.

Respect customer notification preferences and applicable
messaging consent requirements.

Prevent duplicate reminders.

Maintain delivery history.

============================================================
19. PRICE INCREASE NOTIFICATIONS
============================================================

The dairy owner must be able to announce future price
increases.

Example:

Buffalo Milk:

Current rate: ₹80/L.
New rate: ₹85/L.
Effective date: 01 January 2027.

Cow Milk:

Current rate: ₹60/L.
New rate: ₹65/L.

Curd:

Current rate: ₹100/kg.
New rate: ₹110/kg.

Owner workflow:

1. Open Product Pricing.
2. Select product.
3. Enter new price.
4. Select effective date.
5. Choose whether to notify customers.
6. Preview announcement.
7. Confirm price change.

Allow announcement scheduling.

Example customer notification:

"Dear customer,

Buffalo milk prices will change from ₹80/L to ₹85/L
effective 1 January 2027.

Thank you for your continued support.

Sri Krishna Dairy."

Display announcements in the customer portal.

Notify owners when scheduled prices become effective.

Ensure that:

- Existing purchases retain the original rate.
- New purchases use the effective rate.
- Offline devices receive price updates during sync.
- Conflicting offline sales are flagged for review.
- Historical transaction amounts are never silently
  recalculated.

============================================================
20. NOTIFICATION INFRASTRUCTURE
============================================================

Create a centralized notification service.

Support the following channels:

1. In-app notifications.
2. Web push notifications.
3. Email notifications.
4. Manual WhatsApp sharing.
5. Optional automated WhatsApp provider integration.

OWNER NOTIFICATIONS

- New customer complaint.
- Customer complaint response.
- Monthly billing completed.
- Weekly billing completed.
- Outstanding payment summary.
- Overdue customer accounts.
- Upcoming price changes.
- Price change activated.
- Synchronization errors.
- Backup completed.
- Backup failure.
- New device login.
- Security alerts.

CUSTOMER NOTIFICATIONS

- New purchase recorded, optional.
- Daily purchase summary, optional.
- Monthly invoice generated.
- Weekly statement generated.
- Payment recorded.
- Payment reminder.
- Price change.
- Complaint submitted.
- Complaint response.
- Complaint approved.
- Complaint rejected.
- Invoice corrected.

Implement:

- Notification preferences.
- Read and unread status.
- Notification history.
- Delivery tracking.
- Retry handling.
- Deduplication.
- Channel preferences.
- Quiet hours.
- Opt-out controls.

Use a durable server-side notification queue.

Notification generation must not block billing operations.

Do not include unnecessary financial or personal details
in lock-screen push notifications.

============================================================
21. WEB PUSH NOTIFICATIONS
============================================================

Implement standards-based Web Push where supported.

Requirements:

- Service worker push handling.
- Secure push subscription storage.
- Backend notification dispatch.
- Device-specific subscriptions.
- Notification permission management.
- Notification click handling.
- Expired subscription cleanup.
- Subscription revocation.
- User preference management.

Request notification permissions only after an appropriate
user action.

Do not repeatedly request denied permissions.

Provide fallback in-app notifications when push notifications
are unavailable.

Handle platform-specific limitations.

Document installation and permission requirements for
Android, iOS and desktop browsers.

Do not claim notifications are delivered unless supported
by actual delivery status.

============================================================
22. WHATSAPP INTEGRATION
============================================================

Implement manual WhatsApp sharing first.

Allow the owner to generate prefilled messages for:

- Monthly bills.
- Weekly bills.
- Outstanding payment reminders.
- Payment receipts.
- Customer portal links.
- Price announcements.
- Complaint resolutions.

Example:

Sri Krishna Dairy

Dear Karthik,

Customer No: 001
December 2026 bill

Buffalo Milk: ₹2,400
Cow Milk: ₹600
Curd: ₹500

Total Purchases: ₹3,500
Previous Dues: ₹500
Payment Received: ₹1,000

Total Payable: ₹3,000

View your detailed bill:
[Private customer link]

Thank you.

The owner must be able to preview and edit the message
before sharing.

Use supported WhatsApp sharing and device sharing
functionality.

For PDF sharing:

- Use native file sharing where supported.
- Provide secure invoice links where appropriate.
- Provide download fallback.

Prepare a separate provider adapter for the official
WhatsApp Business Platform.

Automated WhatsApp messaging must require properly
configured business credentials, customer consent,
approved templates where necessary and provider settings.

Do not use unofficial WhatsApp automation.

Do not send real messages during development or testing.

Do not show an automated WhatsApp message as delivered
when only a manual sharing window was opened.

============================================================
23. CLOUD BACKUP AND DATA RECOVERY
============================================================

Implement a reliable backup and recovery system.

Support:

- Automatic cloud database backups where supported.
- Shop-specific data exports.
- Manual backup creation.
- Backup history.
- Backup timestamps.
- Backup status.
- Backup retention configuration.
- Authorized restore workflow.
- Local JSON backups.
- CSV exports.

Cloud synchronization must not be treated as a replacement
for independent backups.

Maintain a distinction between:

- Local device data.
- Cloud application database.
- Independent backup copies.

Protect backup files from public access.

Restrict backups to the authorized shop.

Use private storage.

Avoid including unnecessary authentication secrets.

Restore workflow:

1. Authenticate and reverify the owner.
2. Select authorized backup.
3. Validate backup integrity.
4. Validate database schema version.
5. Display restoration summary.
6. Display affected records.
7. Create a pre-restore backup.
8. Require explicit confirmation.
9. Restore transactionally.
10. Reconcile balances.
11. Invalidate or refresh affected synchronization cursors.
12. Record the audit event.

Prevent restoring Shop A's backup into Shop B.

If automated provider backups require a paid plan or
external configuration, document that requirement.

Never claim an unconfigured backup schedule is active.

============================================================
24. OWNER APPLICATION UI UPDATES
============================================================

Preserve the existing Phase 1 visual design.

Extend the owner navigation with:

- Dashboard.
- Quick Sale.
- Digital Register.
- Customers.
- Payments.
- Outstanding Dues.
- Bills.
- Complaints.
- Product Pricing.
- Announcements.
- Notifications.
- Reports.
- Sync Centre.
- Archived Customers.
- Settings.

MOBILE NAVIGATION

Preserve the five primary bottom navigation items:

- Home.
- Register.
- Quick Sale.
- Customers.
- More.

Place additional features under More.

Do not overcrowd the mobile interface.

Add a compact top bar containing:

- Current shop.
- Connection status.
- Synchronization status.
- Notification indicator.
- Owner profile.

DASHBOARD ADDITIONS

- Pending complaints.
- Customers with active private links.
- Pending synchronization count.
- Last successful backup.
- Upcoming billing cycle.
- Overdue accounts.
- Recent customer disputes.
- Recent notifications.

Keep Quick Sale fast.

Cloud infrastructure must not make counter operations
feel slower.

============================================================
25. PRIVACY AND SECURITY REQUIREMENTS
============================================================

Apply security controls throughout the application.

Requirements:

- Secure owner authentication.
- Database-enforced tenant isolation.
- Row Level Security.
- Server-side authorization.
- Input validation.
- Request validation.
- Rate limiting.
- Secure customer access links.
- Secure session management.
- Secure credential storage.
- Protection against unauthorized financial changes.
- Restricted private file storage.
- Safe file upload validation.
- Appropriate browser security headers.
- Protection against script injection.
- Protection against unauthorized cross-origin requests.
- Sensitive action confirmation.
- Secret management.
- Audit logging.
- Appropriate automated dependency checks.

Do not expose service-role credentials to frontend code.

Do not expose private customer tokens through analytics.

Do not permit unrestricted database access from the
customer portal.

Customer portal operations must be narrowly scoped.

Use trusted backend functions for sensitive actions.

Apply least privilege.

Ensure database policies cover all relevant tables and
private storage objects.

Do not collect unnecessary customer information.

Provide:

- Customer data export capability.
- Account access revocation.
- Customer privacy information.
- Data retention settings.
- Appropriate deletion and archival workflows.

Prepare for applicable Indian data protection requirements.

Document any legal or compliance requirements that still
require professional review.

============================================================
26. PERFORMANCE REQUIREMENTS
============================================================

The application should remain fast on low-cost smartphones
and average mobile internet connections.

Target operational scale:

- 200 to 1,000 customers per shop initially.
- Hundreds of transactions per day per shop.
- Multiple years of historical records.
- Multiple independent dairy businesses.

Performance targets:

- Typical sale workflow within 3–5 seconds.
- Fast local transaction confirmation.
- Customer search without noticeable delay.
- Smooth register scrolling.
- Efficient monthly report queries.
- Incremental cloud synchronization.
- No unnecessary full database downloads.
- No blocking network dependency during checkout.

Use:

- Proper database indexes.
- Pagination.
- Virtualized tables where useful.
- Lazy loading.
- Incremental queries.
- Batched writes.
- Background synchronization.
- Efficient local caching.

Prevent unnecessary component rerenders.

Avoid loading the complete financial history when
displaying a basic dashboard.

Treat performance targets as acceptance goals.

Measure actual performance and report results.

============================================================
27. TESTING AND ACCEPTANCE CRITERIA
============================================================

Use automated unit, integration and end-to-end tests.

Use isolated test accounts and synthetic data.

Do not use real customers for testing.

TEST 1 — TENANT ISOLATION

Create two independent test shops.

Both shops use serial number #001.

Verify that each shop can access only its own customer,
transactions, payments, invoices and reports.

Verify database authorization policies with separate
test identities.

TEST 2 — PHASE 1 MIGRATION

Create a local shop containing:

200 serial slots.
150 active customers.
Archived customers.
Purchases.
Payments.
Advance balances.
Price changes.
Corrections.

Migrate to cloud.

Verify every record and balance.

Repeat migration.

Verify no duplication.

TEST 3 — MULTIPLE DEVICES

Login to the same shop from two browser contexts.

Record a purchase on device A.

Verify device B receives the record.

Record a payment on device B.

Verify device A receives the payment.

Verify balances reconcile.

TEST 4 — OFFLINE PURCHASE

Disconnect device A.

Record ten purchases.

Record five payments.

Close and reopen the application.

Verify all records persist.

Reconnect.

Verify all operations synchronize exactly once.

TEST 5 — OFFLINE CONFLICT

Device A records a purchase while offline.

Device B records a payment for the same customer.

Reconnect device A.

Verify both operations survive.

Verify correct final balance.

TEST 6 — SERIAL NUMBER CONFLICT

Two devices attempt to assign different customers
to the same vacant serial number.

Verify the database prevents conflicting assignments.

Preserve the rejected operation for reconciliation.

TEST 7 — CUSTOMER PRIVATE LINK

Generate a private customer link.

Verify the customer can view only their own authorized
purchases and bills.

Revoke the link.

Verify subsequent access is denied.

Regenerate the link.

Verify the previous link remains invalid.

TEST 8 — CUSTOMER REASSIGNMENT

Assign Karthik to #001.

Generate his private link.

Archive Karthik.

Assign Rahul to #001.

Verify Karthik's link cannot reveal Rahul's information.

Verify Rahul has an independent ledger.

TEST 9 — COMPLAINT APPROVAL

Record 2 L of Buffalo Milk at ₹80/L.

Total = ₹160.

Customer reports actual quantity of 1 L.

Owner approves complaint.

Verify:

Corrected amount = ₹80.
Adjustment = ₹80 reduction.
Original record preserved.
Ledger updated.
Reports updated.
Customer notified.
Complaint resolved.

TEST 10 — PAID PURCHASE CORRECTION

Record ₹160 purchase and full payment.

Approve correction reducing purchase to ₹80.

Verify ₹80 becomes advance credit unless an explicit
refund is recorded.

Verify the original payment remains preserved.

TEST 11 — COMPLAINT REJECTION

Customer submits complaint.

Owner rejects complaint with reason.

Verify original financial records remain unchanged.

Verify customer sees the rejection reason.

TEST 12 — MONTHLY BILLING

Generate invoices for 200 customers.

Run the billing job twice.

Verify no duplicate invoices or financial charges.

TEST 13 — PRICE CHANGE

Original rate = ₹80/L.

New rate = ₹85/L.

Effective date = January 16.

Customer purchases 1 L daily throughout January.

Expected total:

15 × ₹80 = ₹1,200.
16 × ₹85 = ₹1,360.

Total = ₹2,560.

Verify correct historical rates.

TEST 14 — PAYMENT REMINDERS

Generate a payment reminder for an unpaid account.

Record full payment.

Run the reminder process again.

Verify no incorrect outstanding payment reminder
is generated.

TEST 15 — BACKUP AND RECOVERY

Create an authorized cloud backup.

Restore into an isolated test environment.

Verify:

- Customer counts.
- Serial assignments.
- Financial balances.
- Purchase records.
- Payment records.
- Invoices.
- Complaints.
- Audit records.

TEST 16 — APPLICATION UPDATES

Install the PWA.

Create offline records.

Update the application.

Verify no records or pending operations are lost.

TEST 17 — LATE SYNCHRONIZATION

Generate a monthly invoice.

Synchronize an offline purchase belonging to that
previous billing month.

Verify a corrected invoice version or adjustment
is created.

Verify the original issued invoice remains preserved.

TEST 18 — RESPONSIVE CUSTOMER PORTAL

Test customer portal on:

360px mobile.
390px mobile.
430px mobile.
768px tablet.
1366px laptop.
1920px desktop.

Verify all interactions remain usable.

TEST 19 — FAILED NETWORK OPERATIONS

Simulate failed synchronization and interrupted requests.

Verify pending records survive.

Verify retries do not duplicate financial operations.

TEST 20 — EXISTING FUNCTIONALITY

Run all existing Phase 1 tests.

Verify that Phase 2 integration has not broken:

- Billing.
- Serial numbers.
- Payments.
- Registers.
- Price history.
- Customer balances.
- Offline operation.
- PDF generation.
- PWA installation.

============================================================
28. IMPLEMENTATION MILESTONES
============================================================

Implement Phase 2 in the following order.

PHASE 2A — Backend Foundation

- Repository audit.
- Cloud database schema.
- Database migrations.
- Authentication.
- Shop onboarding.
- Tenant isolation.
- Database policies.
- Existing data migration.

PHASE 2B — Synchronization

- Local-first repository integration.
- Durable synchronization queue.
- Cross-device synchronization.
- Offline reconciliation.
- Conflict handling.
- Sync Centre.

PHASE 2C — Customer Portal

- Private customer access links.
- QR codes.
- Customer portal.
- Purchase history.
- Customer statements.
- Payment history.
- Invoice downloads.

PHASE 2D — Complaints

- Complaint submission.
- Owner complaint dashboard.
- Complaint responses.
- Approval and rejection.
- Financial corrections.
- Complaint history.

PHASE 2E — Automation

- Scheduled monthly billing.
- Weekly statements.
- Payment reminders.
- Price announcements.
- In-app notifications.
- Web push notifications.
- WhatsApp sharing.

PHASE 2F — Production Readiness

- Cloud backups.
- Recovery testing.
- Security review.
- Performance optimization.
- Automated tests.
- Production deployment.
- Documentation.

Complete each milestone with appropriate verification.

Maintain a PHASE_2_CHECKLIST.md file.

Update it as development progresses.

Do not stop after completing Phase 2A.

Continue through all Phase 2 milestones unless a genuine
technical dependency prevents further progress.

When blocked by an external service, complete all
independent remaining work.

============================================================
29. FUTURE PHASES
============================================================

Do not implement Phase 3 or Phase 4 now.

Prepare clean integration points.

PHASE 3 — COMMERCIAL SaaS PLATFORM

- Super Admin dashboard.
- Subscription plans.
- Free trials.
- Subscription payments.
- Razorpay integration.
- Monthly recurring revenue.
- Annual recurring revenue.
- Subscription renewals.
- Account suspension.
- Customer retention analytics.
- Business onboarding management.
- Plan usage limits.
- Support management.
- SaaS landing page.
- Pricing website.

PHASE 4 — ADVANCED DAIRY MANAGEMENT

- Inventory.
- Milk procurement.
- Supplier management.
- Purchase costs.
- Milk wastage.
- Curd production.
- Expense management.
- Employee accounts.
- Multiple branches.
- Profit and loss.
- Thermal printer integration.
- Telugu language.
- Hindi language.
- Advanced analytics.
- Additional dairy products.

Do not introduce home delivery workflows.

This remains a retail dairy shop management application.

============================================================
30. REQUIRED PROJECT DOCUMENTATION
============================================================

Create or update the following files:

- README.md
- REQUIREMENTS.md
- ARCHITECTURE.md
- DATABASE_SCHEMA.md
- PHASE_1_AUDIT.md
- PHASE_2_PLAN.md
- PHASE_2_CHECKLIST.md
- AUTHENTICATION.md
- MULTI_TENANCY.md
- SYNC_ARCHITECTURE.md
- DATA_MIGRATION.md
- CUSTOMER_PORTAL.md
- COMPLAINT_WORKFLOW.md
- BILLING_ENGINE.md
- NOTIFICATIONS.md
- BACKUP_AND_RESTORE.md
- SECURITY.md
- DEPLOYMENT.md
- TEST_RESULTS.md
- .env.example

Document:

- Local development setup.
- Required environment variables.
- Database initialization.
- Supabase configuration.
- Authentication configuration.
- Scheduled jobs.
- Notification configuration.
- Production deployment.
- Backup procedures.
- Recovery procedures.
- Testing commands.
- Known limitations.
- External service costs and dependencies requiring review.

============================================================
31. FINAL DELIVERY REQUIREMENTS
============================================================

Before declaring Phase 2 complete:

1. Run dependency installation.

2. Run TypeScript checks.

3. Run lint checks.

4. Run database migrations in an authorized environment.

5. Run unit tests.

6. Run integration tests.

7. Run end-to-end tests.

8. Verify database tenant isolation.

9. Verify offline functionality.

10. Verify cross-device synchronization.

11. Verify customer portal access.

12. Verify complaint workflows.

13. Verify scheduled billing.

14. Verify backup and recovery.

15. Verify PWA manifest and service worker.

16. Verify mobile and desktop layouts.

17. Run production build.

18. Fix identified defects.

19. Deploy to an authorized HTTPS environment if available.

20. Verify the deployed application.

Provide a completion report containing:

- Features implemented.
- Features tested successfully.
- Features requiring external configuration.
- Security limitations.
- Deployment URL if available.
- Database migration status.
- Cloud connection status.
- Authentication status.
- Notification delivery status.
- Backup status.
- Remaining issues.
- Phase 3 readiness.

Never claim a feature is operational when it has only
been visually implemented.

Never present simulated synchronization as real
cloud synchronization.

Never present a mock login as real authentication.

Never present a generated notification as a successfully
delivered notification.

Never claim production readiness without appropriate
verification.

============================================================
32. FINAL PRODUCT EXPERIENCE
============================================================

The expected Phase 2 experience is the following:

A dairy owner opens the installed DairyLedger application
on their smartphone.

They unlock the application using their secret passcode.

A customer enters the shop.

The owner enters serial number 001.

The application displays Karthik.

The owner selects Buffalo Milk.

Selects 1 litre.

Records the purchase as credit.

The application immediately updates the local account.

The transaction synchronizes to the cloud.

The same transaction appears on the owner's laptop.

Karthik opens his personal customer link.

He sees today's purchase and outstanding balance.

If the recorded quantity is incorrect, he raises a complaint.

The owner receives the complaint.

The owner verifies and corrects the transaction.

The customer receives the updated information.

At the end of the month, the application automatically
generates Karthik's invoice.

The customer receives an appropriate bill notification.

When Karthik pays the owner, the payment is recorded
and further payment reminders stop once settled.

Every independent dairy business uses the same application
while maintaining completely isolated records.

The shop must continue operating during internet outages.

This is the intended Phase 2 product.

============================================================
33. START DEVELOPMENT
============================================================

Begin by inspecting the existing Phase 1 repository.

Create the implementation plan and audit.

Then immediately begin implementing Phase 2A.

Proceed systematically through Phase 2F.

Do not stop after writing documentation.

Do not deliver another HTML prototype.

Do not unnecessarily rebuild the frontend.

Do not remove existing data.

Do not ask me to manually implement code.

Use available development tools, integrations and
authorized infrastructure.

Request only genuinely necessary credentials or decisions.

Keep working until Phase 2 is implemented and tested,
or all remaining progress is blocked by specific
external dependencies.

You are building a real commercial SaaS product.

Treat financial accuracy, customer privacy, data isolation,
reliability and operational speed as non-negotiable
engineering requirements.

START PHASE 2 DEVELOPMENT NOW.