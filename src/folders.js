const path = require('node:path');
const {
  db,
  addFolder,
  listFolders,
  getFolder,
  getFolderByName,
  descendantFolderIds,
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

  let parentId = null;
  const rawParent = url.searchParams.get('parent');
  if (rawParent !== null && rawParent !== '' && rawParent !== 'root') {
    const parent = getFolder(Number(rawParent));
    if (!parent) return sendJson(res, 404, { error: '父文件夹不存在' });
    parentId = parent.id;
  }

  if (getFolderByName(name, parentId)) {
    return sendJson(res, 409, { error: '同级文件夹已存在' });
  }

  const folder = addFolder(name, parentId);
  return sendJson(res, 201, {
    id: folder.id,
    name: folder.name,
    parent_id: folder.parent_id,
    created_at: folder.created_at,
  });
}

function handleListFolders(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const raw = url.searchParams.get('parent');
  let folders;
  if (raw === null || raw === '') {
    folders = listFolders();
  } else if (raw === 'root') {
    folders = listFolders(null);
  } else {
    folders = listFolders(Number(raw));
  }
  return sendJson(res, 200, folders);
}

function handleDeleteFolder(req, res, id) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: 'Unauthorized: 需要有效的 X-Token' });
  }

  const folder = getFolder(id);
  if (!folder) {
    return sendJson(res, 404, { error: '文件夹不存在' });
  }

  const ids = descendantFolderIds(id);
  const placeholders = ids.map(() => '?').join(',');
  const files = db.prepare(`SELECT * FROM files WHERE folder_id IN (${placeholders})`).all(...ids);
  for (const file of files) {
    removeFile(file.id);
    purgePhysicalFile(file.stored_name);
  }
  for (const folderId of ids) removeFolder(folderId);

  return sendJson(res, 200, {
    deleted: id,
    name: folder.name,
    folders: ids.length,
    files: files.length,
  });
}

module.exports = { handleCreateFolder, handleListFolders, handleDeleteFolder };
