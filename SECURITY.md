# Security Policy

## Supported Versions

Only the latest release / `main` branch receives security fixes.

| Version | Supported |
|---------|-----------|
| `main`  | Yes       |
| Older tags / commits | No |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Use one of the following private channels:

- GitHub **Security Advisories** → *Report a vulnerability* on this repository (preferred)
- Email: `system-mini@outlook.com`

Please include:

- A description of the issue and its impact
- Steps to reproduce (a minimal PoC is very helpful)
- Affected version / commit
- Any suggested fix, if you have one

You should receive an acknowledgement within a few days. We will coordinate a fix and disclosure timeline with you before publishing anything publicly.

## Security Model

RelayBackup is designed for **self-hosted, trusted-network or private-tunnel use**. It intentionally makes a few trade-offs that you should understand before exposing it.

### Authentication

- On first start the server generates a random **admin token** and prints it to the console. It is also stored in `server/data/`.
- All mutating endpoints require the `X-Token` header:
  - `PUT /api/upload`
  - `POST /api/folders`, `POST /api/rename`, `POST /api/logs`
  - all `DELETE` / `DEL` endpoints
- Read endpoints are **public by design**: file list, folder list, statistics, sync logs, and file downloads. This is a deliberate choice for simple sharing — it means anyone who can reach the server can enumerate filenames, sizes, hashes, and log messages.

### What is *not* built in

- **No TLS** — the HTTP server speaks plain HTTP. Tokens and file contents travel in cleartext.
- **No rate limiting** — token guessing and brute force are not throttled.
- **No per-user permissions** — there is a single admin token; there are no accounts or ACLs.
- **No CSRF protection** — the API relies on a custom header; browsers will not send it cross-origin without CORS, but do not treat the API as a hardened auth boundary.
- **No audit log of admin actions** — sync logs record client activity, not who performed a manual delete or rename.

### Deployment recommendations

1. **Do not expose the server directly to the public internet.**
   - Run it on a private LAN, or behind a VPN / WireGuard / Tailscale network.
   - If you must use an frp-style tunnel, prefer `stcp` with a shared secret and bind the visitor to `127.0.0.1`. Do not open a public TCP port for the backup service.
2. **Terminate TLS at a reverse proxy** (nginx, Caddy, Traefik) if access over an untrusted network is required, and forward to the Node server on localhost.
3. **Restrict who can reach read endpoints** at the network/proxy layer, since metadata and downloads are public.
4. **Protect the token** — treat `server/data/token` and client `config.json` as secrets. Do not commit them (they are gitignored) and do not share them in logs or screenshots.
5. **Keep the data directory private** — `server/data/` contains the SQLite database and all file blobs. Restrict filesystem permissions to the service user.
6. **Back up the database and blobs together** — a partial backup can leave orphaned metadata or unreferenced files.
7. **Use a dedicated service user** — run the server/client as a non-root user where possible.

### Data handling

- Uploaded content is addressed by its SHA-256 hash and stored once. Identical files from different clients share one physical blob.
- Deletes are soft: metadata is retained for 30 days, while physical data is removed immediately once no active version references it.
- The sync log stores file paths and client-supplied messages. Avoid putting sensitive data in filenames if logs are accessible to others.

## Scope

This policy covers the RelayBackup server and client code in this repository. Vulnerabilities in third-party infrastructure (GitHub, Node.js, your reverse proxy, tunnels) should be reported to their respective maintainers.
