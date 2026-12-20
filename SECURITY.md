# Security review
The deployment requires HTTPS, same-origin JSON requests, validated bearer sessions, restricted database roles, tenant policies and private, uncached API responses. Token holders have access until expiry or revocation. Keep link fragments, exports, authentication tokens and credentials out of logs and tickets.

Residual risks include offline device access, browser storage loss, shared-project configuration, broad server credentials and large request sizes. Review provider redirects, database privileges, rate limits, retention, incident handling, independent backups and real-device revocation before admitting customers. Local isolation tests alone cannot certify a production installation.
