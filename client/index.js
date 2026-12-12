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

function collectFiles(dir, ignore, base = dir) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignore.includes(entry.name)) continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      result.push(...collectFiles(abs, ignore, base));
    } else if (entry.isFile()) {
      const stat = fs.statSync(abs);
      result.push({
        rel: path.relative(base, abs).split(path.sep).join('/'),
        abs,
        size: stat.size,
        mtime: stat.mtimeMs,
      });
    }
  }
  return result;
}

function remoteFolderFor(config, relPath) {
  const dir = path.posix.dirname(relPath);
  const relDir = dir === '.' ? '' : dir;
  const base = String(config.remoteFolder || '').replace(/\/+$/, '');
  return (base ? base : '') + (relDir ? '/' + relDir : '');
}

async function request(config, url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { 'X-Token': config.token, ...(options.headers || {}) },
  });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch {}
  if (!res.ok) throw new Error(data.error || text || `HTTP ${res.status}`);
  return data;
}

async function ensureFolder(config, folderPath, cache) {
  if (!folderPath || cache.has(folderPath)) return;
  const url = new URL('/api/folders', config.server);
  url.searchParams.set('name', folderPath);
  await request(config, url, { method: 'POST' });
  cache.add(folderPath);
}

async function uploadFile(config, file, folderPath) {
  const url = new URL('/api/upload', config.server);
  url.searchParams.set('name', path.posix.basename(file.rel));
  if (folderPath) url.searchParams.set('folder', folderPath);
  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'X-Token': config.token, 'Content-Type': 'application/octet-stream' },
    body: fs.createReadStream(file.abs),
    duplex: 'half',
  });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch {}
  if (!res.ok) throw new Error(data.error || text || `HTTP ${res.status}`);
  return data;
}

async function syncOnce(config, state, folderCache) {
  const files = collectFiles(config.watchDir, config.ignore);
  let uploaded = 0;
  let unchanged = 0;
  let failed = 0;

  for (const file of files) {
    const previous = state.files[file.rel];
    if (previous && previous.size === file.size && previous.mtime === file.mtime) {
      unchanged++;
      continue;
    }

    let hash;
    try {
      hash = await hashFile(file.abs);
    } catch (err) {
      failed++;
      log(`哈希失败 ${file.rel}: ${err.message}`);
      continue;
    }

    if (previous && previous.hash === hash) {
      state.files[file.rel] = { ...previous, size: file.size, mtime: file.mtime };
      unchanged++;
      continue;
    }

    const folderPath = remoteFolderFor(config, file.rel);
    try {
      await ensureFolder(config, folderPath, folderCache);
      const result = await uploadFile(config, file, folderPath);
      state.files[file.rel] = { hash, size: file.size, mtime: file.mtime };
      uploaded++;
      const tag = result.duplicate ? '（服务端已存在）' : (result.version > 1 ? `（v${result.version}）` : '');
      log(`上传 ${file.rel} → ${folderPath || '/'}/${path.posix.basename(file.rel)} ${tag}`);
    } catch (err) {
      failed++;
      log(`上传失败 ${file.rel}: ${err.message}`);
    }
  }

  saveState(state);
  return { total: files.length, uploaded, unchanged, failed };
}

module.exports = {
  loadConfig,
  loadState,
  saveState,
  hashFile,
  log,
  collectFiles,
  remoteFolderFor,
  ensureFolder,
  uploadFile,
  syncOnce,
};

async function start() {
  const config = loadConfig();
  const state = loadState();
  const folderCache = new Set();

  let running = false;
  let timer = null;
  let debounce = null;

  async function runSync(reason) {
    if (running) return;
    running = true;
    try {
      const result = await syncOnce(config, state, folderCache);
      log(`同步完成（${reason}）：共 ${result.total}，上传 ${result.uploaded}，未变 ${result.unchanged}，失败 ${result.failed}`);
    } catch (err) {
      log(`同步异常：${err.message}`);
    } finally {
      running = false;
    }
  }

  function schedule() {
    clearTimeout(debounce);
    debounce = setTimeout(() => runSync('文件变更'), 300);
  }

  log(`启动：监听 ${config.watchDir} → ${config.server}${config.remoteFolder || '/'}（已记录 ${Object.keys(state.files).length} 个文件）`);
  await runSync('首次同步');

  try {
    fs.watch(config.watchDir, { recursive: true }, () => schedule());
    log('文件监听已开启');
  } catch (err) {
    log(`文件监听不可用，仅依赖定时轮询：${err.message}`);
  }

  if (config.interval > 0) {
    timer = setInterval(() => runSync('定时轮询'), config.interval);
  }

  const shutdown = () => {
    clearTimeout(debounce);
    if (timer) clearInterval(timer);
    saveState(state);
    log('已停止');
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (require.main === module) {
  start().catch((err) => {
    console.error('启动失败：' + err.message);
    process.exit(1);
  });
}
