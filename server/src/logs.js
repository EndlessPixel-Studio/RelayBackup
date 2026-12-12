const { TOKEN } = require('./auth');
const { addSyncLogs, listSyncLogs, pruneSyncLogs } = require('./db');

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function authorized(req) {
  return req.headers['x-token'] === TOKEN;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(new Error('请求体过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleIngestLogs(req, res) {
  if (!authorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch (err) {
    return sendJson(res, 400, { error: '无效的 JSON：' + err.message });
  }
  const entries = Array.isArray(body.logs) ? body.logs : (body.message ? [body] : []);
  if (entries.length === 0) return sendJson(res, 200, { ok: true, added: 0 });
  try {
    const added = addSyncLogs(body.client, entries);
    pruneSyncLogs(1000);
    return sendJson(res, 200, { ok: true, added });
  } catch (err) {
    return sendJson(res, 500, { error: '写入日志失败：' + err.message });
  }
}

function handleListLogs(req, res) {
  const query = new URL(req.url, 'http://localhost').searchParams;
  const limit = Number(query.get('limit')) || 100;
  const after = Number(query.get('after')) || 0;
  const offset = Number(query.get('offset')) || 0;
  const client = query.get('client') || undefined;
  const level = query.get('level') || undefined;
  return sendJson(res, 200, listSyncLogs({ limit, after, offset, client, level }));
}

module.exports = { handleIngestLogs, handleListLogs };
