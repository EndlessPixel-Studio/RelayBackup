const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILES_DIR = path.join(DATA_DIR, 'files');
const DB_PATH = path.join(DATA_DIR, 'backup.db');

const ROOT = '';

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
    version INTEGER NOT NULL DEFAULT 1,
    folder_path TEXT NOT NULL DEFAULT '',
    deleted_at TEXT,
    retained_until TEXT
  );
  CREATE TABLE IF NOT EXISTS folders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    path TEXT NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS sync_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'info',
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

const folderColumns = db.prepare('PRAGMA table_info(folders)').all().map((c) => c.name);
if (!folderColumns.includes('path')) {
  const oldFolders = db.prepare('SELECT * FROM folders').all();
  const byId = new Map(oldFolders.map((row) => [row.id, row]));
  const pathById = new Map();
  const computePath = (id, seen = new Set()) => {
    if (pathById.has(id)) return pathById.get(id);
    if (seen.has(id)) return '/' + (byId.get(id)?.name || '');
    seen.add(id);
    const row = byId.get(id);
    if (!row) return ROOT;
    const parentId = row.parent_id ?? null;
    const parentPath = parentId ? computePath(parentId, seen) : ROOT;
    const result = parentPath + '/' + row.name;
    pathById.set(id, result);
    return result;
  };
  for (const row of oldFolders) computePath(row.id);

  db.exec(`
    CREATE TABLE folders_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      path TEXT NOT NULL UNIQUE
    );
  `);
  const insert = db.prepare('INSERT INTO folders_new (id, name, created_at, path) VALUES (?, ?, ?, ?)');
  for (const row of oldFolders) insert.run(row.id, row.name, row.created_at, pathById.get(row.id));
  db.exec('DROP TABLE folders; ALTER TABLE folders_new RENAME TO folders;');
}

const fileColumns = db.prepare('PRAGMA table_info(files)').all().map((c) => c.name);
if (!fileColumns.includes('version')) {
  db.exec('ALTER TABLE files ADD COLUMN version INTEGER NOT NULL DEFAULT 1');
  const groupColumn = fileColumns.includes('folder_id') ? 'folder_id' : 'folder_path';
  const existing = db.prepare(`SELECT id, name, ${groupColumn} AS grp FROM files ORDER BY name, grp, id`).all();
  const counters = new Map();
  const update = db.prepare('UPDATE files SET version = ? WHERE id = ?');
  for (const row of existing) {
    const key = row.name + '\u0000' + row.grp;
    const n = (counters.get(key) || 0) + 1;
    counters.set(key, n);
    update.run(n, row.id);
  }
}
if (!fileColumns.includes('folder_path')) {
  db.exec("ALTER TABLE files ADD COLUMN folder_path TEXT NOT NULL DEFAULT ''");
  if (fileColumns.includes('folder_id')) {
    const idToPath = new Map(db.prepare('SELECT id, path FROM folders').all().map((row) => [row.id, row.path]));
    const rows = db.prepare('SELECT id, folder_id FROM files WHERE folder_id IS NOT NULL').all();
    const update = db.prepare('UPDATE files SET folder_path = ? WHERE id = ?');
    for (const row of rows) update.run(idToPath.get(row.folder_id) || ROOT, row.id);
  }
}
if (!fileColumns.includes('deleted_at')) db.exec('ALTER TABLE files ADD COLUMN deleted_at TEXT');
if (!fileColumns.includes('retained_until')) db.exec('ALTER TABLE files ADD COLUMN retained_until TEXT');

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_files_hash ON files(hash);
  CREATE INDEX IF NOT EXISTS idx_files_folder_path ON files(folder_path);
  CREATE INDEX IF NOT EXISTS idx_files_deleted_at ON files(deleted_at);
  CREATE INDEX IF NOT EXISTS idx_files_name_folder_deleted ON files(name, folder_path, deleted_at);
  CREATE INDEX IF NOT EXISTS idx_files_retained_until ON files(retained_until);
  CREATE INDEX IF NOT EXISTS idx_folders_path ON folders(path);
  CREATE INDEX IF NOT EXISTS idx_sync_logs_id ON sync_logs(id);
`);

const insertStmt = db.prepare(`
  INSERT INTO files (name, size, hash, stored_name, mime, created_at, version, folder_path)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

function filePathFromHash(hash) {
  return path.join(FILES_DIR, hash.slice(0, 2), hash.slice(2, 4), hash.slice(4));
}

const RETAIN_DAYS = 30;
const ACTIVE = 'deleted_at IS NULL';
const activeLatestJoin = 'JOIN (SELECT MAX(id) AS id FROM files WHERE deleted_at IS NULL GROUP BY name, folder_path) latest ON latest.id = f.id';
// single aggregate: latest id + active version count in one GROUP BY (used by listFiles)
const activeAggJoin = 'JOIN (SELECT MAX(id) AS id, COUNT(*) AS versions FROM files WHERE deleted_at IS NULL GROUP BY name, folder_path) agg ON agg.id = f.id';

function retainedUntil() {
  return new Date(Date.now() + RETAIN_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

function sameNameFiles(name, folderPath = ROOT, activeOnly = false) {
  const where = activeOnly ? 'AND deleted_at IS NULL' : '';
  return db.prepare(`SELECT * FROM files WHERE name = ? AND folder_path = ? ${where} ORDER BY version DESC`).all(name, folderPath);
}

function findDuplicate(name, folderPath, hash) {
  const latest = sameNameFiles(name, folderPath, true)[0];
  return latest && latest.hash === hash ? latest : null;
}

function findVersionByHash(name, folderPath, hash) {
  return db.prepare(`
    SELECT * FROM files
    WHERE name = ? AND folder_path = ? AND hash = ?
    ORDER BY (deleted_at IS NULL) DESC, version DESC, id DESC
    LIMIT 1
  `).get(name, folderPath, hash) || null;
}

function restoreVersion(file) {
  const now = new Date().toISOString();
  const active = sameNameFiles(file.name, file.folder_path, true).filter((f) => f.id !== file.id);
  db.prepare('UPDATE files SET deleted_at = NULL, retained_until = NULL, created_at = ? WHERE id = ?')
    .run(now, file.id);
  for (const current of active) softDelete(current);
  return getFile(file.id);
}

function addFile({ name, size, hash, storedName, mime, folderPath = ROOT }) {
  const createdAt = new Date().toISOString();
  const latest = sameNameFiles(name, folderPath)[0];
  const version = latest ? latest.version + 1 : 1;
  const info = insertStmt.run(name, size, hash, storedName, mime, createdAt, version, folderPath);
  return getFile(Number(info.lastInsertRowid));
}

function softDelete(file) {
  if (!file || file.deleted_at) return false;
  db.prepare('UPDATE files SET deleted_at = ?, retained_until = ? WHERE id = ?')
    .run(new Date().toISOString(), retainedUntil(), file.id);
  purgePhysicalFile(file.stored_name);
  return true;
}

function pruneVersions(name, folderPath, keep) {
  const removed = sameNameFiles(name, folderPath, true).slice(keep);
  for (const file of removed) softDelete(file);
  return removed;
}

function removeFileGroup(name, folderPath) {
  const removed = sameNameFiles(name, folderPath, true);
  for (const file of removed) softDelete(file);
  return removed;
}

function countFiles(folderPath) {
  const filter = folderPath === undefined ? '' : 'WHERE f.folder_path = ?';
  const args = folderPath === undefined ? [] : [folderPath];
  return db.prepare(`
    SELECT COUNT(*) AS n FROM files f
    ${activeLatestJoin}
    ${filter}
  `).get(...args).n;
}

const SORT_COLUMNS = {
  name: 'f.name COLLATE NOCASE',
  size: 'f.size',
  created_at: 'f.created_at',
  id: 'f.id',
};

function listFiles(folderPath, limit, offset = 0, sort = 'id', order = 'desc') {
  const column = SORT_COLUMNS[sort] || SORT_COLUMNS.id;
  const outerColumn = column.replace(/^f\./, 'p.');
  const direction = String(order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  // Latest active row per (name, folder) via primary-key IN lookup, paginate first,
  // THEN compute versions only for the page. Avoids the SCAN-agg nested loop.
  const aggWhere = folderPath === undefined ? 'deleted_at IS NULL' : 'folder_path = ? AND deleted_at IS NULL';
  const aggArgs = folderPath === undefined ? [] : [folderPath];
  const pageFilter = folderPath === undefined ? '' : 'AND f.folder_path = ?';
  const args = aggArgs.concat(folderPath === undefined ? [] : [folderPath]);
  let sql = `
    WITH page AS (
      SELECT f.* FROM files f
      WHERE f.id IN (SELECT MAX(id) FROM files WHERE ${aggWhere} GROUP BY name, folder_path)
      ${pageFilter}
      ORDER BY ${column} ${direction}, f.id DESC
  `;
  if (limit !== undefined && limit > 0) {
    sql += ' LIMIT ? OFFSET ?';
    args.push(limit, offset);
  }
  sql += `
    )
    SELECT p.*, (SELECT COUNT(*) FROM files v WHERE v.name = p.name AND v.folder_path = p.folder_path AND v.deleted_at IS NULL) AS versions
    FROM page p
    ORDER BY ${outerColumn} ${direction}, p.id DESC
  `;
  return db.prepare(sql).all(...args);
}

function sizeStats() {
  const rows = db.prepare(`
    SELECT f.folder_path, f.size
    FROM files f
    ${activeLatestJoin}
  `).all();
  const folderSizes = new Map();
  let totalSize = 0;
  for (const row of rows) {
    const size = row.size || 0;
    totalSize += size;
    let p = row.folder_path || ROOT;
    while (true) {
      folderSizes.set(p, (folderSizes.get(p) || 0) + size);
      if (p === ROOT) break;
      const index = p.lastIndexOf('/');
      p = index <= 0 ? ROOT : p.slice(0, index);
    }
  }
  let dbSize = 0;
  for (const suffix of ['', '-wal', '-shm']) {
    const target = DB_PATH + suffix;
    if (fs.existsSync(target)) dbSize += fs.statSync(target).size;
  }
  return { totalSize, dbSize, folderSizes };
}

function listFileIndex() {
  return db.prepare(`
    SELECT f.folder_path AS folder, f.name, f.hash, f.size
    FROM files f
    ${activeLatestJoin}
    ORDER BY f.id DESC
  `).all();
}

function getFile(id) {
  return db.prepare('SELECT * FROM files WHERE id = ?').get(id) || null;
}

function hashHasActiveFile(hash) {
  return db.prepare('SELECT 1 FROM files WHERE hash = ? AND deleted_at IS NULL LIMIT 1').get(hash) !== undefined;
}

function getFileNameByHash(hash) {
  return db.prepare('SELECT name FROM files WHERE hash = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1').get(hash)?.name || null;
}

function removeFile(id) {
  const file = getFile(id);
  if (!file) return null;
  softDelete(file);
  return file;
}

function parentOf(folderPath) {
  const index = folderPath.lastIndexOf('/');
  return index < 0 ? ROOT : folderPath.slice(0, index);
}

function normalizePath(raw) {
  if (raw === null || raw === undefined || raw === '' || raw === '/' || raw === 'root') return ROOT;
  const cleaned = path.posix.normalize('/' + String(raw).replace(/^\/+/, '')).replace(/\/$/, '');
  return cleaned === '/' ? ROOT : cleaned;
}

function removeVersion(versionId) {
  const row = getFile(versionId);
  if (!row) return { error: '版本不存在' };
  const group = sameNameFiles(row.name, row.folder_path, true);
  if (group.length <= 1) return { error: '至少保留一个版本，请直接删除整个文件' };
  softDelete(row);
  const remainingRows = group.filter((f) => f.id !== versionId);
  return { removed: row, remaining: remainingRows.length, fileId: remainingRows[0].id };
}

function listVersions(id, includeDeleted = true) {
  const file = getFile(id);
  if (!file) return null;
  return sameNameFiles(file.name, file.folder_path, !includeDeleted).map((row) => ({
    id: row.id,
    version: row.version,
    hash: row.hash,
    size: row.size,
    created_at: row.created_at,
    deleted_at: row.deleted_at,
    retained_until: row.retained_until,
  }));
}

function addFolder(name, parentPath = ROOT) {
  const folderPath = parentPath === ROOT ? '/' + name : parentPath + '/' + name;
  if (getFolderByPath(folderPath)) throw new Error('同级文件夹已存在');
  const createdAt = new Date().toISOString();
  const info = db.prepare('INSERT INTO folders (name, created_at, path) VALUES (?, ?, ?)').run(name, createdAt, folderPath);
  return getFolder(Number(info.lastInsertRowid));
}

function ensureFolderPath(input, basePath = ROOT) {
  const raw = String(input || '').trim().replace(/\\/g, '/');
  if (!raw) throw new Error('文件夹路径无效');

  const target = raw.startsWith('/')
    ? normalizePath(raw)
    : normalizePath((basePath === ROOT ? '' : basePath) + '/' + raw);
  if (target === ROOT) throw new Error('文件夹路径无效');

  const created = [];
  const existing = [];
  let current = ROOT;
  for (const name of target.split('/').filter(Boolean)) {
    current = current === ROOT ? '/' + name : current + '/' + name;
    const folder = getFolderByPath(current);
    if (folder) {
      existing.push(folder);
    } else {
      created.push(addFolder(name, current.slice(0, current.lastIndexOf('/'))));
    }
  }
  return { folder: getFolderByPath(target), created, existing };
}

function listFolders(parentPath) {
  if (parentPath === undefined) return db.prepare('SELECT * FROM folders ORDER BY id DESC').all();
  return db.prepare('SELECT * FROM folders WHERE path LIKE ? ORDER BY id DESC').all(parentPath === ROOT ? '/%' : parentPath + '/%')
    .filter((folder) => parentOf(folder.path) === parentPath);
}

function getFolder(id) {
  return db.prepare('SELECT * FROM folders WHERE id = ?').get(id) || null;
}

function getFolderByPath(folderPath) {
  return db.prepare('SELECT * FROM folders WHERE path = ? LIMIT 1').get(folderPath) || null;
}

function foldersUnder(folderPath) {
  if (folderPath === ROOT) return db.prepare('SELECT * FROM folders').all();
  return db.prepare('SELECT * FROM folders WHERE path = ? OR substr(path, 1, ?) = ?')
    .all(folderPath, folderPath.length + 1, folderPath + '/');
}

function filesUnder(folderPath) {
  if (folderPath === ROOT) return db.prepare('SELECT * FROM files').all();
  return db.prepare('SELECT * FROM files WHERE folder_path = ? OR substr(folder_path, 1, ?) = ?')
    .all(folderPath, folderPath.length + 1, folderPath + '/');
}

function removeFolders(folders) {
  for (const folder of folders) db.prepare('DELETE FROM folders WHERE id = ?').run(folder.id);
}

function addSyncLogs(client, entries) {
  const insert = db.prepare('INSERT INTO sync_logs (client, level, message, created_at) VALUES (?, ?, ?, ?)');
  const values = entries
    .filter((e) => e && e.message)
    .map((e) => [
      String(client || 'unknown').slice(0, 100),
      ['info', 'warn', 'error'].includes(e.level) ? e.level : 'info',
      String(e.message).slice(0, 2000),
      (e.time && !Number.isNaN(Date.parse(e.time)) ? new Date(e.time) : new Date()).toISOString(),
    ]);
  db.exec('BEGIN');
  try {
    for (const v of values) insert.run(...v);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return values.length;
}

function listSyncLogs({ limit = 100, after = 0, offset = 0, client, level } = {}) {
  const clauses = [];
  const args = [];
  if (after > 0) { clauses.push('id > ?'); args.push(after); }
  if (client) { clauses.push('client = ?'); args.push(client); }
  if (level) { clauses.push('level = ?'); args.push(level); }
  const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
  const size = Math.min(Math.floor(limit) || 100, 200);
  const skip = Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
  const rows = db.prepare(`SELECT * FROM sync_logs ${where} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...args, size, skip);
  const latestId = db.prepare('SELECT COALESCE(MAX(id), 0) AS n FROM sync_logs').get().n;
  const total = db.prepare(`SELECT COUNT(*) AS n FROM sync_logs ${where}`).get(...args).n;
  return { logs: rows, latest: latestId, total, limit: size, offset: skip };
}

function pruneSyncLogs(keep = 5000) {
  const total = db.prepare('SELECT COUNT(*) AS n FROM sync_logs').get().n;
  if (total <= keep) return 0;
  const cutoff = db.prepare('SELECT id FROM sync_logs ORDER BY id DESC LIMIT 1 OFFSET ?').get(keep);
  if (!cutoff) return 0;
  const info = db.prepare('DELETE FROM sync_logs WHERE id <= ?').run(cutoff.id);
  return info.changes;
}

function purgeExpired() {
  const now = new Date().toISOString();
  const expired = db.prepare('SELECT * FROM files WHERE deleted_at IS NOT NULL AND retained_until IS NOT NULL AND retained_until <= ?').all(now);
  const names = [...new Set(expired.map((f) => f.stored_name))];
  for (const file of expired) db.prepare('DELETE FROM files WHERE id = ?').run(file.id);
  for (const name of names) purgePhysicalFile(name);
  return expired.length;
}

function renameFile(id, newName, newFolderPath) {
  const file = getFile(id);
  if (!file) return { error: '文件不存在' };
  const group = sameNameFiles(file.name, file.folder_path, true);
  for (const row of group) {
    db.prepare('UPDATE files SET name = ?, folder_path = ? WHERE id = ?')
      .run(newName, newFolderPath, row.id);
  }
  return { renamed: group.length, name: newName, folder_path: newFolderPath, fileId: id };
}

function renameFolder(id, newName) {
  const folder = getFolder(id);
  if (!folder) return { error: '文件夹不存在' };
  if (!newName || newName.includes('/') || newName === '.' || newName === '..') {
    return { error: '文件夹名称无效' };
  }
  const parent = parentOf(folder.path);
  const newPath = parent === ROOT ? '/' + newName : parent + '/' + newName;
  if (newPath === folder.path) return { renamed: 0, path: folder.path, files: 0, folders: 0 };
  const conflict = getFolderByPath(newPath);
  if (conflict && conflict.id !== id) return { error: '目标文件夹已存在' };

  const allFolders = foldersUnder(folder.path);
  const allFiles = filesUnder(folder.path);
  db.exec('BEGIN');
  try {
    for (const f of allFolders) {
      const updated = newPath + f.path.slice(folder.path.length);
      db.prepare('UPDATE folders SET name = ?, path = ? WHERE id = ?').run(
        f.path === folder.path ? newName : updated.slice(updated.lastIndexOf('/') + 1),
        updated,
        f.id,
      );
    }
    for (const f of allFiles) {
      db.prepare('UPDATE files SET folder_path = ? WHERE id = ?')
        .run(newPath + f.folder_path.slice(folder.path.length), f.id);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return { renamed: allFolders.length, path: newPath, files: allFiles.length, folders: allFolders.length };
}

function purgePhysicalFile(storedName) {
  const stillUsed = db.prepare('SELECT COUNT(*) AS n FROM files WHERE stored_name = ? AND deleted_at IS NULL').get(storedName).n;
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
  ROOT,
  DATA_DIR,
  FILES_DIR,
  DB_PATH,
  addFile,
  listFiles,
  countFiles,
  listFileIndex,
  sizeStats,
  getFile,
  getFileNameByHash,
  hashHasActiveFile,
  removeFile,
  sameNameFiles,
  findDuplicate,
  findVersionByHash,
  restoreVersion,
  pruneVersions,
  removeFileGroup,
  listVersions,
  removeVersion,
  filePathFromHash,
  addFolder,
  listFolders,
  getFolder,
  getFolderByPath,
  ensureFolderPath,
  parentOf,
  normalizePath,
  foldersUnder,
  filesUnder,
  removeFolders,
  purgePhysicalFile,
  purgeExpired,
  renameFile,
  renameFolder,
  RETAIN_DAYS,
  addSyncLogs,
  listSyncLogs,
  pruneSyncLogs,
};
