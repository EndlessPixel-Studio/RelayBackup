# Contributing to RelayBackup

Thanks for your interest in improving RelayBackup. This project is intentionally small and dependency-free, so contributions are easiest when they follow a few simple conventions.

## Code of Conduct

Be respectful, constructive, and patient. Assume good intent. Harassment, personal attacks, and spam are not welcome.

## Ways to Contribute

- **Report a bug** — open an issue with reproduction steps, expected vs. actual behavior, Node.js version, and OS.
- **Suggest a feature** — open an issue describing the problem you are trying to solve before writing code.
- **Improve docs** — README, API docs, examples, and translations are all valuable.
- **Submit code** — bug fixes, tests, and well-scoped features are welcome via pull request.

For security vulnerabilities, **do not** open a public issue. See [SECURITY.md](SECURITY.md).

## Development Setup

Requirements:

- Node.js **>= 22.5** (the project uses the built-in `node:sqlite` module)
- No package installation is needed — runtime code depends only on Node.js built-ins

```bash
git clone https://github.com/EndlessPixel-Studio/RelayBackup.git
cd RelayBackup

# Run the server with auto-restart on changes
cd server
npm run dev
```

Open <http://localhost:3000>. The admin token is printed on first start and stored in `server/data/`.

Client development:

```bash
cd client
cp config.example.json config.json
# point `server` at your local server and paste the token
npm start
```

## Project Structure

```
server/
  server.js          # HTTP routes
  src/               # DB, auth, upload, delete, folders, logs, rename, stats
  public/            # SPA: index.html + css/ + modular js/
client/
  index.js           # watcher, baseline sync, upload/delete, log reporting
```

The server stores everything under `server/data/`:

- `backup.db` — SQLite metadata, versions, sync logs
- `files/xx/xx/xxxx…` — physical blobs addressed by SHA-256

## Conventions

### Runtime dependencies

Keep runtime code free of third-party packages. Use Node.js built-ins (`node:http`, `node:sqlite`, `node:fs`, `node:crypto`, `node:stream`). This is a core design goal, not an accident.

### Database changes

- Schema lives in `server/src/db.js`.
- All schema changes must be backward-compatible: use `CREATE TABLE IF NOT EXISTS`, `PRAGMA table_info`, and `ALTER TABLE ... ADD COLUMN` for migrations.
- Never write raw SQL with untrusted values interpolated. Use prepared statements and parameterized queries.
- When adding sortable fields, extend the `SORT_COLUMNS` whitelist — never interpolate a sort key directly.

### Deletion and retention

All deletions are **soft deletes** (`deleted_at` + `retained_until`, 30-day retention). Physical blobs are removed only when no active record references the hash. New deletion paths must follow this model.

### Frontend

- `server/public/index.html` is only a skeleton. Put styles in `css/style.css` and logic in `js/` modules.
- The app is a hash-routed SPA (`#/files`, `#/logs`). New pages should be added as views under `js/views/` and registered in `js/app.js`.
- All write operations require the `X-Token` header; wrap new API calls in `js/api.js`.
- Keep the dark theme and skeleton loading states consistent across views.

### Git workflow

This project uses a branch-per-feature workflow:

1. Create a new branch for each feature or fix: `feature/<short-name>`, `fix/<short-name>`, or `docs/<short-name>`.
2. Make one logical change per commit with a clear message (e.g. `feat: add folder rename`, `fix: purge unreferenced blobs`).
3. Rebase or merge `main` into your branch if needed; keep commits focused.
4. Open a pull request against `main` and describe what changed and how you tested it.
5. Use `EndlessPixel <system-mini@outlook.com>` as the commit author when committing locally if your Git identity differs.

Avoid committing `server/data/`, `client/config.json`, or any token. They are covered by `.gitignore` — please do not force-add them.

## Pull Request Checklist

Before opening a PR, please confirm:

- [ ] The change works with Node.js 22.5+ and adds no runtime dependencies
- [ ] Schema changes (if any) are backward-compatible
- [ ] New endpoints have correct auth (`X-Token` for writes)
- [ ] No secrets, tokens, or runtime data are included
- [ ] Manual verification steps are described in the PR
- [ ] Related issue is linked, if applicable

## Automated checks & dependency updates

CI (`.github/workflows/ci.yml`) runs on pushes and PRs to `main` and checks JavaScript syntax, package metadata, and i18n key parity. Dependabot (`.github/dependabot.yml`) opens weekly PRs for the Docker base image, npm metadata, and GitHub Actions versions. Please keep these green and review dependency PRs promptly.

## Testing

There is no automated test suite yet. For changes, please include manual verification steps, for example:

```bash
cd server && rm -rf data && npm start
# in another terminal, exercise the endpoint with curl
```

For UI changes, describe which views/states you checked (file list, log page, modals, pagination, sorting).

## License

By contributing, you agree that your contributions are licensed under the [Apache License 2.0](LICENSE).
