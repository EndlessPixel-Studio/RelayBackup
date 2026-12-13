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
  sizeStats,
  RETAIN_DAYS,
} = require('./db');
const { isAuthorized } = require('./auth');
const { sendJson } = require('./upload');
const audit = require('./audit');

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
    audit.record(req, 'folder.create', `${input} @ ${parentPath || '/'}`);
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

let sizeCache = { at: 0, sizes: null };
function cachedFolderSizes() {
  const now = Date.now();
  if (!sizeCache.sizes || now - sizeCache.at > 5000) {
    sizeCache = { at: now, sizes: sizeStats().folderSizes };
  }
  return sizeCache.sizes;
}

function handleListFolders(req, res) {
  const parentParam = new URL(req.url, 'http://localhost').searchParams.get('parent');
  const folders = parentParam === null ? listFolders() : listFolders(normalizePath(parentParam));
  const folderSizes = cachedFolderSizes();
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
  for (const file of files) removeFile(file.id);
  removeFolders(folders);
  audit.record(req, 'folder.delete', `${folder.path}（${folders.length} 个子文件夹，${files.length} 个文件）`);

  return sendJson(res, 200, {
    deleted: id,
    name: folder.name,
    path: folder.path,
    folders: folders.length,
    files: files.length,
    retained_days: RETAIN_DAYS,
  });
}

module.exports = { handleCreateFolder, handleListFolders, handleDeleteFolder };
