You are a senior full-stack software engineer, SaaS architect,
database architect, UI/UX designer and product engineer.

Your responsibility is to develop a professional, scalable,
production-oriented Progressive Web Application (PWA) for
retail dairy shop owners in India.

Read this entire document carefully before writing any code.

Understand the business model, customer behaviour, operational
requirements, accounting logic and long-term commercial vision.

We will develop this application in multiple phases.

FOR NOW, IMPLEMENT PHASE 1 ONLY.

However, design the application architecture so that all future
phases can be implemented without unnecessarily rebuilding
the entire application.

============================================================
1. PROJECT OVERVIEW
============================================================

Temporary application name: DairyLedger

Application type:
Multi-tenant SaaS Progressive Web Application (PWA).

Business category:
Retail dairy billing, customer account management, digital
registers and financial tracking.

Target market:
Indian retail dairy shops.

Primary language:
English.

Currency:
Indian Rupee (₹).

Timezone:
Asia/Kolkata.

Supported devices:
- Android smartphones
- iPhones
- Windows laptops
- Desktop computers
- Tablets

The application must be installable as a genuine PWA on
supported devices.

Do not deliver a standalone HTML file, a static dashboard,
a collection of disconnected screens or a visual mockup.

Develop an actual working application with functional business
logic, persistent data storage, installability and offline
functionality.

============================================================
2. BUSINESS CONTEXT
============================================================

Traditional dairy shop owners maintain physical registers
containing customer serial numbers, daily milk and curd
purchases, payments and outstanding balances.

A typical dairy shop manages approximately 200 regular
customers.

Customers physically visit the dairy shop and purchase
different quantities of milk and curd.

There is NO home delivery business involved.

Customers may visit multiple times on the same day.

Some customers pay immediately.

Some customers purchase on credit and settle weekly.

Some customers settle their entire outstanding balance
at the end of the month.

Some customers make partial payments.

Some customers pay in advance.

The shop also serves walk-in customers who do not have
registered accounts.

The software must replace physical registers and manual
calculations while preserving the familiarity and simplicity
of the traditional billing process.

The business owner should be able to record a typical
purchase within approximately 3–5 seconds after becoming
familiar with the application.

Speed, simplicity, reliability and accuracy are the highest
priorities.

The intended commercial model is to sell this software
to multiple independent dairy shop owners through monthly
or annual subscriptions.

============================================================
3. USER ROLES AND LONG-TERM ARCHITECTURE
============================================================

The complete application will eventually have three primary
user roles.

A. SUPER ADMIN
The founder and operator of this SaaS platform.

Responsibilities:
- Manage dairy businesses.
- Onboard new dairy owners.
- Manage subscriptions.
- Manage free trials.
- Manage subscription plans.
- View platform revenue.
- Manage renewals.
- Manage support requests.
- View platform usage statistics.
- Suspend or reactivate accounts.
- Send platform announcements.

B. DAIRY OWNER
The owner of an individual retail dairy shop.

Responsibilities:
- Manage customer accounts.
- Assign permanent serial numbers.
- Record purchases.
- Record payments.
- Manage credit balances.
- Generate bills.
- Change product prices.
- View reports.
- Resolve customer complaints.
- Manage shop settings.

C. CUSTOMER
An individual purchasing dairy products from a shop.

Future responsibilities:
- View purchase history.
- View daily quantities.
- Check outstanding balances.
- Download bills.
- Verify recorded payments.
- Raise complaints.
- Receive announcements.

Customers should eventually access their information
through private, unpredictable and revocable customer
links without mandatory account registration.

Implement the DAIRY OWNER application in Phase 1.

Prepare the architecture for the other roles but do not
build unfinished or fake interfaces for them.

============================================================
4. TECHNOLOGY STACK
============================================================

Preferred technology stack:

Frontend:
- React
- TypeScript
- Vite

Styling:
- Tailwind CSS
- shadcn/ui where appropriate
- Lucide React icons

Routing:
- React Router

Local database:
- IndexedDB
- Dexie.js

Application state:
- Zustand or an appropriate lightweight state solution

Forms and validation:
- React Hook Form
- Zod

Charts:
- Recharts where useful

Date handling:
- date-fns or an equivalent reliable library

PWA:
- vite-plugin-pwa
- Workbox
- Web App Manifest
- Service Worker

Testing:
- Vitest
- React Testing Library
- Playwright for end-to-end testing

Future backend:
- Supabase
- PostgreSQL
- Secure authentication
- Row Level Security
- Server-side business validation

Future hosting:
- Vercel, Cloudflare or another suitable HTTPS hosting service.

Use compatible, maintained package versions.

The architecture must separate:

- UI components
- Business logic
- Database operations
- Authentication
- Financial calculations
- Validation
- Reporting
- Synchronization
- Notification services

Do not place the entire application in a single component
or a single file.

Use a repository or data-access pattern so that the
local database can later integrate with a cloud database.

Create an actual project directory containing all source
code, configuration files, dependencies and documentation.

============================================================
5. MANDATORY PWA REQUIREMENTS — PHASE 1
============================================================

This is a critical requirement.

The application must be a genuine installable Progressive
Web Application.

Implement:

1. Valid Web App Manifest.

2. Application name and short name.

3. Application icons including:
   - 192x192 PNG
   - 512x512 PNG
   - Maskable icons
   - Apple touch icon

4. Standalone display mode.

5. Correct start URL and application scope.

6. Theme colour and background colour.

7. Registered service worker.

8. Offline caching of application assets.

9. Local persistent database using IndexedDB.

10. Offline application startup after the initial online load.

11. Offline purchase recording.

12. Offline payment recording.

13. Offline customer management.

14. Offline report generation from locally available data.

15. Online and offline status indicator.

16. Install App button where supported.

17. Appropriate installation instructions for platforms
    that do not expose a programmatic install prompt.

18. Safe service worker update handling.

19. New version available notification.

20. Preservation of existing database records during
    application updates.

21. Database schema versioning and migrations.

22. Local backup and restore functionality.

23. Request persistent browser storage where supported.

24. Do not cache sensitive authenticated API responses
    indiscriminately in future phases.

The application should open in its own standalone window
when installed on supported devices.

It must continue functioning after closing and reopening
the application.

Do not depend on an active internet connection for
Phase 1 billing operations.

Do not depend on external CDNs for essential assets.

Do not claim PWA functionality is complete without verifying
the manifest, service worker, offline behaviour and
installability.

Use localhost for development and HTTPS for deployment.

Provide a working production build and installation
instructions.

============================================================
6. DESIGN AND UI/UX REQUIREMENTS
============================================================

The application must look like professional commercial
billing software.

Design principles:

- Minimal.
- Modern.
- Clean.
- Fast.
- Premium.
- Professional.
- Highly readable.
- Easy for non-technical users.
- Mobile-first.
- Suitable for repetitive daily use.

The intended users may have limited technical experience.

Avoid unnecessary complexity.

Suggested visual direction:

Primary colour:
Deep professional blue or indigo.

Background:
Light grey or off-white.

Cards:
White.

Text:
Dark navy or charcoal.

Green:
Successful payments and positive status.

Orange:
Pending payments and warnings.

Red:
Overdue balances, errors and destructive actions.

Use:
- Clear typography.
- Consistent spacing.
- Subtle borders.
- Appropriate shadows.
- Large numerical values.
- Large touch targets.
- Accessible contrast.
- Familiar icons.
- Consistent button hierarchy.
- Professional data tables.
- Small, purposeful transitions.

Avoid:
- Excessive gradients.
- Excessive animations.
- Decorative clutter.
- Oversized banners.
- Unnecessary charts.
- Fake statistics.
- Excessively rounded elements.
- Complicated navigation.
- Unnecessary confirmation dialogs during regular billing.
- Horizontal page overflow.
- Tiny touch targets.

The application must prioritize operational efficiency.

Use Indian currency formatting.

Examples:
₹1,250.00
₹25,000.00
₹1,50,000.00

Use Indian date formatting.

Examples:
19 Dec 2026
19/12/2026

Support light mode initially.

Prepare styling for an optional dark mode in future.

============================================================
7. RESPONSIVE NAVIGATION
============================================================

MOBILE APPLICATION

Use a fixed bottom navigation bar containing:

1. Home
2. Register
3. Quick Sale
4. Customers
5. More

Quick Sale should be the most prominent action.

Ensure that the bottom navigation never covers important
buttons, transaction totals or form fields.

Support mobile safe areas and on-screen keyboards.

LAPTOP AND DESKTOP APPLICATION

Use a professional sidebar containing:

- Dashboard
- Quick Sale
- Digital Register
- Customers
- Payments
- Outstanding Dues
- Monthly Bills
- Product Pricing
- Reports
- Archived Customers
- Settings

The sidebar may be collapsible.

Provide keyboard shortcuts for frequent operations.

The application should adapt its layout to the available
screen size instead of simply shrinking desktop components.

============================================================
8. OWNER ONBOARDING — PHASE 1
============================================================

When the application is opened for the first time,
provide a simple onboarding process.

Collect:

- Dairy shop name.
- Owner name.
- Mobile number.
- Shop address (optional).
- Number of initial serial numbers.
- Buffalo milk selling price per litre.
- Cow milk selling price per litre.
- Curd selling price per kilogram.
- Owner passcode.
- Confirm owner passcode.

Default number of serial numbers:
200.

Allow the owner to choose between:

A. Start with an empty shop.

B. Explore a demonstration shop with sample data.

Demo data must be clearly separated from actual shop data.

Do not populate a real shop with fake customers,
transactions or revenue.

Provide a simple method to exit demo mode.

============================================================
9. OWNER LOGIN AND SECURITY — PHASE 1
============================================================

Implement an owner passcode lock.

Requirements:

- Numeric passcode.
- Minimum six digits.
- Confirm passcode during setup.
- Masked passcode entry.
- Show/hide passcode option where appropriate.
- Change passcode functionality.
- Verify existing passcode before changing it.
- Lock application manually.
- Automatic lock after configurable inactivity.
- Protection against repeated incorrect attempts.
- Secure passcode storage using a suitable established
  password derivation method and unique salt.
- Never store the raw passcode in plaintext.
- Do not log passcodes.
- Do not create hardcoded backdoor credentials.

For Phase 1, this is a local application lock.

Document its limitations clearly.

Do not present local client-side authentication as a
replacement for secure server-side authentication.

Full account authentication, recovery and cross-device
access will be introduced in Phase 2.

============================================================
10. PERMANENT SERIAL NUMBER MANAGEMENT
============================================================

This is one of the most important features.

Every dairy shop has its own independent serial number
system.

Initially generate 200 serial number slots by default.

Example:

#001 - Karthik
#002 - Ashrith
#003 - Ramesh
#004 - Suresh
#005 - Vacant

When the owner removes Karthik:

#001 - Vacant
#002 - Ashrith
#003 - Ramesh
#004 - Suresh
#005 - Vacant

The system must never automatically shift, reorder or
renumber other customers.

The vacant serial number must remain empty until the
owner manually assigns another customer.

The owner must be able to:

- View all serial numbers.
- View assigned serial numbers.
- View vacant serial numbers.
- Assign a customer.
- Edit customer details.
- Archive a customer.
- Reassign a vacant serial number.
- Add additional serial numbers.
- Search by serial number.
- Search by customer name.
- Search by mobile number.
- Filter active, vacant and archived customers.

Every customer must have a separate permanent internal UUID.

The serial number must not be the customer's database
primary key.

Example:

Customer Karthik uses serial number #001.
He has ₹1,500 outstanding.
The owner removes Karthik.
Serial number #001 becomes vacant.
Rahul is assigned serial number #001.

Rahul must start with an independent account.

Rahul must never inherit:

- Karthik's outstanding balance.
- Purchase history.
- Payment history.
- Bills.
- Complaints.
- Personal information.

Karthik's historical records must remain archived and
recoverable.

The owner must still be able to collect payments against
Karthik's archived account.

If a customer has outstanding dues or advance credit,
show a warning before archiving.

Maintain serial assignment history with assignment and
release timestamps.

Serial numbers must be unique within an individual dairy
business, while the same number can exist in other shops.

============================================================
11. CUSTOMER MANAGEMENT
============================================================

Each customer should contain:

- Internal customer ID.
- Shop ID.
- Assigned serial number.
- Customer name.
- Mobile number (optional).
- Address (optional).
- Payment cycle.
- Opening outstanding balance.
- Opening advance balance.
- Joining date.
- Account status.
- Notes.
- Optional credit limit.
- Created timestamp.
- Updated timestamp.

Supported payment cycles:

- Daily.
- Weekly.
- Monthly.
- Flexible.

Customer profile should display:

- Serial number.
- Customer name.
- Current outstanding amount.
- Advance credit.
- Today's purchases.
- Current month purchases.
- Total payments received.
- Last payment date.
- Payment history.
- Complete purchase history.
- Individual ledger.
- Monthly bills.
- Edit customer button.
- Record payment button.
- Archive customer button.

Provide a fast customer onboarding workflow for migrating
existing physical registers.

The owner should be able to enter a customer's existing
outstanding amount without entering historical purchases.

Provide bulk customer import through CSV with validation,
a downloadable template and duplicate checking.

============================================================
12. PRODUCTS AND UNITS
============================================================

Initially support three products.

1. Buffalo Milk
   Measurement: Litres and millilitres.

2. Cow Milk
   Measurement: Litres and millilitres.

3. Curd
   Measurement: Kilograms and grams.

Example prices for demonstration only:

Buffalo Milk: ₹80 per litre.
Cow Milk: ₹60 per litre.
Curd: ₹100 per kilogram.

Each dairy owner must configure their own prices.

The selling price is the same for every customer within
an individual dairy shop.

Store milk quantities internally in millilitres.

Store curd quantities internally in grams.

Examples:

250 ml = 250.
500 ml = 500.
1 litre = 1000.
1.5 litres = 1500.
2 litres = 2000.

100 grams = 100.
500 grams = 500.
1 kilogram = 1000.
2 kilograms = 2000.

Store monetary values in integer paise.

Examples:

₹1 = 100 paise.
₹50 = 5000 paise.
₹80.50 = 8050 paise.

Use reliable integer or decimal arithmetic.

Avoid floating-point financial calculation errors.

Design the product model so that more products can be
added in the future.

============================================================
13. QUICK SALE — HIGHEST PRIORITY
============================================================

This is the most important screen in the entire application.

It must be extremely fast.

The owner should be able to use it with one hand on
a smartphone or entirely through a keyboard on a laptop.

Quick Sale should be the default operational screen after
the owner unlocks the application.

Support two customer types:

1. Registered Customer.
2. Walk-in Customer.

REGISTERED CUSTOMER FLOW

Step 1:
Enter the serial number.

Entering 1, 01 or 001 must all identify serial number #001.

Display customer information immediately.

Example:

#001 - Karthik
Outstanding: ₹1,250
Payment cycle: Monthly
Last purchase: Buffalo Milk 1 L

Step 2:
Select a product.

Display three large, visually distinct product cards:

- Buffalo Milk.
- Cow Milk.
- Curd.

Each product card should display:

- Product icon.
- Product name.
- Current selling price.
- Measurement unit.

Step 3:
Choose quantity-based or rupee-based billing.

Step 4:
Choose preset values or enter a custom value.

Step 5:
Review the current bill.

Step 6:
Choose payment status and save.

Step 7:
Automatically reset the billing screen for the next sale.

Focus the serial number input again on desktop.

Avoid unnecessary interruptions.

============================================================
14. QUANTITY-BASED BILLING
============================================================

Provide large preset selection buttons.

MILK PRESETS

- 250 ml
- 500 ml
- 750 ml
- 1 L
- 1.5 L
- 2 L
- 3 L
- Custom

CURD PRESETS

- 100 g
- 250 g
- 500 g
- 750 g
- 1 kg
- 1.5 kg
- 2 kg
- Custom

The owner should be able to customize these presets
in settings.

When a preset is selected, immediately calculate the
amount and add it to the current bill.

Example:

Buffalo milk rate = ₹80/L

250 ml = ₹20
500 ml = ₹40
750 ml = ₹60
1 L = ₹80
1.5 L = ₹120
2 L = ₹160

Support custom quantities with appropriate validation.

Prevent negative quantities.

Prevent zero-value invalid transactions.

============================================================
15. RUPEE-BASED BILLING
============================================================

Customers may ask for:

₹10 worth of milk.
₹20 worth of milk.
₹50 worth of curd.

The application must calculate the corresponding quantity.

Provide preset rupee buttons:

₹10
₹20
₹30
₹40
₹50
₹100
₹200
Custom

Example:

Buffalo milk costs ₹80 per litre.

₹20 = 250 ml.
₹40 = 500 ml.
₹60 = 750 ml.
₹80 = 1 litre.

Formula:

Calculated quantity =
Entered amount / Product rate × 1000.

Example:

Cow milk costs ₹60 per litre.

Customer requests ₹20 of cow milk.

Calculated quantity = 333.333 ml.

Display approximately 333 ml.

Preserve the original ₹20 selling amount.

Do not recalculate the selling amount from the rounded
quantity and create a mismatch.

Store:

- Entry mode.
- Original entered value.
- Product rate.
- Calculated quantity.
- Charged amount.

Support quantity-based and rupee-based products within
the same transaction.

============================================================
16. CURRENT BILL AND CART
============================================================

Support multiple products in one transaction.

Example:

Buffalo Milk - 1 L - ₹80
Cow Milk - 500 ml - ₹30
Curd - 250 g - ₹25

Total = ₹135.

The owner should be able to:

- Add products.
- Add the same product multiple times.
- Increase quantities.
- Decrease quantities.
- Edit quantities.
- Remove individual items.
- Clear the current bill.
- Repeat the previous purchase.
- Review the transaction total.
- View the customer's existing outstanding balance.
- View the projected balance after the sale.

On mobile devices, keep the current total and checkout
action easily accessible without excessive scrolling.

On desktop devices, display the current bill beside
the product selection area.

Support keyboard shortcuts where appropriate.

============================================================
17. PAYMENT OPTIONS
============================================================

Provide three prominent payment status buttons.

A. PAID

The customer pays the complete transaction amount.

B. CREDIT

The customer pays nothing immediately.

Add the complete amount to the outstanding balance.

C. PARTIAL PAYMENT

The owner enters the amount received.

Add the remaining amount to the outstanding balance.

Supported payment methods:

- Cash
- UPI
- Bank transfer
- Other

Payments are manually recorded by the owner.

Do not integrate an online payment gateway in Phase 1.

Example:

Previous outstanding balance = ₹500.

Current purchase = ₹200.

Customer pays = ₹150.

New outstanding balance = ₹550.

Formula:

New balance =
Previous balance + Purchases - Payments + Adjustments.

Support separate payments without a new purchase.

Example:

Customer owes ₹2,500.

Customer pays ₹2,000.

Remaining balance = ₹500.

Support advance payments.

Example:

Customer owes ₹500.

Customer pays ₹1,000.

New advance credit = ₹500.

Automatically apply available advance credit to future
purchases through the customer ledger.

Clearly distinguish:

- Outstanding balance.
- Advance credit.
- Fully settled balance.

Do not double-count payments recorded during checkout.

============================================================
18. WALK-IN CUSTOMER BILLING
============================================================

Walk-in customers do not require registration.

The owner should be able to:

- Select Walk-in.
- Choose products.
- Choose quantities or amounts.
- Record payment.
- Save the transaction.

Walk-in transactions should require full payment in Phase 1.

Walk-in transactions must contribute to:

- Total sales.
- Product quantities sold.
- Cash collection.
- UPI collection.
- Daily reports.
- Monthly reports.

Walk-in transactions must not be assigned to an existing
registered customer account.

============================================================
19. MULTIPLE PURCHASES PER DAY
============================================================

A customer can make multiple purchases on the same day.

Example:

Customer #001 - Karthik

7:00 AM:
Buffalo Milk 1 L - ₹80.

11:00 AM:
Curd 500 g - ₹50.

6:00 PM:
Buffalo Milk 2 L - ₹160.

Daily total:

Buffalo Milk = 3 L.
Curd = 500 g.
Purchase amount = ₹290.

Store all three purchases as independent transactions.

Never overwrite an earlier purchase when recording another
purchase on the same date.

The daily and monthly registers should automatically
aggregate these transactions.

Every transaction must have a unique ID and timestamp.

Protect against accidental double submissions.

If an identical transaction is entered within a short period
for the same customer, show a duplicate warning while
allowing the owner to confirm a legitimate repeat purchase.

============================================================
20. DIGITAL REGISTER
============================================================

The digital register must replicate the familiarity of
traditional physical dairy registers.

Provide three register views.

A. DAILY REGISTER

Columns:

- Serial number.
- Customer name.
- Buffalo milk quantity.
- Cow milk quantity.
- Curd quantity.
- Purchase amount.
- Payment received.
- Net balance movement.
- Customer balance.
- Actions.

Provide:

- Date picker.
- Previous day.
- Next day.
- Today shortcut.
- Search.
- Product filters.
- Payment filters.
- Daily totals.
- Transaction details.

Keep serial numbers in ascending numerical order by default.

Distinguish vacant slots from registered customers who
made no purchases.

B. MONTHLY REGISTER

Create an Excel-like spreadsheet view.

Rows:
Customer serial numbers and names.

Columns:
Day 1 through the actual final day of the selected month.

Additional columns:
- Total quantity.
- Total amount.

Provide selectable views:

- Buffalo Milk.
- Cow Milk.
- Curd.
- Total purchase amount.
- Payments.
- Outstanding balance.

Support 28, 29, 30 and 31-day months correctly.

Freeze serial number and customer name columns where
appropriate on desktop.

Allow horizontal scrolling inside the table.

Keep the rest of the application responsive.

Include monthly totals.

Allow selecting a cell to inspect the individual
transactions for that customer and date.

C. TRANSACTION REGISTER

Display every individual transaction.

Columns:

- Transaction ID.
- Date.
- Time.
- Serial number.
- Customer name.
- Products.
- Quantities.
- Rates.
- Total.
- Paid amount.
- Payment method.
- Payment status.
- Actions.

Support filtering, sorting and searching.

============================================================
21. CUSTOMER LEDGER
============================================================

Every registered customer must have a complete account
statement.

Example:

Date       Particulars       Purchase   Paid    Balance

01 Dec     Opening balance      -         -       ₹500
01 Dec     Buffalo milk        ₹80        -       ₹580
02 Dec     Cow milk           ₹120        -       ₹700
03 Dec     Curd               ₹100        -       ₹800
04 Dec     Payment              -       ₹500      ₹300
05 Dec     Buffalo milk       ₹160        -       ₹460

Display:

- Opening balance.
- Purchases.
- Payments.
- Adjustments.
- Running balance.
- Closing balance.

Support:

- Custom date ranges.
- Monthly filtering.
- Transaction details.
- Payment recording.
- Printable statements.
- PDF export.
- CSV export.

Ensure that historical statements remain correct when
a customer is archived or their serial number is reassigned.

============================================================
22. PRICE MANAGEMENT
============================================================

The dairy owner can change product prices whenever required.

Each product has its own price history.

Support:

- Current price.
- New price.
- Effective date.
- Previous prices.
- Price change history.

Example:

Buffalo milk costs ₹80/L until January 15.

From January 16, it costs ₹85/L.

A customer purchases 1 litre every day during January.

January 1–15:

15 × ₹80 = ₹1,200.

January 16–31:

16 × ₹85 = ₹1,360.

Total January bill = ₹2,560.

Changing a product price must never recalculate or alter
historical purchases.

Store the actual product price used in each transaction
line item.

Allow scheduled future price changes.

When a rate changes, create an in-app price-change
notification.

For backdated purchases, use the appropriate historical
rate by default.

Require confirmation and an audit entry for manual
rate overrides.

============================================================
23. MONTHLY AND WEEKLY BILLING
============================================================

The application must calculate customer bills automatically
based on recorded transactions.

Support:

- Daily statements.
- Weekly bills.
- Monthly bills.
- Custom date-range statements.

Monthly invoice example:

Dairy shop name.
Dairy shop address.
Owner mobile number.

Customer name: Karthik.
Serial number: #001.
Billing period: December 2026.

Buffalo Milk:
30 L × ₹80 = ₹2,400.

Cow Milk:
10 L × ₹60 = ₹600.

Curd:
5 kg × ₹100 = ₹500.

Total purchases: ₹3,500.
Previous dues: ₹500.
Payments received: ₹1,000.

Total payable: ₹3,000.

If different rates were used during the billing period,
show separate rate-wise product summaries.

Include optional detailed daily purchase history.

Support:

- Bill preview.
- Professional PDF generation.
- Printing.
- Downloading.
- WhatsApp sharing through a prefilled message or
  supported device sharing functionality.
- Individual customer bill generation.
- Monthly bill list for all customers.
- Paid, partially paid and outstanding status.

Do not add the same previous balance repeatedly when
generating bills.

Re-generating a statement must not create new ledger
charges.

Invoices should respect the selected billing period and
historical payment information.

Phase 1 can generate due statements locally when the
application opens or when the owner requests them.

Server-side scheduled bill generation belongs to Phase 2.

============================================================
24. DASHBOARD
============================================================

The dashboard must use actual database records.

Do not use hardcoded revenue or fake analytics.

TODAY'S OVERVIEW

- Total registered customers.
- Active customers.
- Vacant serial numbers.
- Customers who purchased today.
- Total transactions.
- Buffalo milk sold.
- Cow milk sold.
- Curd sold.
- Total sales.
- Cash received.
- UPI received.
- Other payments.
- Credit sales.
- Previous dues collected.
- Total outstanding balances.

MONTHLY OVERVIEW

- Monthly sales.
- Monthly collection.
- Outstanding accounts.
- Advance balances.
- Total milk sold.
- Total curd sold.
- Walk-in sales.
- Registered customer sales.

Provide useful charts:

- Daily sales trend.
- Product-wise sales.
- Payment method distribution.
- Sales versus collections.

Provide filters:

- Today.
- Yesterday.
- This week.
- This month.
- Last month.
- Custom date range.

Do not confuse sales revenue with money collected.

If the owner collects an old outstanding payment,
it must increase collections without increasing today's
sales revenue.

============================================================
25. OUTSTANDING DUES
============================================================

Create a dedicated outstanding dues screen.

Display:

- Serial number.
- Customer name.
- Outstanding amount.
- Payment cycle.
- Last payment date.
- Last purchase date.
- Due date where applicable.
- Overdue status.
- Record payment button.

Provide filters:

- All outstanding accounts.
- Daily dues.
- Weekly dues.
- Monthly dues.
- Overdue customers.
- Archived customers with outstanding balances.
- Advance credit accounts.

Support sorting by:

- Highest outstanding balance.
- Oldest outstanding balance.
- Serial number.
- Customer name.

Allow optional credit limit configuration.

Show a warning when the customer exceeds their configured
credit limit.

The owner may explicitly override the warning.

============================================================
26. NOTIFICATIONS AND REMINDERS
============================================================

Implement a functional in-app notification centre
in Phase 1.

Notifications should include:

- End-of-month billing reminders.
- Weekly payment reminders.
- Outstanding payment reminders.
- Overdue customer reminders.
- Upcoming price changes.
- Effective price changes.
- Backup reminders.
- Offline status.
- New application version availability.

Allow the owner to:

- View notifications.
- Mark notifications as read.
- Configure reminder preferences.
- Open the corresponding customer or billing screen.

Prevent duplicate reminders for the same event.

Phase 1 reminders may be generated when the application
is running or reopened.

Future phases will introduce reliable server-side
scheduling and customer notifications.

Do not pretend that a closed application can always
execute scheduled tasks without the required infrastructure.

============================================================
27. TRANSACTION CORRECTIONS AND AUDIT HISTORY
============================================================

Owners may accidentally enter incorrect quantities,
amounts or payments.

Allow authorized correction of transactions.

Requirements:

- Inspect original transaction.
- Correct quantity.
- Correct product.
- Correct payment amount.
- Correct payment method.
- Void a transaction.
- Enter a reason.
- Recalculate affected balances.
- Update reports.
- Preserve original transaction history.

Do not permanently erase financial transactions.

Use linked reversals or equivalent auditable correction
records.

Maintain an audit log containing:

- Action type.
- Original values.
- Updated values.
- Reason.
- Timestamp.
- Acting owner.
- Related customer ID.
- Related transaction ID.

Prevent a transaction from being reversed twice.

Provide a short undo option after saving a transaction
where appropriate, implemented through auditable reversal.

============================================================
28. DAILY CLOSING AND REPORTS
============================================================

Implement reports for:

- Daily sales.
- Weekly sales.
- Monthly sales.
- Product-wise sales.
- Product quantities sold.
- Customer-wise sales.
- Walk-in sales.
- Cash collection.
- UPI collection.
- Other payments.
- Credit sales.
- Outstanding balances.
- Advance balances.
- Payments received.
- Archived customer balances.
- Transaction corrections.

Provide a daily closing summary.

Example:

Opening cash: ₹1,000.
Cash collected: ₹8,000.
Cash withdrawn: ₹2,000.
Expected closing cash: ₹7,000.

Allow the owner to enter actual closing cash and
calculate the difference.

Maintain daily closing history.

Provide CSV and printable report exports.

Do not calculate profit from sales alone.

Expense management and detailed profitability will be
implemented in Phase 4.

============================================================
29. SETTINGS
============================================================

Create a complete Settings page containing:

SHOP SETTINGS

- Shop name.
- Owner name.
- Mobile number.
- Shop address.
- Initial serial number configuration.
- Add more serial numbers.

PRODUCT SETTINGS

- Buffalo milk price.
- Cow milk price.
- Curd price.
- Price history.
- Quantity presets.
- Rupee presets.

BILLING SETTINGS

- Default payment status.
- Default payment method.
- Payment cycle defaults.
- Invoice preferences.
- Credit limit preferences.

SECURITY SETTINGS

- Change passcode.
- Auto-lock duration.
- Manual lock.

DATA MANAGEMENT

- Export backup.
- Restore backup.
- CSV customer import.
- Export customers.
- Export transactions.
- Database information.
- Last backup date.

APPLICATION SETTINGS

- Install application.
- Application version.
- Offline status.
- Update availability.
- Notification preferences.
- Demo mode.

Require explicit confirmation before destructive operations.

============================================================
30. BACKUP AND RESTORE
============================================================

Phase 1 uses a local-first database.

Therefore, backup and restore are critical features.

Implement:

- Complete database export.
- Versioned JSON backup.
- Backup creation timestamp.
- Shop identification.
- Customer records.
- Serial number assignments.
- Purchase transactions.
- Payments.
- Product pricing history.
- Settings.
- Audit records.

Provide a restore workflow.

Before restoring:

1. Validate the backup structure.
2. Validate schema version.
3. Check record relationships and IDs.
4. Check monetary and quantity values.
5. Show backup summary.
6. Warn the owner before replacement.
7. Offer a backup of existing records.
8. Restore atomically.

If restoration fails, preserve existing records.

Do not include plaintext passcodes.

Clearly inform the owner that local records can be lost
if browser site data is cleared or the device is damaged.

Do not describe local browser storage as a cloud backup.

============================================================
31. DATABASE ARCHITECTURE
============================================================

Design a normalized, versioned database using IndexedDB
with Dexie.js for Phase 1.

Prepare for future PostgreSQL integration.

Include suitable tables or object stores for:

- shops
- owners
- serial_slots
- customers
- serial_assignments
- products
- product_price_history
- sales
- sale_items
- payments
- ledger_entries
- adjustments
- invoices
- notifications
- audit_logs
- daily_closings
- settings
- backup_metadata
- sync_outbox

Use UUIDs for internal identifiers.

Include shop_id on all business-owned records.

Use appropriate indexes for:

- Shop ID.
- Customer ID.
- Serial number.
- Transaction ID.
- Transaction date.
- Payment date.
- Product ID.
- Account status.

Recommended common fields:

- id
- shop_id
- created_at
- updated_at
- created_by
- revision
- status

Store timestamps consistently and derive Indian business
dates using Asia/Kolkata.

Implement atomic database transactions.

Saving a purchase must correctly save:

- Sale.
- Sale items.
- Payment if applicable.
- Ledger movement.
- Audit information.

If any operation fails, roll back the entire purchase.

Do not allow partially saved financial transactions.

Use a clearly defined source of truth for account balances.

Derived balances must always be reconcilable with the
underlying ledger.

Prepare unique operation IDs and idempotency support
for future cloud synchronization.

Use the same business logic for demo and actual data,
while keeping their storage isolated.

============================================================
32. FUTURE PHASE 2 — CLOUD AND CUSTOMER PORTAL
============================================================

Do not implement this entire phase now.

Understand and prepare for it architecturally.

PHASE 2 FEATURES:

- Supabase integration.
- PostgreSQL cloud database.
- Secure owner authentication.
- Account recovery.
- Multi-tenant shop isolation.
- Row Level Security.
- Cross-device synchronization.
- Cloud backups.
- Offline synchronization queue.
- Conflict resolution.
- Duplicate transaction prevention.
- Customer private access links.
- Customer portal.
- Complaint management.
- Automated monthly bill generation.
- Server-side scheduled reminders.
- Push notifications.
- WhatsApp bill sharing.
- Price change announcements.

CUSTOMER PORTAL

Customers should be able to access a private link
without mandatory account creation.

Example:

Customer receives a private link through WhatsApp.

The link displays only that customer's permitted records.

Customer features:

- View registered name.
- View serial number.
- View today's purchases.
- View daily purchase history.
- View Buffalo milk quantities.
- View Cow milk quantities.
- View Curd quantities.
- View current product prices.
- View monthly bill.
- View outstanding amount.
- View payment history.
- Download invoices.
- Raise complaints.
- Track complaint status.
- Receive price announcements.

Private links must be unpredictable, revocable and
replaceable.

They must never be based solely on serial numbers.

Customer links must be invalidated when appropriate,
including account archival and reassignment.

CUSTOMER COMPLAINT SYSTEM

Example:

Customer actually purchases 1 litre of Buffalo milk.

Owner mistakenly records 2 litres.

Customer opens their purchase history.

Customer selects the incorrect transaction.

Customer submits:

- Transaction reference.
- Recorded quantity.
- Actual quantity.
- Complaint description.
- Optional supporting information.

Owner receives notification.

Owner can:

- Approve.
- Reject with a reason.
- Request clarification.

If approved:

- Correct the affected transaction.
- Recalculate the bill.
- Recalculate outstanding balance.
- Preserve the original transaction.
- Notify the customer.
- Maintain complaint history.

Customers must never directly edit financial records.

Complaint statuses:

- Pending.
- Under review.
- Approved.
- Rejected.
- Resolved.

============================================================
33. FUTURE PHASE 3 — COMMERCIAL SaaS
============================================================

Prepare for a complete SaaS administration platform.

SUPER ADMIN FEATURES:

- Separate secure login.
- Dairy business onboarding.
- Shop management.
- Owner management.
- Subscription plans.
- Trial periods.
- Monthly subscriptions.
- Annual subscriptions.
- Subscription renewals.
- Subscription invoices.
- Payment gateway integration.
- Account suspension.
- Account reactivation.
- Plan limits.
- Revenue analytics.
- Monthly recurring revenue.
- Customer retention.
- Support requests.
- Announcement management.
- Application usage analytics.
- Feature configuration.

Example subscription plans for future testing:

Basic: ₹299/month.
Standard: ₹499/month.
Premium: ₹799/month.

Do not hardcode these commercial prices into the business
logic.

Each dairy shop must have completely isolated data.

Shop A and Shop B may both use customer serial number #001.

Neither shop must be able to access the other's records.

Future subscription restrictions must not silently destroy
or permanently lock away a dairy owner's historical data.

============================================================
34. FUTURE PHASE 4 — ADVANCED BUSINESS MANAGEMENT
============================================================

Future features include:

- Inventory management.
- Milk procurement tracking.
- Supplier management.
- Buffalo milk stock.
- Cow milk stock.
- Curd stock.
- Stock adjustments.
- Wastage tracking.
- Expense management.
- Electricity expenses.
- Packaging expenses.
- Transportation expenses.
- Employee expenses.
- Profit and loss statements.
- Purchase cost tracking.
- Employee accounts.
- Employee permission management.
- Multiple shop branches.
- Additional dairy products.
- Thermal printer integration.
- QR code customer identification.
- Telugu language.
- Hindi language.
- Advanced analytics.
- Automated WhatsApp messaging.

These features are future requirements.

Do not implement unnecessary delivery management,
delivery routes or delivery employee workflows.

This is a retail dairy shop application.

============================================================
35. NON-NEGOTIABLE BUSINESS RULES
============================================================

1. Serial numbers must never automatically change.

2. Removed customers leave their serial numbers vacant.

3. Reassigned serial numbers must never transfer historical
   financial records to the new customer.

4. Every customer must have an independent internal ID.

5. Multiple purchases on the same day must be supported.

6. Historical selling prices must remain unchanged.

7. Every financial transaction must be traceable.

8. Payments must never be double-counted.

9. All calculations must preserve paise-level accuracy.

10. Advance payments must be supported.

11. Partial payments must be supported.

12. Walk-in sales must contribute to total sales.

13. Credit sales must be associated with registered
    customer accounts.

14. Archived customer records must remain recoverable.

15. Existing purchase records must survive application
    updates.

16. Offline operations must remain functional.

17. All business-owned records must be associated with
    the appropriate shop.

18. Financial corrections must preserve original history.

19. No fake business statistics in actual shop mode.

20. No non-functional buttons or placeholder interactions
    in implemented features.

21. A failed database write must never display a successful
    transaction confirmation.

22. Monthly statement generation must never duplicate
    customer charges.

23. No customer should be charged automatically simply
    because a day passes.

24. No purchase should be recorded unless the owner
    explicitly saves it.

25. A regular customer who does not visit the shop on
    a particular day must have no purchase recorded for
    that day.

============================================================
36. PHASE 1 IMPLEMENTATION SCOPE
============================================================

IMPLEMENT THE FOLLOWING NOW:

[ ] Complete React and TypeScript project.
[ ] Genuine installable PWA.
[ ] Web App Manifest.
[ ] Application icons.
[ ] Service worker.
[ ] Offline application functionality.
[ ] Persistent IndexedDB database.
[ ] Database migrations.
[ ] Responsive mobile and desktop UI.
[ ] Owner onboarding.
[ ] Local owner passcode lock.
[ ] Change passcode.
[ ] Demo mode.
[ ] Dashboard.
[ ] Permanent serial number management.
[ ] 200 initial serial number slots.
[ ] Customer registration.
[ ] Customer editing.
[ ] Customer archival.
[ ] Serial number reassignment.
[ ] Opening balance management.
[ ] CSV customer import.
[ ] Buffalo milk billing.
[ ] Cow milk billing.
[ ] Curd billing.
[ ] Quantity-based billing.
[ ] Rupee-based billing.
[ ] Customizable presets.
[ ] Multiple product billing.
[ ] Multiple purchases per day.
[ ] Walk-in sales.
[ ] Cash payments.
[ ] UPI payments.
[ ] Other payment methods.
[ ] Credit purchases.
[ ] Partial payments.
[ ] Advance payments.
[ ] Customer ledger.
[ ] Daily register.
[ ] Monthly register.
[ ] Transaction register.
[ ] Price management.
[ ] Historical price preservation.
[ ] Scheduled price changes.
[ ] Outstanding dues.
[ ] Customer statements.
[ ] Weekly bills.
[ ] Monthly bills.
[ ] PDF invoices.
[ ] Printable bills.
[ ] Manual WhatsApp sharing.
[ ] In-app reminders.
[ ] Transaction corrections.
[ ] Audit history.
[ ] Daily closing.
[ ] Business reports.
[ ] CSV exports.
[ ] Shop settings.
[ ] Backup export.
[ ] Backup restore.
[ ] Automated tests.
[ ] Production build.
[ ] Installation documentation.

DO NOT IMPLEMENT YET:

- Full cloud backend.
- Live multi-tenant synchronization.
- Customer portal.
- Customer complaint platform.
- Super Admin dashboard.
- Subscription payment gateway.
- Automated WhatsApp API.
- Advanced inventory management.
- Employee management.
- Multi-branch management.

Prepare clean integration points for these future features.

============================================================
37. REQUIRED TESTING AND ACCEPTANCE CRITERIA
============================================================

Write automated tests for critical business logic.

Test at least the following scenarios.

TEST 1 — SERIAL NUMBER REASSIGNMENT

Assign Karthik to #001.

Record ₹1,500 outstanding.

Archive Karthik.

Verify #001 becomes vacant.

Assign Rahul to #001.

Verify Rahul starts with zero outstanding.

Verify Karthik retains ₹1,500 outstanding.

Verify all other serial numbers remain unchanged.

TEST 2 — MULTIPLE DAILY PURCHASES

Record:

1 L Buffalo Milk in the morning.
2 L Buffalo Milk in the evening.
500 g Curd.

Verify three separate purchase records.

Verify the daily total is 3 L Buffalo Milk and 500 g Curd.

TEST 3 — PARTIAL PAYMENT

Previous balance = ₹500.
Purchase = ₹200.
Payment = ₹150.

Expected outstanding = ₹550.

TEST 4 — ADVANCE PAYMENT

Outstanding = ₹500.
Payment = ₹1,000.

Expected advance = ₹500.

New purchase = ₹200.

Expected remaining advance = ₹300.

TEST 5 — PRICE CHANGE

Original rate = ₹80/L.
Purchase = 2 L.

Expected original amount = ₹160.

Change price to ₹90/L.

New purchase = 2 L.

Expected new amount = ₹180.

Expected original amount remains ₹160.

TEST 6 — RUPEE-BASED BILLING

Cow milk rate = ₹60/L.

Customer purchases ₹20 worth of cow milk.

Expected displayed quantity approximately 333 ml.

Expected charged amount exactly ₹20.

TEST 7 — WALK-IN BILLING

Record a ₹100 walk-in cash sale.

Verify total sales increase by ₹100.

Verify cash collection increases by ₹100.

Verify no registered customer's balance changes.

TEST 8 — OFFLINE FUNCTIONALITY

Load the production application online.

Wait until the service worker is active.

Disable the network.

Reload the application.

Record sales and payments.

Create a customer.

Close and reopen the application while offline.

Verify all records remain available.

TEST 9 — BACKUP AND RESTORE

Create a backup.

Restore it into an isolated test database.

Verify customer records, balances, transactions,
product prices and serial assignments match.

TEST 10 — INSTALLABILITY

Verify:

- Manifest is valid.
- Icons are available.
- Service worker is registered.
- Offline navigation works.
- Application opens in standalone mode when installed
  on a supported device.
- Application can be reopened after installation.

TEST 11 — RESPONSIVE LAYOUT

Test at minimum:

- 360px mobile width.
- 390px mobile width.
- 430px mobile width.
- 768px tablet width.
- 1366px laptop width.
- 1920px desktop width.

Verify:

- No unintended page overflow.
- No inaccessible buttons.
- No overlapping navigation.
- No clipped financial values.
- Billing remains usable with the mobile keyboard open.

TEST 12 — ACCOUNTING RECONCILIATION

Verify sales, payments, advances, reversals and outstanding
balances reconcile correctly.

Collecting a previous outstanding payment must not increase
current sales revenue.

TEST 13 — TRANSACTION CORRECTION

Correct an existing quantity.

Verify the original record is preserved.

Verify the customer balance is corrected.

Verify reports display the corrected amount.

Verify reversal cannot be applied twice.

TEST 14 — DATE AND MONTH BOUNDARIES

Test:

- February.
- Leap years.
- 30-day months.
- 31-day months.
- Indian midnight.
- Year-end billing.
- Scheduled price changes.

TEST 15 — DATA PERSISTENCE

Create records.

Refresh the browser.

Close the application.

Reopen it.

Verify all records persist.

Verify application updates do not erase the database.

============================================================
38. DEVELOPMENT AND DELIVERY INSTRUCTIONS
============================================================

Before implementation:

1. Inspect the existing workspace.

2. Identify any existing prototype and evaluate whether
   parts of its business logic can be reused.

3. Preserve existing files and user data.

4. Create a clean project structure.

5. Create a DEVELOPMENT_PLAN.md file.

6. Create a REQUIREMENTS.md file containing the complete
   long-term product requirements.

7. Create an ARCHITECTURE.md file documenting database
   models, business logic and future cloud integration.

8. Create a PHASE_1_CHECKLIST.md file to track progress.

Then begin actual implementation immediately.

Do not stop after creating a plan.

Do not stop after generating a landing page.

Do not stop after creating a dashboard.

Do not stop after generating static HTML.

Do not stop after creating mock data.

Implement the functional application.

Work through Phase 1 systematically.

If a dependency or implementation approach fails,
diagnose the issue and use a suitable alternative.

Do not ask me to manually write code.

Do not ask unnecessary questions about minor design or
implementation decisions.

Make sensible engineering decisions independently.

If a significant business decision is genuinely unresolved,
document your assumption and continue independent work.

Run:

- Dependency installation.
- TypeScript checks.
- Lint checks.
- Unit tests.
- Integration tests.
- End-to-end tests.
- Production build.
- PWA verification.

Fix issues identified during testing.

Test the production build rather than relying only on
the development server.

Provide:

1. Complete source code.
2. Fully functional application.
3. Working local development preview.
4. Production build.
5. Installable PWA.
6. README.md.
7. Setup instructions.
8. Mobile installation instructions.
9. Desktop installation instructions.
10. Database architecture documentation.
11. Backup and restore instructions.
12. Automated test results.
13. Phase 1 completion checklist.
14. Remaining limitations.
15. Phase 2 integration roadmap.

If suitable hosting is available and authorized, deploy
the application to a working HTTPS URL.

If deployment is blocked, provide the complete deployable
project and clearly explain the exact blocker.

Never claim an application is deployed, installed or
tested unless it has been verified.

============================================================
39. FINAL PRODUCT EXPECTATION
============================================================

Imagine an Indian dairy shop owner with 200 customers,
standing behind a busy retail counter.

Ten customers are waiting.

The owner opens the installed application.

Enters serial number 001.

The application instantly displays Karthik.

The owner selects Buffalo Milk.

Taps 1 L.

Selects Credit.

Saves the transaction.

The application automatically updates:

- Customer balance.
- Daily register.
- Monthly register.
- Customer ledger.
- Outstanding dues.
- Dashboard.
- Sales reports.

The billing screen immediately becomes ready for the
next customer.

The entire transaction should require minimal effort.

The application must work even if the internet connection
is unavailable.

This is the core experience around which everything
must be designed.

The long-term objective is to build commercially viable
SaaS software that dairy owners are willing to pay for
every month.

Start developing Phase 1 now.

Continue until the functional Phase 1 application has
been implemented and verified, or a genuine technical
blocker prevents further progress.Phase 2 specification is preserved in full in PHASE_2_REQUIREMENTS.md.
