const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { handleUpload, sendJson } = require('./src/upload');
const { handleDelete } = require('./src/delete');
const { listFiles, filePathFromHash } = require('./src/db');
const { TOKEN } = require('./src/auth');

const PORT = Number(process.env.PORT) || 3000;
const INDEX_PATH = path.join(__dirname, 'public', 'index.html');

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

  if (req.method === 'GET' && pathname === '/api/files') {
    return sendJson(res, 200, listFiles());
  }

  const fileMatch = pathname.match(/^\/files\/([a-f0-9]{64})$/);
  if (req.method === 'GET' && fileMatch) {
    const target = filePathFromHash(fileMatch[1]);
    if (!fs.existsSync(target)) return sendJson(res, 404, { error: '文件不存在' });
    res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
    return fs.createReadStream(target).pipe(res);
  }

  if (req.method === 'PUT' && pathname === '/api/upload') {
    return handleUpload(req, res);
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

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`管理 Token: ${TOKEN}`);
});
