const { renameFile, renameFolder, normalizePath, getFolderByPath } = require('./db');
const { isAuthorized } = require('./auth');
const { sendJson } = require('./upload');
const audit = require('./audit');

function safeName(raw) {
  const decoded = raw ? decodeURIComponent(raw) : '';
  return decoded.replace(/\\/g, '/').trim();
}

function handleRename(req, res) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: 'Unauthorized: 需要有效的 X-Token' });
  }

  const query = new URL(req.url, 'http://localhost').searchParams;
  const type = query.get('type') === 'folder' ? 'folder' : 'file';
  const id = Number(query.get('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return sendJson(res, 400, { error: 'id 无效' });
  }

  if (type === 'folder') {
    const name = safeName(query.get('name'));
    if (!name || name.includes('/') || name === '.' || name === '..') {
      return sendJson(res, 400, { error: '名称无效' });
    }
    try {
      const result = renameFolder(id, name);
      if (result.error) return sendJson(res, 409, { error: result.error });
      audit.record(req, 'folder.rename', `文件夹 #${id} → ${name}`);
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 500, { error: '重命名失败：' + err.message });
    }
  }

  const name = safeName(query.get('name'));
  if (!name || name.includes('/')) {
    return sendJson(res, 400, { error: '名称无效' });
  }
  const folderPath = normalizePath(query.get('folder'));
  if (folderPath !== '' && !getFolderByPath(folderPath)) {
    return sendJson(res, 404, { error: '目标文件夹不存在' });
  }
  const result = renameFile(id, name, folderPath);
  if (result.error) return sendJson(res, 404, { error: result.error });
  audit.record(req, 'file.rename', `文件 #${id} → ${name}${folderPath ? ' @' + folderPath : ''}`);
  return sendJson(res, 200, result);
}

module.exports = { handleRename };
