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
    created_at TEXT NOT NULL,
    folder_id INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_files_hash ON files(hash);
  CREATE TABLE IF NOT EXISTS folders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  );
`);

const fileColumns = db.prepare('PRAGMA table_info(files)').all().map((c) => c.name);
if (!fileColumns.includes('folder_id')) {
  db.exec('ALTER TABLE files ADD COLUMN folder_id INTEGER');
}

const insertStmt = db.prepare(`
  INSERT INTO files (name, size, hash, stored_name, mime, created_at, folder_id)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

function filePathFromHash(hash) {
  return path.join(FILES_DIR, hash.slice(0, 2), hash.slice(2, 4), hash.slice(4));
}

function addFile({ name, size, hash, storedName, mime, folderId = null }) {
  const createdAt = new Date().toISOString();
  const info = insertStmt.run(name, size, hash, storedName, mime, createdAt, folderId);
  return getFile(Number(info.lastInsertRowid));
}

function listFiles(folderId) {
  if (folderId === undefined) {
    return db.prepare('SELECT * FROM files ORDER BY id DESC').all();
  }
  if (folderId === null) {
    return db.prepare('SELECT * FROM files WHERE folder_id IS NULL ORDER BY id DESC').all();
  }
  return db.prepare('SELECT * FROM files WHERE folder_id = ? ORDER BY id DESC').all(folderId);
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

function addFolder(name) {
  const createdAt = new Date().toISOString();
  const info = db.prepare('INSERT INTO folders (name, created_at) VALUES (?, ?)').run(name, createdAt);
  return getFolder(Number(info.lastInsertRowid));
}

function listFolders() {
  return db.prepare('SELECT * FROM folders ORDER BY id DESC').all();
}

function getFolder(id) {
  return db.prepare('SELECT * FROM folders WHERE id = ?').get(id) || null;
}

function removeFolder(id) {
  const folder = getFolder(id);
  if (!folder) return null;
  db.prepare('DELETE FROM folders WHERE id = ?').run(id);
  return folder;
}

function purgePhysicalFile(storedName) {
  const stillUsed = db.prepare('SELECT COUNT(*) AS n FROM files WHERE stored_name = ?').get(storedName).n;
  if (stillUsed > 0) return;
  const target = filePathFromHash(storedName);
  if (fs.existsSync(target)) fs.unlinkSync(target);
  const deepDir = path.dirname(target);
  const shallowDir = path.dirname(deepDir);
  for (const dir of [deepDir, shallowDir]) {
    try {
      if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
    } catch {}
  }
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
  addFolder,
  listFolders,
  getFolder,
  removeFolder,
  purgePhysicalFile,
};
