const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { FILES_DIR, addFile, filePathFromHash, getFolder } = require('./db');
const { isAuthorized } = require('./auth');

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function safeName(raw) {
  const decoded = raw ? decodeURIComponent(raw) : 'unnamed';
  return path.basename(decoded.replace(/\\/g, '/')) || 'unnamed';
}

async function handleUpload(req, res) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: 'Unauthorized: 需要有效的 X-Token' });
  }

  const url = new URL(req.url, 'http://localhost');
  const name = safeName(url.searchParams.get('name') || req.headers['x-file-name']);
  const mime = req.headers['content-type'] || 'application/octet-stream';

  let folderId = null;
  const rawFolder = url.searchParams.get('folder');
  if (rawFolder !== null && rawFolder !== '') {
    const folder = getFolder(Number(rawFolder));
    if (!folder) return sendJson(res, 404, { error: '文件夹不存在' });
    folderId = folder.id;
  }

  const hash = crypto.createHash('sha256');
  const hasher = new Transform({
    transform(chunk, _enc, cb) {
      hash.update(chunk);
      cb(null, chunk);
    },
  });

  const tmp = path.join(FILES_DIR, `.upload-${crypto.randomUUID()}`);
  try {
    await pipeline(req, hasher, fs.createWriteStream(tmp));
    const digest = hash.digest('hex');
    const target = filePathFromHash(digest);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.renameSync(tmp, target);
    const size = fs.statSync(target).size;
    const file = addFile({ name, size, hash: digest, storedName: digest, mime, folderId });
    return sendJson(res, 201, {
      id: file.id,
      name: file.name,
      size: file.size,
      hash: file.hash,
      folder_id: file.folder_id,
      created_at: file.created_at,
    });
  } catch (err) {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    return sendJson(res, 500, { error: '上传失败: ' + err.message });
  }
}

module.exports = { handleUpload, sendJson };
