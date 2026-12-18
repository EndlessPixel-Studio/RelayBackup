<div align="center">

# RelayBackup

**Back up files from any machine. Browse every version like a file manager. Run it with nothing but Node.js.**

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.5-green.svg)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/runtime%20dependencies-none-brightgreen.svg)](https://github.com/EndlessPixel-Studio/RelayBackup)
[![Docker](https://img.shields.io/badge/Docker-multi--stage-blue.svg)](#docker)
[![CI](https://github.com/EndlessPixel-Studio/RelayBackup/actions/workflows/ci.yml/badge.svg)](https://github.com/EndlessPixel-Studio/RelayBackup/actions/workflows/ci.yml)

[Why RelayBackup](#why-relaybackup) · [How it feels](#how-it-feels) · [Quick Start](#quick-start) · [Comparison](#comparison) · [Features](#features) · [Architecture](#architecture) · [API](#api-reference) · [Web UI](#web-ui) · [Docker](#docker) · [Contributing](#contributing) · [Security](#security) · [License](#license)

</div>

---

## Why RelayBackup?

Most backup tools make you choose between three things you shouldn't have to trade off:

1. **Space efficiency** — deduplication usually means a CLI-only tool with no way to browse what you have.
2. **Usability** — a nice web UI usually means a heavy service stack, databases to install, and config files to babysit.
3. **Safety** — simple sync tools mirror deletions instantly; "backup" tools keep versions forever until your disk fills up.

RelayBackup gives you all three:

- **Content-addressed storage** — every file is stored once by its SHA-256 in `xx/xx/xxxx` shards. Ten machines uploading the same file costs one copy.
- **A real file manager** — a dark/light, bilingual SPA with folders, breadcrumbs, sorting, search, pagination, version history, and a live sync log. It looks like the cloud drive you already know, except it is yours.
- **Bounded, forgiving history** — 10 versions per file; older ones are removed immediately from disk, but metadata stays 30 days. Delete a file locally and the server stops showing it, yet its history is still there when you need it.
- **Zero runtime dependencies** — no `npm install`, no Python venv, no native binaries. `node server.js` and you are running. Node 22.5+ includes everything needed (`node:http`, `node:sqlite`, `node:crypto`).

It was originally built to back up Minecraft world saves from several machines — files that change constantly, grow large, and need to be browsable. That shaped every design decision.

## How it feels

```text
Your machine                     RelayBackup server
────────────                     ──────────────────
world/                           Web UI (browser)
 └ region/r.0.0.mca   ──PUT──▶   /server-backup/
                                  └ region/r.0.0.mca   v12 / 10
                                      └ History: v3 … v12 (download any)

You delete a file   ──DEL──▶     File disappears from list
                                  History kept 30 days, blob purged if unused

You restore old content ─PUT─▶   "Restored v7 — reused original SHA"
                                  No new version row, no duplicate blob
```

Open the browser and you see a normal file manager, not a terminal. Click a folder, sort by size, search a filename, open version history, download any version. Switch to the **Sync Logs** tab to watch what each client is doing in real time.

## Quick Start

### Requirements

- Node.js **>= 22.5** (uses the built-in `node:sqlite` module)
- Nothing else. No package installation needed at runtime.

### Server

```bash
cd server
npm start
```

On first launch the server generates a random admin account and prints it to the console (only until you change the password). Open <http://localhost:3000> → **Admin → Login** with those credentials; you'll be forced to change the password before continuing. After that, re-login with the new password.

The file list, downloads, and the sync log are **public**. Write operations (upload / delete / rename / move) accept either a browser session (HttpOnly cookie) or an `X-Token` header from clients. The admin API (`/api/admin/*`) accepts **session only**.

An initial token named `init` is generated automatically and shown once in the Token page — that's the one clients use. You can create/rename/revoke more tokens there.

### Client

```bash
cd client
cp config.example.json config.json
# set: server, token, and targets (see below)
npm start
```

A single client can sync **multiple local directories to multiple remote folders** via `targets`:

```json
"targets": [
  { "name": "world", "watchDir": "/srv/minecraft/world", "remoteFolder": "/server-backup/world" },
  { "name": "configs", "watchDir": "/srv/minecraft/config", "remoteFolder": "/backup/configs" }
]
```

Each target has its own watcher, queue, and baseline; logs are prefixed with `[name]`. The old `watchDir` + `remoteFolder` single-directory config still works (treated as one target named "默认目标").

On startup the client does a baseline sync (fetching the remote index to skip unchanged files), then watches each directory with `fs.watch`. New files, modifications, and deletions are mirrored automatically. Every action appears in both the client console and the web sync log.

### Docker

```bash
docker build --target server -t relaybackup-server .
docker run -d --name relaybackup -p 3000:3000 \
  -v ./data/server:/app/server/data \
  relaybackup-server
```

Or simply `docker compose up -d`. The client image is built with `--target client`; its config is mounted, never baked in. See the [Docker section](#docker) for details.

## Comparison

| | RelayBackup | restic / Borg | Syncthing | rsync + cron | Cloud drive |
|---|---|---|---|---|---|
| Runtime dependencies | **None** (Node built-ins) | Native binary / Python | Go binary | `rsync` + shell | Service + app |
| Web file manager | **Built in**, modern SPA | No (CLI only) | Basic web UI | No | Yes |
| Browse/download old versions | **Yes**, any version, one click | Restore via CLI | Limited / file history add-on | No | Limited retention |
| Deduplication | **SHA-256 content addressing** | Yes (chunk-level) | No | No | Vendor-specific |
| Folder tree + rename | **Yes**, nested paths | Not applicable (snapshots) | Sync only | Manual | Yes |
| Delete propagation | **Synced, but history kept 30 days** | Snapshot immutable | Deletes sync instantly | Deletes need manual handling | Syncs + trash |
| Multi-client, same server | **Yes**, tagged logs | Yes (repo) | P2P peers | One-way | Yes |
| Self-hosted / data ownership | **Yes** | Yes | Yes | Yes | No |
| Setup complexity | **Two commands** | Repo init + keys + schedule | Pairing devices | Cron + scripts | Account + sync client |

RelayBackup is not trying to be an enterprise backup suite with encryption-at-rest, quotas, or per-user ACLs. If you need those, use restic or Borg. If you want **a small, honest, self-hosted backup you can actually browse**, this is it.

## Features

- **SPA file manager** — nested folders, breadcrumbs, sortable columns (incl. SHA-256), search, multi-select delete, rename, **move to any folder**, tags, pagination, skeleton loaders
- **Version history** — up to 10 active versions per file, download any version, restore a historical version by re-uploading its content (no new version, no duplicate blob)
- **Sync logs** — real-time log in both console and web UI, with source/level filters and pagination; max 1000 entries
- **Soft delete + retention** — deleted files leave the list immediately, metadata kept 30 days, physical data purged as soon as no version references it
- **Event-driven client** — `fs.watch` with debounce; no periodic checksum scans; deletions synced too; **multiple local dirs → multiple remote folders** in one process
- **Admin console** — `#/admin` with login, forced password change, multi-token management (create/rename/revoke, plaintext shown once), audit log, and manual GC
- **Dual-mode auth** — browser uses HttpOnly `SameSite=Strict` session cookie; clients use `X-Token`; writes accept either, `/api/admin/*` session only
- **Audit log** — records actor (username for cookie, token name for token), action, IP and detail for uploads, deletes, renames, moves, token changes, password changes and GC
- **Built-in ignores** — `session.lock`, `.lock`, `.lck`, `.tmp`, `.swp`, SQLite `-wal`/`-shm`/`.wal`/`.shm`, `node_modules`, `.git`, `.DS_Store`
- **Theme & language** — dark/light (system-aware), Chinese/English, both remembered per browser
- **Read access public** — reads intentionally public for easy sharing; writes gated by session or token (see Dual-mode auth above)
- **Statistics** — total data size, index size, per-folder recursive size

## Configuration

`client/config.json`:

| Field | Default | Description |
|-------|---------|-------------|
| `server` | `http://localhost:3000` | Server base URL |
| `token` | — | Client token (the `init` token shown once in Admin → Tokens) |
| `client` | `client` | Name shown in sync logs (e.g. `office-pc`) |
| `targets` | — | Array of `{name, watchDir, remoteFolder}`; one entry per local dir → remote folder pair |
| `watchDir` | — | Legacy single-directory form (used only when `targets` is absent) |
| `remoteFolder` | `''` | Legacy single-directory remote root, e.g. `/backup` |
| `debounce` | `500` | Debounce for change events (ms) |
| `uploadDelay` | `0` | Delay after each upload (ms), useful for throttling |
| `ignore` | `node_modules,.git,.DS_Store` | Ignored path segments (built-in rules also apply) |
| `logBatchSize` | `20` | Log entries per batch |
| `logFlushMs` | `1000` | Log flush interval (ms) |

## Architecture

```text
RelayBackup/
├── server/
│   ├── server.js            # HTTP routes
│   ├── src/                 # db, auth, credentials, argon2, admin, audit, upload, delete, folders, logs, rename, stats
│   ├── vendor/noble/        # vendored Argon2id (zero runtime deps)
│   └── public/              # SPA: index.html + css/ + js/ (core, api, i18n, app, views/files|logs|admin)
├── client/
│   ├── index.js             # multi-target watcher, baseline sync, upload/delete, log reporting
│   └── config.example.json  # targets[] example
├── .github/                 # CI + Dependabot
├── Dockerfile               # multi-stage: server / client
├── CONTRIBUTING.md
└── SECURITY.md
```

### Storage model

- **SQLite** (`server/data/backup.db`) holds folder paths, file metadata, versions, soft-delete timestamps, and sync logs.
- **Credentials** live in `server/data/`: `admin.json` (username + Argon2id password hash), `tokens.json` (SHA-256 hash → name/role/preview), `audit.json` (last 1000 actions), plus `token` for legacy clients. All are gitignored.
- **Blobs** live in `server/data/files/xx/xx/xxxx…`, derived from the SHA-256 (`hash[0:2]/hash[2:4]/hash[4:]`).
- A file record points to a blob by hash (`stored_name`); multiple records can share one blob.
- Deleting sets `deleted_at` and `retained_until = now + 30 days`. The blob is removed immediately when no active record references it; the metadata row is purged after 30 days.

### Version rules

- Same content as the **current** version → no new version (`duplicate`).
- Same content as a **historical** version → that version is restored as current (`restored`); no new row, no duplicate blob.
- At most **10** active versions per logical file; overflow is soft-deleted and purged from disk when unreferenced.

## API Reference

All endpoints are on port `3000` by default (`PORT` env var overrides). Public read endpoints need no auth. Write endpoints (`PUT`/`POST`/`DELETE`) accept **either** `X-Token` or a browser session cookie. `/api/admin/*` endpoints accept **session cookie only** (login is the exception).

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/` | No | Web UI (SPA) |
| `GET` | `/api/files?folder=&limit=&offset=&sort=&order=` | No | File list (sortable by `name`/`size`/`created_at`/`id`) |
| `GET` | `/api/files/list` | No | Flat index used by clients for baseline sync |
| `GET` | `/api/folders?parent=` | No | Child folders |
| `GET` | `/api/stats` | No | `{totalSize, dbSize, fileCount}` |
| `GET` | `/api/files/:id/versions` | No | All versions of a file |
| `GET` | `/files/:hash` | No | Download blob by SHA-256 (active references only) |
| `PUT` | `/api/upload?name=&folder=` | Yes | Upload; SHA-256, dedup, create/restore version |
| `POST` | `/api/folders?name=&parent=` | Yes | Create folder (multi-level `a/b/c`) |
| `DELETE` | `/api/files/:id` | Yes | Soft-delete a file and its versions |
| `DELETE` | `/api/files/by-path?name=&folder=` | Yes | Soft-delete by path (used by client) |
| `DELETE` | `/api/versions/:id` | Yes | Soft-delete one version |
| `DELETE` | `/api/folders/:id` | Yes | Soft-delete a folder and everything inside |
| `POST` | `/api/rename?type=file\|folder&id=&name=&folder=` | Yes | Rename a file or folder |
| `POST` | `/api/logs` | Yes | Batch ingest sync logs |
| `GET` | `/api/logs?limit=&offset=&after=&client=&level=` | No | Query sync logs (paginated) |

**Admin endpoints** (session cookie only):

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/admin/login` | `{username, password}` → sets HttpOnly session cookie; 429 after 5 failed attempts per IP+username (2 min lock) |
| `POST` | `/api/admin/logout` | Clear session |
| `GET` | `/api/admin/session` | `{authenticated, username, mustChangePassword}` |
| `POST` | `/api/admin/password` | `{currentPassword, newPassword}`; forces re-login |
| `GET` | `/api/admin/tokens` | List tokens (`preview` only; `initPlaintext` shown once) |
| `POST` | `/api/admin/tokens` | `{name, role}` → returns plaintext token **once** |
| `PUT` | `/api/admin/tokens/:hash` | `{name}` — rename/revoke target is the SHA-256 hash |
| `DELETE` | `/api/admin/tokens/:hash` | Revoke token |
| `GET` | `/api/admin/audit?limit=&offset=` | Paginated audit log |
| `POST` | `/api/admin/gc` | Trigger expired-history cleanup |

`DELETE` also accepts the non-standard `DEL` method for compatibility.

## Web UI

- Hash routes `#/files?path=/a/b`, `#/logs`, and `#/admin/{login,password,tokens,audit}`; back/forward works without reload.
- File page: folders and files in one table, sorting (name/size/sha/time columns), search, tags, multi-select, rename, **move via folder tree**, version modal with per-version delete. Write buttons appear only after login; reads stay public.
- Log page: paginated logs with source/level filters and live refresh.
- Admin page: login, forced password change, token management (copy plaintext once, rename, revoke), audit log, manual GC. Unauthenticated visits to `/admin/*` redirect to `#/admin/login`.
- Dark/light themes and Chinese/English, both persisted locally.

## Development

```bash
cd server
npm run dev   # node --watch, auto-restart
```

Runtime code uses only Node.js built-ins; `npm install` is not required.

**CI** (`.github/workflows/ci.yml`) checks JavaScript syntax, package metadata, and i18n key parity on every push and PR. **Dependabot** (`.github/dependabot.yml`) opens weekly PRs for the Docker base image, npm metadata, and GitHub Actions versions.

## Deployment notes

- All state is under `server/data/`: back up `backup.db`, `files/`, `admin.json`, `tokens.json` and `audit.json` together.
- On first start a random admin password is printed to the console and stored (hashed) in `admin.json`; it stops being printed after the first password change. The initial `init` client token is shown once in Admin → Tokens. Keep both private.
- Read endpoints are public by design. Put the server on a trusted network, behind a VPN/tunnel, or add a reverse proxy with auth if metadata should be private. See [SECURITY.md](SECURITY.md).
- TLS is not built in — terminate it at a reverse proxy for untrusted networks.
- Login is rate-limited: 5 failed attempts per IP+username lock that combination for 2 minutes (HTTP 429 with `Retry-After`). Password hashes use Argon2id; tokens use SHA-256 (high-entropy, fast to verify).

## Contributing

Contributions are welcome — bug reports, docs, and focused PRs. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the development setup, conventions, and PR checklist.

## Security

Designed for trusted networks with intentionally public read endpoints. Writes require a session or token; the admin console uses HttpOnly `SameSite=Strict` cookies, passwords are Argon2id-hashed, tokens SHA-256-hashed, and login failures are rate-limited per IP+username. Read [SECURITY.md](SECURITY.md) before exposing it, and report vulnerabilities privately as described there.

## License

[Apache License 2.0](LICENSE) © EndlessPixel Studio

---

<div align="center">

Made with care by [EndlessPixel Studio](https://github.com/EndlessPixel-Studio)

</div>
