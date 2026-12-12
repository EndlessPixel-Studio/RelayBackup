const http = require('node:http');
const { handleUpload, sendJson } = require('./src/upload');
const { TOKEN } = require('./src/auth');

const PORT = Number(process.env.PORT) || 3000;

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = new URL(req.url, 'http://localhost').pathname;
  } catch {
    return sendJson(res, 400, { error: 'Bad Request' });
  }

  if (req.method === 'PUT' && pathname === '/api/upload') {
    return handleUpload(req, res);
  }

  return sendJson(res, 404, { error: 'Not Found' });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`管理 Token: ${TOKEN}`);
});
