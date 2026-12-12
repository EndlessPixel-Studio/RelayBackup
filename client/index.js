const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const CONFIG_PATH = process.argv[2] || path.join(__dirname, 'config.json');
const STATE_PATH = path.join(__dirname, '..', 'data', 'client-state.json');

const DEFAULTS = {
  server: 'http://localhost:3000',
  token: '',
  watchDir: '',
  remoteFolder: '',
  interval: 5000,
  ignore: ['node_modules', '.git', '.DS_Store'],
};

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(`配置文件不存在：${CONFIG_PATH}（可参考 client/config.example.json）`);
  }
  const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const config = { ...DEFAULTS, ...raw };
  if (!config.server) throw new Error('配置缺少 server');
  if (!config.token) throw new Error('配置缺少 token');
  if (!config.watchDir) throw new Error('配置缺少 watchDir');
  config.watchDir = path.resolve(config.watchDir);
  if (!fs.existsSync(config.watchDir) || !fs.statSync(config.watchDir).isDirectory()) {
    throw new Error(`watchDir 不是有效目录：${config.watchDir}`);
  }
  return config;
}

function loadState() {
  if (!fs.existsSync(STATE_PATH)) return { version: 1, files: {} };
  try {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
    if (!state || typeof state.files !== 'object') return { version: 1, files: {} };
    return state;
  } catch {
    return { version: 1, files: {} };
  }
}

function saveState(state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  const tmp = STATE_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, STATE_PATH);
}

function hashFile(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function log(message) {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

module.exports = { loadConfig, loadState, saveState, hashFile, log };

if (require.main === module) {
  try {
    const config = loadConfig();
    const state = loadState();
    log(`配置加载成功：监听 ${config.watchDir} → ${config.server}${config.remoteFolder || '/'}（已记录 ${Object.keys(state.files).length} 个文件）`);
  } catch (err) {
    console.error('启动失败：' + err.message);
    process.exit(1);
  }
}
