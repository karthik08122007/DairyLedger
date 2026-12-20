# Shop isolation
The API uses a restricted login. Directory queries and session enrollment run before switching roles. Financial reads and writes run as dairy_runtime with transaction-local shop, actor and device context. Row policies check membership and revocation. Portal operations derive the shop and customer from token records. Internal jobs use service context scoped to one shop.

The API can establish service context across shops. Protect the database credential accordingly. Keep dairy out of public API schemas. Never give the browser either database role. Test cross-shop queries using separate identities and identical serials before rollout.
