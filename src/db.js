const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILES_DIR = path.join(DATA_DIR, 'files');
const DB_PATH = path.join(DATA_DIR, 'backup.db');

fs.mkdirSync(FILES_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    size INTEGER NOT NULL,
    hash TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    mime TEXT NOT NULL DEFAULT 'application/octet-stream',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_files_hash ON files(hash);
`);

const insertStmt = db.prepare(`
  INSERT INTO files (name, size, hash, stored_name, mime, created_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);

function filePathFromHash(hash) {
  return path.join(FILES_DIR, hash.slice(0, 2), hash.slice(2, 4), hash.slice(4));
}

function addFile({ name, size, hash, storedName, mime }) {
  const createdAt = new Date().toISOString();
  const info = insertStmt.run(name, size, hash, storedName, mime, createdAt);
  return getFile(Number(info.lastInsertRowid));
}

function listFiles() {
  return db.prepare('SELECT * FROM files ORDER BY id DESC').all();
}

function getFile(id) {
  return db.prepare('SELECT * FROM files WHERE id = ?').get(id) || null;
}

function removeFile(id) {
  const file = getFile(id);
  if (!file) return null;
  db.prepare('DELETE FROM files WHERE id = ?').run(id);
  return file;
}

module.exports = {
  db,
  DATA_DIR,
  FILES_DIR,
  DB_PATH,
  addFile,
  listFiles,
  getFile,
  removeFile,
  filePathFromHash,
};
