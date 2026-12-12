# syntax=docker/dockerfile:1

# RelayBackup uses Node.js built-in sqlite (node:sqlite), which requires
# Node >= 22.5. We use Node 24 LTS for both server and client.

FROM node:24-alpine AS base
WORKDIR /app
ENV NODE_ENV=production

# ---------------------------------------------------------------------------
# Server
# ---------------------------------------------------------------------------
FROM base AS server
COPY server/package.json ./server/
WORKDIR /app/server
COPY server/ ./
VOLUME ["/app/server/data"]
EXPOSE 3000
CMD ["npm", "start"]

# ---------------------------------------------------------------------------
# Client
# ---------------------------------------------------------------------------
FROM base AS client
COPY client/package.json ./client/
WORKDIR /app/client
COPY client/ ./
# Config is intentionally NOT copied (it is gitignored and contains secrets).
# Mount it at /app/client/config.json, or pass a config path as the first argument.
ENTRYPOINT ["node", "index.js"]
