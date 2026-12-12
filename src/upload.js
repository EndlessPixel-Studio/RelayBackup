const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const {
  FILES_DIR,
  addFile,
  filePathFromHash,
  getFolder,
  findDuplicate,
  pruneVersions,
  purgePhysicalFile,
  sameNameFiles,
} = require('./db');

const MAX_VERSIONS = 10;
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

    const duplicate = findDuplicate(name, folderId, digest);
    if (duplicate) {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      return sendJson(res, 200, {
        id: duplicate.id,
        name: duplicate.name,
        size: duplicate.size,
        hash: duplicate.hash,
        folder_id: duplicate.folder_id,
        version: duplicate.version,
        created_at: duplicate.created_at,
        duplicate: true,
      });
    }

    const target = filePathFromHash(digest);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.renameSync(tmp, target);
    const size = fs.statSync(target).size;
    const file = addFile({ name, size, hash: digest, storedName: digest, mime, folderId });

    const removed = pruneVersions(name, folderId, MAX_VERSIONS);
    for (const old of removed) purgePhysicalFile(old.stored_name);

    return sendJson(res, 201, {
      id: file.id,
      name: file.name,
      size: file.size,
      hash: file.hash,
      folder_id: file.folder_id,
      version: file.version,
      versions: sameNameFiles(name, folderId).length,
      removed: removed.length,
      created_at: file.created_at,
    });
  } catch (err) {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    return sendJson(res, 500, { error: '上传失败: ' + err.message });
  }
}

module.exports = { handleUpload, sendJson };
