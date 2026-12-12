<div align="center">

# RelayBackup

**A lightweight, self-hosted backup & sync system with content-addressed storage.**

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.5-green.svg)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-none-brightgreen.svg)](https://github.com/EndlessPixel-Studio/RelayBackup)

[Features](#features) · [Quick Start](#quick-start) · [Docker](#docker) · [Architecture](#architecture) · [API](#api-reference) · [Configuration](#configuration) · [Development](#development) · [Contributing](#contributing) · [Security](#security) · [License](#license)

</div>

---

## Why RelayBackup?

Most backup tools either store every version forever (wasting disk) or overwrite blindly (losing history). RelayBackup takes a middle path:

- **Content-addressed storage** — files are stored by SHA-256 hash in `xx/xx/xxxx` shards. Identical content is stored once, no matter how many times it is uploaded or from which machine.
- **Bounded version history** — each logical file keeps its latest 10 versions. Older versions are soft-deleted and physically purged immediately when no active version references the data.
- **Event-driven sync** — the client watches a directory with `fs.watch` and uploads only what changed. Deletions are synced too. No polling, no diff scans on every run.
- **Zero runtime dependencies** — server and client use only Node.js built-ins (`node:http`, `node:sqlite`, `node:fs`). No `npm install` needed to run.

It was built to back up Minecraft world saves across multiple machines, but works for any directory.

## Features

- **Web file manager** — single-page app with folder navigation, breadcrumbs, sortable table, search, tags, pagination, and skeleton loading states
- **Nested folders** — virtual folders stored as `/` paths; create multiple levels at once with `a/b/c`
- **Version history** — browse all versions of a file, download any version, restore a historical version by re-uploading its content
- **Sync log viewer** — real-time sync log in both the client console and the web UI, with source filtering and pagination
- **Soft delete + 30-day retention** — metadata of deleted files is kept for 30 days; physical data is removed immediately when unreferenced
- **Rename support** — rename files and folders via API or web UI; paths and version groups update atomically
- **Token auth** — write operations require `X-Token`; reads (list/download/logs) are public by design
- **Multi-client** — several clients can back up to the same server; logs are tagged with a configurable client name

## Quick Start

### Requirements

- Node.js **>= 22.5** (uses the built-in `node:sqlite` module)
- No npm packages required at runtime

### Server

```bash
cd server
npm start
```

On first launch the server prints an admin token and writes it to `server/data/token`. Save this token — it is required by the client and by write operations in the web UI.

Open <http://localhost:3000> in a browser. The file list and download endpoints are public; uploading, renaming, and deleting require the token (entered in the UI and stored in browser `localStorage`).

### Client

```bash
cd client
cp config.example.json config.json
# edit config.json: set server, token, watchDir, remoteFolder
npm start
```

The client performs a baseline sync on startup (fetching the remote index to skip unchanged files), then watches the directory for changes. Uploaded files, modifications, and deletions are mirrored to the server automatically.

### Configuration

`client/config.json`:

| Field | Default | Description |
|-------|---------|-------------|
| `server` | `http://localhost:3000` | Server base URL |
| `token` | — | Admin token printed by the server |
| `client` | `client` | Client name shown in sync logs |
| `watchDir` | — | Local directory to back up |
| `remoteFolder` | `''` | Remote root folder, e.g. `/backup` |
| `debounce` | `500` | Debounce (ms) for change events |
| `uploadDelay` | `0` | Delay (ms) after each upload; useful to rate-limit |
| `ignore` | `node_modules,.git,.DS_Store` | Ignored path segments (built-in rules also apply) |
| `logBatchSize` | `20` | Log entries per batch sent to server |
| `logFlushMs` | `1000` | Log flush interval (ms) |

Built-in ignores (cannot be overridden): `session.lock`, `.lock`, `.lck`, `.tmp`, `.swp` files, plus `node_modules`, `.git`, `.DS_Store`.

## Docker

A multi-stage `Dockerfile` builds both the server and the client. The base image is Node 24 Alpine (Node >= 22.5 is required for `node:sqlite`).

### Server

```bash
docker build --target server -t relaybackup-server .
docker run -d --name relaybackup \
  -p 3000:3000 \
  -v ./data/server:/app/server/data \
  relaybackup-server
```

Or with Docker Compose:

```bash
docker compose up -d
```

The admin token is printed to the container logs on first start:

```bash
docker logs relaybackup
```

### Client

Build the client image:

```bash
docker build --target client -t relaybackup-client .
```

The client config is **not** baked into the image. Mount your `config.json` and the directory to watch:

```bash
docker run -d --name relaybackup-client \
  -v ./client/config.json:/app/client/config.json:ro \
  -v /path/to/watch:/data/watch:ro \
  relaybackup-client
```

Inside the container, set `watchDir` in `config.json` to a mounted path (e.g. `/data/watch`). `docker-compose.yml` contains a commented-out client service as a starting point.

> **Note:** Read endpoints are public. Do not publish port 3000 to untrusted networks. See [SECURITY.md](SECURITY.md).

## Architecture

```
RelayBackup/
├── server/                  # HTTP server + web UI
│   ├── server.js            # Routes and server bootstrap
│   ├── src/
│   │   ├── db.js            # SQLite schema, queries, soft delete, retention
│   │   ├── auth.js          # Token generation and verification
│   │   ├── upload.js        # Streaming SHA-256 upload handler
│   │   ├── delete.js        # File/version deletion
│   │   ├── folders.js       # Folder CRUD
│   │   ├── logs.js          # Sync log ingest and query
│   │   ├── rename.js        # File/folder rename
│   │   ├── stats.js         # Size statistics
│   │   └── ...
│   └── public/              # SPA (HTML skeleton + modular JS + CSS)
│       ├── index.html
│       ├── css/style.css
│       └── js/
│           ├── core.js      # Utilities, modal, toast, tabs
│           ├── api.js       # Backend API wrapper
│           ├── app.js       # Hash router
│           └── views/
│               ├── files.js # File manager page
│               └── logs.js  # Sync log page
├── client/                  # Sync client
│   ├── index.js             # Watcher, baseline sync, upload/delete, log reporting
│   └── config.example.json
└── LICENSE                  # Apache 2.0
```

### Storage model

- **SQLite** (`server/data/backup.db`) stores folder paths, file metadata, versions, soft-delete timestamps, and sync logs.
- **Physical files** live in `server/data/files/xx/xx/xxxx…`, where the path is derived from the SHA-256 hash (`hash[0:2]/hash[2:4]/hash[4:]`).
- A file record points to physical data by its hash (`stored_name`). Multiple records can share one physical file.
- Deleting a record sets `deleted_at` and `retained_until = now + 30 days`. Physical data is removed immediately if no active record references it; the metadata row is purged after 30 days.

### Version rules

- Uploading content equal to the **current** version → no new version (`duplicate`).
- Uploading content equal to a **historical** version → that version is restored as current (`restored`); no new version row is created.
- Each logical file keeps at most **10** active versions. Overflow is soft-deleted and purged physically when unreferenced.

## API Reference

All endpoints are served by the Node HTTP server on port `3000` by default (`PORT` env var overrides). Write endpoints require header `X-Token: <admin token>`.

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/` | No | Web UI (SPA) |
| `GET` | `/api/files?folder=&limit=&offset=&sort=&order=` | No | File list (paginated, sortable by `name`/`size`/`created_at`/`id`) |
| `GET` | `/api/files/list` | No | Flat index `{folder,name,hash,size}` used by clients for baseline sync |
| `GET` | `/api/folders?parent=` | No | Child folders of `parent` (default: root) |
| `GET` | `/api/stats` | No | `{totalSize, dbSize, fileCount}` |
| `GET` | `/api/files/:id/versions` | No | All versions of a file |
| `GET` | `/files/:hash` | No | Download physical file by SHA-256 (active references only) |
| `PUT` | `/api/upload?name=&folder=` | Yes | Upload a file; computes SHA-256, dedups, creates/restores version |
| `POST` | `/api/folders?name=&parent=` | Yes | Create folder (supports multi-level `a/b/c`) |
| `DELETE` | `/api/files/:id` | Yes | Soft-delete a file and all its versions |
| `DELETE` | `/api/files/by-path?name=&folder=` | Yes | Soft-delete by path (used by sync client) |
| `DELETE` | `/api/versions/:id` | Yes | Soft-delete a single version |
| `DELETE` | `/api/folders/:id` | Yes | Soft-delete a folder and everything under it |
| `POST` | `/api/rename?type=file\|folder&id=&name=&folder=` | Yes | Rename a file or folder |
| `POST` | `/api/logs` | Yes | Batch ingest sync logs (client) |
| `GET` | `/api/logs?limit=&offset=&after=&client=&level=` | No | Query sync logs (paginated) |

`DELETE` requests also accept the non-standard `DEL` method for compatibility.

## Web UI

- Hash routes: `#/files?path=/a/b` and `#/logs`; browser back/forward works without page reload.
- File page: folders and files in one table, click a folder row to enter, breadcrumbs to go back, column sorting, search, multi-select deletion, rename, version history modal.
- Log page: paginated sync log with source/level filters and a live refresh toggle.
- Both pages show skeleton loaders while data is loading.
- **Themes:** light / dark toggle in the top bar; defaults to system preference and is remembered in `localStorage`.
- **Languages:** Chinese (中文) and English, switchable from the top bar; selection is persisted and respects the browser language on first visit.

## Development

```bash
cd server
npm run dev   # node --watch, auto-restart on source changes
```

The server uses only Node.js built-ins. `npm install` is not required; `package.json` exists mainly for scripts and metadata.

### Automated checks & dependency updates

- **CI** (`.github/workflows/ci.yml`) runs on pushes and pull requests to `main`: Node/server/client/web-UI syntax checks, package metadata validation, and an i18n key parity check between Chinese and English.
- **Dependabot** (`.github/dependabot.yml`) checks weekly for updates to the Docker base image (`node:24-alpine`), npm metadata in `server/` and `client/`, and GitHub Actions versions used by CI. It opens small, labelled PRs (`dependencies`) so upgrades are easy to review.

Runtime dependencies are intentionally zero — Dependabot mainly keeps the container base image and CI actions current.

## Deployment notes

- The server stores all state under `server/data/`. Back up `backup.db` and the `files/` directory together.
- Token is printed once on first start and stored in `server/data/token`. Keep it secret if you expose write endpoints.
- Read endpoints are intentionally public (file list, downloads, logs). Put the server behind a reverse proxy or firewall if metadata should be private.
- `push.sh` in the repo is a deployment helper used by the original author to ship server code to a Windows host via a WebShell API; it is not required for normal use.

## Contributing

Issues and pull requests are welcome. Please keep the zero-dependency design for runtime code and include tests or clear reproduction steps for bug fixes.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) for the development setup, branch/commit conventions, and PR checklist.

## Security

RelayBackup is designed for trusted networks and has intentionally public read endpoints. Read [SECURITY.md](SECURITY.md) before exposing it, and report vulnerabilities privately as described there.

## License

[Apache License 2.0](LICENSE) © EndlessPixel Studio

---

<div align="center">

Made with care by [EndlessPixel Studio](https://github.com/EndlessPixel-Studio)

</div>
