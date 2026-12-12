const { getFile, removeFileGroup, removeVersion, RETAIN_DAYS } = require('./db');
const { isAuthorized } = require('./auth');
const { sendJson } = require('./upload');

function handleDelete(req, res, id) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: 'Unauthorized: 需要有效的 X-Token' });
  }

  const file = getFile(id);
  if (!file || file.deleted_at) {
    return sendJson(res, 404, { error: '文件不存在' });
  }

  const removed = removeFileGroup(file.name, file.folder_path);
  return sendJson(res, 200, {
    deleted: id,
    name: file.name,
    hash: file.hash,
    versions: removed.length,
    retained_days: RETAIN_DAYS,
  });
}

function handleDeleteVersion(req, res, id) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: 'Unauthorized: 需要有效的 X-Token' });
  }

  const result = removeVersion(id);
  if (result.error) return sendJson(res, 404, { error: result.error });

  return sendJson(res, 200, {
    deleted: id,
    name: result.removed.name,
    version: result.removed.version,
    hash: result.removed.hash,
    remaining: result.remaining,
    fileId: result.fileId,
    retained_days: RETAIN_DAYS,
  });
}

module.exports = { handleDelete, handleDeleteVersion };
