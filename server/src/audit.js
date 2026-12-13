'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DATA_DIR } = require('./db');
const { writeIdentity, clientIp } = require('./auth');

const AUDIT_PATH = path.join(DATA_DIR, 'audit.json');
const MAX_ENTRIES = 1000;

function readEntries() {
  try {
    if (!fs.existsSync(AUDIT_PATH)) return [];
    const data = JSON.parse(fs.readFileSync(AUDIT_PATH, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function actorOf(req) {
  const identity = writeIdentity(req);
  if (!identity) return 'anonymous';
  return identity.type === 'user' ? identity.name : 'token:' + identity.name;
}

function record(req, action, detail, actorOverride) {
  const entry = {
    at: new Date().toISOString(),
    actor: actorOverride || actorOf(req),
    action,
    ip: clientIp(req),
    detail: detail || '',
  };
  const entries = readEntries();
  entries.push(entry);
  const trimmed = entries.length > MAX_ENTRIES ? entries.slice(-MAX_ENTRIES) : entries;
  const tmp = AUDIT_PATH + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(trimmed, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, AUDIT_PATH);
  return entry;
}

function list(limit = 100, offset = 0) {
  const entries = readEntries().slice().reverse();
  return {
    entries: entries.slice(offset, offset + limit),
    total: entries.length,
  };
}

module.exports = { record, list };
