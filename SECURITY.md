# Security and data handling

Use synthetic or redacted statements until a qualified reviewer has assessed the deployment. Do not send files, credentials, or logs with account details to a public discussion. Report privately to the repository owner. Stop using a compromised seat, revoke it and review the host and access logs.

## Boundaries

| Location | Data | Controls and limits |
|---|---|---|
| Public scenario site | Fixed fictional amounts and display settings | No bank link, upload control, credentials, third-party scripts or background analytics. Host request logs may still exist. |
| Browser | Complete selected file and current amounts, held in memory | One SR sheet, up to 4 MB compressed or CSV, 24 MB declared ZIP contents, 12 MB per part, 48 columns, 10,000 transaction rows. Exports include amounts and row positions. Treat exports as confidential. |
| Review service | Random workspace and seat identifiers, roles, dates, hashed secrets, hashed sessions, user-submitted summary | No file endpoint. JSON under 901 bytes, exact allowed fields, same origin, strict session cookie, no cross-origin grants. Counterpart sees counts and status. |
| Server disk | SQLite with fingerprints, counts, currency, format, user references, match status and timestamps | Single host, directory 0700, database 0600. Require encrypted storage and protect backups outside the application. No built-in column encryption. |

The fingerprint covers the workspace, bank amount, fee limit and file bytes. Treat it as sensitive pseudonymous metadata. It can link repeated documents in the same workspace. Members with a candidate file and plausible inputs can test guesses. A resaved workbook can change bytes even if the numbers look the same. No automated approval is available. A reviewer must obtain the identical file through a separate authorized channel. Two distinct seats do not prove two people. The API cannot attest that a client ran the documented calculations. Never use this as authority to pay, post entries, or certify tax.

## Controls and remaining risks

- Session identifiers and seat keys are 32 random bytes. Only their digests are stored. A new sign-in invalidates the previous session. Logout invalidates the session. Disable compromised seats through the operator CLI. A seat key is a reusable credential. No SSO or MFA is bundled. Use a second authentication layer at the proxy and deliver keys through an approved secret manager.
- Production requires an exact HTTPS origin, a host-preserving TLS proxy and a secure host-only cookie. A 30-minute idle limit and 8-hour absolute limit apply to the server session. The local calculation view remains open after server expiry. Reset and close the tab on shared devices.
- Server rejection covers wrong host, wrong origin, absent custom request header, mixed tenants, unsupported fields, stale review and self-approval. Traffic is throttled per direct peer. Behind one proxy clients share that limit. Add per-client limits upstream and restrict access to approved clients. Forwarded address headers are ignored.
- Reviews age out after 30 days. Expired tenants are removed after a 30-day renewal window. Pruning runs at startup and every minute while running. Deletion does not cover independent snapshots, downloaded files or host logs. Define and verify separate deletion policies there.
- Never open untrusted spreadsheets. The browser refuses macros, extra sheets and formula cells. It reads displayed XML values without evaluating formulas. This restricted parser cannot authenticate a workbook or detect all corruption. The hosting server and browser extensions are trusted. A compromised deployment could read selected files.
- Limited loads and unexpected formats fail closed. Review flags manually. Do not upload a bank statement, a payment card file, a bulk report, or a document containing customer contact details. Use an isolated deployment with appropriate data residency, security testing and regulatory review before any real customer pilot.

Reference controls from OWASP on [sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [request forgery](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) and [upload constraints](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html). These tests and design notes are not a security certification.
