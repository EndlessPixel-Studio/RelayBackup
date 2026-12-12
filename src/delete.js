const { getFile, removeFileGroup, purgePhysicalFile } = require('./db');
const { isAuthorized } = require('./auth');
const { sendJson } = require('./upload');

function handleDelete(req, res, id) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: 'Unauthorized: 需要有效的 X-Token' });
  }

  const file = getFile(id);
  if (!file) {
    return sendJson(res, 404, { error: '文件不存在' });
  }

  const removed = removeFileGroup(file.name, file.folder_path);
  for (const old of removed) purgePhysicalFile(old.stored_name);

  return sendJson(res, 200, { deleted: id, name: file.name, hash: file.hash, versions: removed.length });
}

module.exports = { handleDelete };
