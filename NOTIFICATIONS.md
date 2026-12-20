# Notifications
In-app messages cover receipts, complaints, bill versions and other updates. Published announcements appear in customer accounts. Reminder settings include minimum due, exclusions, grace, interval and earliest hour in India. Settlement hides due reminders on recalculation.

The daily Vercel job is scheduled for 10 am India time. Later reminder hours require another run after that hour. Owner web push requires consent and VAPID settings. Delivery attempts run in daytime with bounded retries. Provider acceptance does not prove receipt. WhatsApp opens a draft for manual review. Automated WhatsApp, customer push and transactional email delivery are unverified or unavailable.
