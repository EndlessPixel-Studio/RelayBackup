const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { handleUpload, sendJson } = require('./src/upload');
const { handleDelete, handleDeleteVersion } = require('./src/delete');
const { handleCreateFolder, handleListFolders, handleDeleteFolder } = require('./src/folders');
const { handleIngestLogs, handleListLogs } = require('./src/logs');
const { handleStats } = require('./src/stats');
const { handleRename } = require('./src/rename');
const { handleDeleteByPath } = require('./src/delete-path');
const { purgeExpired, RETAIN_DAYS } = require('./src/db');
const { initCredentials } = require('./src/credentials');
const {
  handleLogin, handleLogout, handleSession, handleChangePassword,
  handleListTokens, handleCreateToken, handleRenameToken, handleDeleteToken,
  handleAudit, handleGc,
} = require('./src/admin');
const {
  listFiles,
  countFiles,
  listVersions,
  listFileIndex,
  filePathFromHash,
  normalizePath,
  getFileNameByHash,
  hashHasActiveFile,
} = require('./src/db');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const INDEX_PATH = path.join(PUBLIC_DIR, 'index.html');
const STATIC_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = new URL(req.url, 'http://localhost').pathname;
  } catch {
    return sendJson(res, 400, { error: 'Bad Request' });
  }

  if (req.method === 'GET' && pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(INDEX_PATH));
  }

  if (pathname === '/api/admin/login' && req.method === 'POST') {
    return handleLogin(req, res);
  }
  if (pathname === '/api/admin/logout' && req.method === 'POST') {
    return handleLogout(req, res);
  }
  if (pathname === '/api/admin/session' && req.method === 'GET') {
    return handleSession(req, res);
  }
  if (pathname === '/api/admin/password' && req.method === 'POST') {
    return handleChangePassword(req, res);
  }
  if (pathname === '/api/admin/tokens' && req.method === 'GET') {
    return handleListTokens(req, res);
  }
  if (pathname === '/api/admin/tokens' && req.method === 'POST') {
    return handleCreateToken(req, res);
  }
  const adminTokenMatch = pathname.match(/^\/api\/admin\/tokens\/([0-9a-f]{64})$/);
  if (adminTokenMatch && (req.method === 'PUT' || req.method === 'PATCH')) {
    return handleRenameToken(req, res, adminTokenMatch[1]);
  }
  if (adminTokenMatch && (req.method === 'DELETE' || req.method === 'DEL')) {
    return handleDeleteToken(req, res, adminTokenMatch[1]);
  }
  if (pathname === '/api/admin/audit' && req.method === 'GET') {
    return handleAudit(req, res);
  }
  if (pathname === '/api/admin/gc' && req.method === 'POST') {
    return handleGc(req, res);
  }

  if (req.method === 'GET' && pathname.startsWith('/static/')) {
    const rel = decodeURIComponent(pathname.slice('/static/'.length));
    const target = path.resolve(PUBLIC_DIR, rel);
    if (!target.startsWith(PUBLIC_DIR + path.sep) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
      return sendJson(res, 404, { error: 'Not Found' });
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, {
      'Content-Type': STATIC_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    return fs.createReadStream(target).pipe(res);
  }

  if (req.method === 'GET' && pathname === '/api/files') {
    const query = new URL(req.url, 'http://localhost').searchParams;
    const folderParam = query.get('folder');
    const folderPath = folderParam === null ? undefined : normalizePath(folderParam);

    const rawLimit = Number(query.get('limit'));
    const rawOffset = Number(query.get('offset'));
    const sort = query.get('sort') || 'id';
    const order = query.get('order') || 'desc';
    if (rawLimit > 0) {
      const limit = Math.min(Math.floor(rawLimit), 200);
      const offset = Number.isFinite(rawOffset) && rawOffset > 0 ? Math.floor(rawOffset) : 0;
      return sendJson(res, 200, {
        files: listFiles(folderPath, limit, offset, sort, order),
        total: countFiles(folderPath),
        limit,
        offset,
      });
    }

    return sendJson(res, 200, listFiles(folderPath));
  }

  if (req.method === 'GET' && pathname === '/api/files/list') {
    return sendJson(res, 200, listFileIndex());
  }

  if (req.method === 'GET' && pathname === '/api/folders') {
    return handleListFolders(req, res);
  }

  if (req.method === 'GET' && pathname === '/api/stats') {
    return handleStats(req, res);
  }

  if (req.method === 'GET' && pathname === '/api/logs') {
    return handleListLogs(req, res);
  }

  if ((req.method === 'POST' || req.method === 'PUT') && pathname === '/api/logs') {
    return handleIngestLogs(req, res);
  }

  const fileMatch = pathname.match(/^\/files\/([a-f0-9]{64})$/);
  if (req.method === 'GET' && fileMatch) {
    const hash = fileMatch[1];
    if (!hashHasActiveFile(hash)) return sendJson(res, 404, { error: '文件已删除' });
    const target = filePathFromHash(hash);
    if (!fs.existsSync(target)) return sendJson(res, 404, { error: '文件不存在' });

    const name = getFileNameByHash(hash) || hash;
    const ascii = name.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
    const encoded = encodeURIComponent(name);
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`,
    });
    return fs.createReadStream(target).pipe(res);
  }

  if (req.method === 'PUT' && pathname === '/api/upload') {
    return handleUpload(req, res);
  }

  if ((req.method === 'POST' || req.method === 'PUT') && pathname === '/api/folders') {
    return handleCreateFolder(req, res);
  }

  if ((req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') && pathname === '/api/rename') {
    return handleRename(req, res);
  }

  const deleteFolderMatch = pathname.match(/^\/api\/folders\/(\d+)$/);
  if (deleteFolderMatch && (req.method === 'DELETE' || req.method === 'DEL')) {
    return handleDeleteFolder(req, res, Number(deleteFolderMatch[1]));
  }

  const versionDeleteMatch = pathname.match(/^\/api\/versions\/(\d+)$/);
  if (versionDeleteMatch && (req.method === 'DELETE' || req.method === 'DEL')) {
    return handleDeleteVersion(req, res, Number(versionDeleteMatch[1]));
  }

  const versionsMatch = pathname.match(/^\/api\/files\/(\d+)\/versions$/);
  if (req.method === 'GET' && versionsMatch) {
    const versions = listVersions(Number(versionsMatch[1]));
    if (!versions) return sendJson(res, 404, { error: '文件不存在' });
    return sendJson(res, 200, versions);
  }

  if ((req.method === 'DELETE' || req.method === 'DEL') && pathname === '/api/files/by-path') {
    return handleDeleteByPath(req, res);
  }

  const deleteMatch = pathname.match(/^\/api\/files\/(\d+)$/);
  if (req.method === 'DELETE' && deleteMatch) {
    return handleDelete(req, res, Number(deleteMatch[1]));
  }
  if (req.method === 'DEL' && deleteMatch) {
    return handleDelete(req, res, Number(deleteMatch[1]));
  }

  return sendJson(res, 404, { error: 'Not Found' });
});

const CLEAN_INTERVAL = 60 * 60 * 1000;
const cleanTimer = setInterval(() => {
  try {
    const removed = purgeExpired();
    if (removed > 0) console.log(`[清理] 已清除 ${removed} 条超过 ${RETAIN_DAYS} 天的历史记录`);
  } catch (err) {
    console.error('[清理] 失败:', err.message);
  }
}, CLEAN_INTERVAL);
cleanTimer.unref();

initCredentials();

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`历史保留 ${RETAIN_DAYS} 天，每小时清理一次`);
});
