const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DATA_DIR } = require('./db');

const TOKEN_PATH = path.join(DATA_DIR, 'token');

function loadOrCreateToken() {
  if (fs.existsSync(TOKEN_PATH)) {
    return fs.readFileSync(TOKEN_PATH, 'utf8').trim();
  }
  const token = crypto.randomBytes(24).toString('hex');
  fs.writeFileSync(TOKEN_PATH, token, { mode: 0o600 });
  console.log('\n========== 首次启动，已生成管理 Token ==========');
  console.log(token);
  console.log('上传和删除接口需在请求头携带：X-Token: ' + token);
  console.log('================================================\n');
  return token;
}

const TOKEN = loadOrCreateToken();

function isAuthorized(req) {
  const header = req.headers['x-token'] || req.headers['authorization'] || '';
  const value = String(header).replace(/^Bearer\s+/i, '').trim();
  return value === TOKEN;
}

module.exports = { TOKEN, isAuthorized };
