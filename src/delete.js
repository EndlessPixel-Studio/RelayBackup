const fs = require('node:fs');
const path = require('node:path');
const { FILES_DIR, db, getFile, removeFile } = require('./db');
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

  const stillUsed = db.prepare('SELECT COUNT(*) AS n FROM files WHERE stored_name = ?').get(file.stored_name).n;
  if (stillUsed === 0) {
    const target = path.join(FILES_DIR, file.stored_name);
    if (fs.existsSync(target)) fs.unlinkSync(target);
  }

  return sendJson(res, 200, { deleted: id, name: file.name, hash: file.hash });
}

module.exports = { handleDelete };
