# Operate a limited-access pilot

Use a dedicated Linux account with current patched Node 24 LTS (tested with 24.24.0). No runtime packages, payment gateway or email service are needed. The host is a single process with SQLite on local disk. Do not replicate the database across shared network filesystems. For higher scale, redesign session storage, distributed throttling and data durability before accepting traffic.

## Local two-person trial

1. Run `LOCAL_ONLY=1 node server.mjs` in a terminal. Open `http://127.0.0.1:8787`. Loopback mode is for a trusted local machine only. The loopback cookie has no Secure flag.
2. In a second terminal, in the same directory with the same DATA_DIR, run `node tools/admin.mjs create 14`. The one-time output contains a tenant ID, seat ID and a reusable owner key. Never paste this output in chat, tickets or logs.
3. Use `node tools/admin.mjs issue TENANT_ID reviewer` for a separate reviewer. Only supply the new seat key to that person through your secret manager. Each workspace supports 20 seats and 100 saved reviews in its current retention window.
4. Download the example CSV, import it in each browser, set the same deposit and commission ceiling and run checks. Open **Team workspace**. The owner submits the review. In an independent browser profile, the reviewer signs in and acknowledges or returns it. The owner may remove the record. Acknowledgement does not settle a payment.
5. Revoke a key using `node tools/admin.mjs revoke TENANT_ID SEAT_ID`. List seat IDs and roles using `node tools/admin.mjs list TENANT_ID`. Remove the whole workspace using `node tools/admin.mjs delete TENANT_ID --confirm` only with the owner's authorization. Extend an existing trial with `node tools/admin.mjs extend TENANT_ID 14`. There is no automatic billing.

## Hosting

Run behind a dedicated TLS reverse proxy that preserves the original Host header. Bind the Node port to loopback and never expose plain HTTP. Configure PUBLIC_ORIGIN as the exact HTTPS scheme and host with any non-default port. Use DATA_DIR for the encrypted volume. Do not log request bodies, headers or keys. Configure MFA and rate limits at the proxy. Keep access private until a security and legal review has been completed. Use a synthetic workspace for all readiness checks.

```sh
export PUBLIC_ORIGIN=https://reviews.example.org
export DATA_DIR=/srv/satrproof/data
node server.mjs
```

An optional single-host Compose definition uses that origin and its own named volume. Set a real approved hostname first. Run `docker compose up --build -d`, then `docker compose exec workspace node tools/admin.mjs create 14`. Use the same exec prefix for any admin command in a container. Check `/health` through the proxy. Pull and validate a current patched base image, verify the image digest in your registry and scan before rollout. Docker was unavailable in the development environment, so the native Node path is the exercised path.

## Recovery

Keep encrypted snapshots with the service stopped, a documented expiry policy and restricted restore access. Restore to a clean host, check SQLite integrity offline and invalidate the restored sessions and keys by replacing the seats before reconnecting. Retest access from both workspaces. Review owners must re-check any pending entries after rollback. Avoid reintroducing erased records. No host, backups, renewal or billing service is provisioned by this repository.
