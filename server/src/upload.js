const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const {
  FILES_DIR,
  addFile,
  filePathFromHash,
  getFolderByPath,
  normalizePath,
  findDuplicate,
  findVersionByHash,
  restoreVersion,
  pruneVersions,
  sameNameFiles,
} = require('./db');

const MAX_VERSIONS = 10;
const { isAuthorized } = require('./auth');
const audit = require('./audit');

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders,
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

  const folderPath = normalizePath(url.searchParams.get('folder'));
  if (folderPath !== '' && !getFolderByPath(folderPath)) {
    return sendJson(res, 404, { error: '文件夹不存在' });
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

    const duplicate = findDuplicate(name, folderPath, digest);
    if (duplicate) {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      audit.record(req, 'upload.duplicate', `${name} → ${folderPath || '/'}`);
      return sendJson(res, 200, {
        id: duplicate.id,
        name: duplicate.name,
        size: duplicate.size,
        hash: duplicate.hash,
        folder_path: duplicate.folder_path,
        version: duplicate.version,
        created_at: duplicate.created_at,
        duplicate: true,
      });
    }

    const historical = findVersionByHash(name, folderPath, digest);
    if (historical) {
      const target = filePathFromHash(digest);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      if (!fs.existsSync(target)) fs.renameSync(tmp, target);
      else if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      const restored = restoreVersion(historical);
      audit.record(req, 'upload.restore', `${name} → ${folderPath || '/'}（恢复 v${restored.version}）`);
      return sendJson(res, 200, {
        id: restored.id,
        name: restored.name,
        size: restored.size,
        hash: restored.hash,
        folder_path: restored.folder_path,
        version: restored.version,
        versions: sameNameFiles(name, folderPath, true).length,
        created_at: restored.created_at,
        restored: true,
      });
    }

    const target = filePathFromHash(digest);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.renameSync(tmp, target);
    const size = fs.statSync(target).size;
    const file = addFile({ name, size, hash: digest, storedName: digest, mime, folderPath });

    const removed = pruneVersions(name, folderPath, MAX_VERSIONS);
    audit.record(req, 'upload', `${name} → ${folderPath || '/'}（${size} 字节，v${file.version}）`);

    return sendJson(res, 201, {
      id: file.id,
      name: file.name,
      size: file.size,
      hash: file.hash,
      folder_path: file.folder_path,
      version: file.version,
      versions: sameNameFiles(name, folderPath).length,
      removed: removed.length,
      created_at: file.created_at,
    });
  } catch (err) {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    return sendJson(res, 500, { error: '上传失败: ' + err.message });
  }
}

module.exports = { handleUpload, sendJson };
