# Billing
The server calculates statements from dated ledger entries, grouping line items by product and historical rate. Opening balance plus net activity gives closing balance. The customer cycle and optional shop cutoff determine periods. A repeat run compares the previous snapshot and creates a version only when content changes.

Review disputed entries and revised bills after late postings. Existing periods are rechecked on billing runs. A prolonged missed schedule requires checking the intervening periods. Automated backfill for every missed period and high-volume processing are outstanding.
