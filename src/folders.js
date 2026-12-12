const path = require('node:path');
const {
  db,
  addFolder,
  listFolders,
  getFolder,
  removeFolder,
  removeFile,
  purgePhysicalFile,
} = require('./db');
const { isAuthorized } = require('./auth');
const { sendJson } = require('./upload');

function safeFolderName(raw) {
  const decoded = raw ? decodeURIComponent(raw) : '';
  return path.basename(decoded.replace(/\\/g, '/')).trim();
}

function handleCreateFolder(req, res) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: 'Unauthorized: 需要有效的 X-Token' });
  }

  const url = new URL(req.url, 'http://localhost');
  const name = safeFolderName(url.searchParams.get('name'));
  if (!name) {
    return sendJson(res, 400, { error: '缺少文件夹名称' });
  }
  if (getFolderByName(name)) {
    return sendJson(res, 409, { error: '文件夹已存在' });
  }

  const folder = addFolder(name);
  return sendJson(res, 201, { id: folder.id, name: folder.name, created_at: folder.created_at });
}

function getFolderByName(name) {
  return db.prepare('SELECT * FROM folders WHERE name = ?').get(name) || null;
}

function handleDeleteFolder(req, res, id) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: 'Unauthorized: 需要有效的 X-Token' });
  }

  const folder = getFolder(id);
  if (!folder) {
    return sendJson(res, 404, { error: '文件夹不存在' });
  }

  const files = db.prepare('SELECT * FROM files WHERE folder_id = ?').all(id);
  for (const file of files) {
    removeFile(file.id);
    purgePhysicalFile(file.stored_name);
  }
  removeFolder(id);

  return sendJson(res, 200, { deleted: id, name: folder.name, files: files.length });
}

module.exports = { handleCreateFolder, handleDeleteFolder };
