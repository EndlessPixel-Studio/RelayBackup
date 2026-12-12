const { getFile, removeFile, purgePhysicalFile } = require('./db');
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

  removeFile(id);
  purgePhysicalFile(file.stored_name);

  return sendJson(res, 200, { deleted: id, name: file.name, hash: file.hash });
}

module.exports = { handleDelete };
