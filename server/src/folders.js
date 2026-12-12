const {
  ROOT,
  listFolders,
  getFolder,
  getFolderByPath,
  ensureFolderPath,
  normalizePath,
  foldersUnder,
  filesUnder,
  removeFolders,
  removeFile,
  purgePhysicalFile,
  sizeStats,
} = require('./db');
const { isAuthorized } = require('./auth');
const { sendJson } = require('./upload');

function safeFolderInput(raw) {
  return raw ? decodeURIComponent(raw).replace(/\\/g, '/').trim() : '';
}

function handleCreateFolder(req, res) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: 'Unauthorized: 需要有效的 X-Token' });
  }

  const url = new URL(req.url, 'http://localhost');
  const input = safeFolderInput(url.searchParams.get('name'));
  if (!input) {
    return sendJson(res, 400, { error: '文件夹名称无效' });
  }

  const parentPath = normalizePath(url.searchParams.get('parent'));
  if (parentPath !== ROOT && !getFolderByPath(parentPath)) {
    return sendJson(res, 404, { error: '父文件夹不存在' });
  }

  try {
    const { folder, created, existing } = ensureFolderPath(input, parentPath);
    return sendJson(res, 201, {
      id: folder.id,
      name: folder.name,
      path: folder.path,
      created_at: folder.created_at,
      created: created.length,
      reused: existing.length,
      created_paths: created.map((item) => item.path),
    });
  } catch (err) {
    return sendJson(res, 409, { error: err.message });
  }
}

function handleListFolders(req, res) {
  const parentParam = new URL(req.url, 'http://localhost').searchParams.get('parent');
  const folders = parentParam === null ? listFolders() : listFolders(normalizePath(parentParam));
  const { folderSizes } = sizeStats();
  return sendJson(res, 200, folders.map((folder) => ({
    ...folder,
    size: folderSizes.get(folder.path) || 0,
  })));
}

function handleDeleteFolder(req, res, id) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: 'Unauthorized: 需要有效的 X-Token' });
  }

  const folder = getFolder(id);
  if (!folder) {
    return sendJson(res, 404, { error: '文件夹不存在' });
  }

  const folders = foldersUnder(folder.path);
  const files = filesUnder(folder.path);
  for (const file of files) {
    removeFile(file.id);
    purgePhysicalFile(file.stored_name);
  }
  removeFolders(folders);

  return sendJson(res, 200, {
    deleted: id,
    name: folder.name,
    path: folder.path,
    folders: folders.length,
    files: files.length,
  });
}

module.exports = { handleCreateFolder, handleListFolders, handleDeleteFolder };
