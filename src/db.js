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
    folder_id INTEGER,
    version INTEGER NOT NULL DEFAULT 1
  );
  CREATE INDEX IF NOT EXISTS idx_files_hash ON files(hash);
  CREATE TABLE IF NOT EXISTS folders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    parent_id INTEGER
  );
`);

const folderColumns = db.prepare('PRAGMA table_info(folders)').all().map((c) => c.name);
if (!folderColumns.includes('parent_id')) {
  db.exec(`
    CREATE TABLE folders_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      parent_id INTEGER
    );
    INSERT INTO folders_new (id, name, created_at, parent_id)
      SELECT id, name, created_at, NULL FROM folders;
    DROP TABLE folders;
    ALTER TABLE folders_new RENAME TO folders;
    CREATE INDEX IF NOT EXISTS idx_folders_parent ON folders(parent_id);
  `);
}
db.exec('CREATE INDEX IF NOT EXISTS idx_folders_parent ON folders(parent_id)');

const fileColumns = db.prepare('PRAGMA table_info(files)').all().map((c) => c.name);
if (!fileColumns.includes('folder_id')) {
  db.exec('ALTER TABLE files ADD COLUMN folder_id INTEGER');
}
if (!fileColumns.includes('version')) {
  db.exec('ALTER TABLE files ADD COLUMN version INTEGER NOT NULL DEFAULT 1');
  const existing = db.prepare('SELECT id, name, folder_id FROM files ORDER BY name, folder_id, id').all();
  const counters = new Map();
  const update = db.prepare('UPDATE files SET version = ? WHERE id = ?');
  for (const row of existing) {
    const key = row.name + '\u0000' + row.folder_id;
    const n = (counters.get(key) || 0) + 1;
    counters.set(key, n);
    update.run(n, row.id);
  }
}

const insertStmt = db.prepare(`
  INSERT INTO files (name, size, hash, stored_name, mime, created_at, folder_id, version)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

function filePathFromHash(hash) {
  return path.join(FILES_DIR, hash.slice(0, 2), hash.slice(2, 4), hash.slice(4));
}

function sameNameFiles(name, folderId) {
  return db.prepare('SELECT * FROM files WHERE name = ? AND folder_id IS ? ORDER BY version DESC').all(name, folderId);
}

function findDuplicate(name, folderId, hash) {
  const latest = sameNameFiles(name, folderId)[0];
  return latest && latest.hash === hash ? latest : null;
}

function addFile({ name, size, hash, storedName, mime, folderId = null }) {
  const createdAt = new Date().toISOString();
  const latest = sameNameFiles(name, folderId)[0];
  const version = latest ? latest.version + 1 : 1;
  const info = insertStmt.run(name, size, hash, storedName, mime, createdAt, folderId, version);
  return getFile(Number(info.lastInsertRowid));
}

function pruneVersions(name, folderId, keep) {
  const removed = sameNameFiles(name, folderId).slice(keep);
  for (const file of removed) {
    db.prepare('DELETE FROM files WHERE id = ?').run(file.id);
  }
  return removed;
}

function removeFileGroup(name, folderId) {
  const removed = sameNameFiles(name, folderId);
  for (const file of removed) {
    db.prepare('DELETE FROM files WHERE id = ?').run(file.id);
  }
  return removed;
}

function listFiles(folderId) {
  const filter = folderId === undefined ? '' : (folderId === null ? 'WHERE f.folder_id IS NULL' : 'WHERE f.folder_id = ?');
  const args = folderId === undefined || folderId === null ? [] : [folderId];
  return db.prepare(`
    SELECT f.*, (SELECT COUNT(*) FROM files v WHERE v.name = f.name AND v.folder_id IS f.folder_id) AS versions
    FROM files f
    JOIN (SELECT MAX(id) AS id FROM files GROUP BY name, folder_id) latest ON latest.id = f.id
    ${filter}
    ORDER BY f.id DESC
  `).all(...args);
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

function addFolder(name, parentId = null) {
  const createdAt = new Date().toISOString();
  const info = db.prepare('INSERT INTO folders (name, created_at, parent_id) VALUES (?, ?, ?)').run(name, createdAt, parentId);
  return getFolder(Number(info.lastInsertRowid));
}

function listFolders(parentId) {
  if (parentId === undefined) {
    return db.prepare('SELECT * FROM folders ORDER BY id DESC').all();
  }
  if (parentId === null) {
    return db.prepare('SELECT * FROM folders WHERE parent_id IS NULL ORDER BY id DESC').all();
  }
  return db.prepare('SELECT * FROM folders WHERE parent_id = ? ORDER BY id DESC').all(parentId);
}

function getFolder(id) {
  return db.prepare('SELECT * FROM folders WHERE id = ?').get(id) || null;
}

function getFolderByName(name, parentId = null) {
  return db.prepare('SELECT * FROM folders WHERE name = ? AND parent_id IS ? LIMIT 1').get(name, parentId) || null;
}

function descendantFolderIds(id) {
  const ids = [];
  const queue = [id];
  while (queue.length > 0) {
    const current = queue.shift();
    ids.push(current);
    const children = db.prepare('SELECT id FROM folders WHERE parent_id = ?').all(current);
    for (const child of children) queue.push(child.id);
  }
  return ids;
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
  sameNameFiles,
  findDuplicate,
  pruneVersions,
  removeFileGroup,
  filePathFromHash,
  addFolder,
  listFolders,
  getFolder,
  getFolderByName,
  descendantFolderIds,
  removeFolder,
  purgePhysicalFile,
};
