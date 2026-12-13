const { sameNameFiles, normalizePath, RETAIN_DAYS } = require('./db');
const { isAuthorized } = require('./auth');
const { sendJson } = require('./upload');
const audit = require('./audit');
const { removeFileGroup } = require('./db');

function safeName(raw) {
  const decoded = raw ? decodeURIComponent(raw) : '';
  return decoded.replace(/\\/g, '/').split('/').pop() || '';
}

function handleDeleteByPath(req, res) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: 'Unauthorized: 需要有效的 X-Token' });
  }

  const query = new URL(req.url, 'http://localhost').searchParams;
  const name = safeName(query.get('name'));
  if (!name) return sendJson(res, 400, { error: 'name 无效' });
  const folderPath = normalizePath(query.get('folder'));

  const active = sameNameFiles(name, folderPath, true);
  if (active.length === 0) {
    return sendJson(res, 200, { deleted: 0, name, folder_path: folderPath, retained_days: RETAIN_DAYS });
  }

  const removed = removeFileGroup(name, folderPath);
  audit.record(req, 'file.delete.path', `${folderPath || '/'}/${name}（${removed.length} 个版本）`);
  return sendJson(res, 200, {
    deleted: removed.length,
    name,
    folder_path: folderPath,
    retained_days: RETAIN_DAYS,
  });
}

module.exports = { handleDeleteByPath };
