const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const CONFIG_PATH = process.argv[2] || path.join(__dirname, 'config.json');

const DEFAULTS = {
  server: 'http://localhost:3000',
  token: '',
  client: '',
  watchDir: '',
  remoteFolder: '',
  debounce: 500,
  uploadDelay: 0,
  ignore: ['node_modules', '.git', '.DS_Store'],
  logBatchSize: 20,
  logFlushMs: 1000,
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

let logConfig = null;
let logQueue = [];
let logTimer = null;
let logFlushing = false;

function log(message, level = 'info') {
  const time = new Date().toISOString();
  console.log(`[${time}] ${message}`);
  if (!logConfig) return;
  logQueue.push({ time, level, message });
  const size = Math.max(1, Number(logConfig.logBatchSize) || 20);
  if (logQueue.length >= size) flushLogs();
  else if (!logTimer) logTimer = setTimeout(flushLogs, Number(logConfig.logFlushMs) || 1000);
}

async function flushLogs() {
  if (logTimer) { clearTimeout(logTimer); logTimer = null; }
  if (logFlushing || logQueue.length === 0 || !logConfig) return;
  logFlushing = true;
  const batch = logQueue;
  logQueue = [];
  try {
    const url = new URL('/api/logs', logConfig.server);
    await request(logConfig, url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client: logConfig.client || 'client', logs: batch }),
    });
  } catch {
    logQueue = batch.concat(logQueue).slice(-500);
  } finally {
    logFlushing = false;
    if (logQueue.length > 0 && !logTimer) logTimer = setTimeout(flushLogs, Number(logConfig.logFlushMs) || 1000);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

function normalizeRel(filename) {
  return String(filename).split(/[\\/]/).join('/');
}

const BUILTIN_IGNORE = ['node_modules', '.git', '.DS_Store', 'session.lock'];
const IGNORE_SUFFIXES = ['.lock', '.lck', '.tmp', '.swp'];

function ignoreNames(extra) {
  return [...BUILTIN_IGNORE, ...(Array.isArray(extra) ? extra : [])];
}

function isIgnoredName(name, extra) {
  if (ignoreNames(extra).includes(name)) return true;
  return IGNORE_SUFFIXES.some((suffix) => name.toLowerCase().endsWith(suffix));
}

function isIgnored(config, rel) {
  return rel.split('/').some((part) => isIgnoredName(part, config.ignore));
}

function collectFiles(dir, ignore, base = dir) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (isIgnoredName(entry.name, ignore)) continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      result.push(...collectFiles(abs, ignore, base));
    } else if (entry.isFile()) {
      result.push(path.relative(base, abs).split(path.sep).join('/'));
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

async function uploadFile(config, rel, folderPath) {
  const abs = path.join(config.watchDir, rel);
  const url = new URL('/api/upload', config.server);
  url.searchParams.set('name', path.posix.basename(rel));
  if (folderPath) url.searchParams.set('folder', folderPath);
  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'X-Token': config.token, 'Content-Type': 'application/octet-stream' },
    body: fs.createReadStream(abs),
    duplex: 'half',
  });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch {}
  if (!res.ok) throw new Error(data.error || text || `HTTP ${res.status}`);
  return data;
}

async function deleteRemote(config, rel) {
  const url = new URL('/api/files/by-path', config.server);
  url.searchParams.set('name', path.posix.basename(rel));
  const folder = remoteFolderFor(config, rel);
  if (folder) url.searchParams.set('folder', folder);
  try {
    const data = await request(config, url, { method: 'DELETE' });
    if (data.deleted > 0) log(`删除 ${rel} → ${folder || '/'}/${path.posix.basename(rel)}（历史保留 ${data.retained_days} 天）`);
    return data.deleted > 0;
  } catch (err) {
    log(`删除失败 ${rel}: ${err.message}`, 'error');
    return false;
  }
}

async function uploadOne(config, rel, folderCache) {
  const abs = path.join(config.watchDir, rel);
  let stat;
  try {
    stat = fs.statSync(abs);
  } catch {
    return;
  }
  if (!stat.isFile()) return;

  const folderPath = remoteFolderFor(config, rel);
  try {
    await ensureFolder(config, folderPath, folderCache);
    const result = await uploadFile(config, rel, folderPath);
    const tag = result.duplicate ? '（服务端内容未变）' : (result.version > 1 ? `（v${result.version}）` : '');
    log(`上传 ${rel} → ${folderPath || '/'}/${path.posix.basename(rel)} ${tag}`);
    return true;
  } catch (err) {
    log(`上传失败 ${rel}: ${err.message}`, 'error');
    return false;
  }
}

async function fetchRemoteIndex(config) {
  try {
    const res = await fetch(config.server.replace(/\/+$/, '') + '/api/files/list');
    if (!res.ok) return new Map();
    const items = await res.json();
    const map = new Map();
    for (const item of items) {
      const key = (item.folder || '') + '/' + item.name;
      map.set(key, { hash: item.hash, size: item.size });
    }
    return map;
  } catch {
    return new Map();
  }
}

async function initialSync(config, folderCache) {
  const files = collectFiles(config.watchDir, config.ignore);
  const remote = await fetchRemoteIndex(config);
  let ok = 0;
  let skipped = 0;
  for (const rel of files) {
    const abs = path.join(config.watchDir, rel);
    let stat;
    try { stat = fs.statSync(abs); } catch { continue; }

    const folder = remoteFolderFor(config, rel);
    const key = folder + '/' + path.posix.basename(rel);
    const existing = remote.get(key);
    if (existing && existing.size === stat.size) {
      const localHash = await hashFile(abs);
      if (localHash === existing.hash) {
        skipped++;
        continue;
      }
    }

    if (await uploadOne(config, rel, folderCache)) ok++;
    if (config.uploadDelay > 0) await sleep(config.uploadDelay);
  }
  log(`首次基线完成：上传 ${ok}，跳过已存在 ${skipped}，共 ${files.length} 个文件`);
}

module.exports = {
  loadConfig,
  log,
  normalizeRel,
  isIgnored,
  collectFiles,
  remoteFolderFor,
  deleteRemote,
  uploadOne,
  initialSync,
};

async function start() {
  const config = loadConfig();
  logConfig = config;
  const folderCache = new Set();
  const pending = new Set();
  let timer = null;
  let running = false;

  async function flush() {
    if (running) return;
    running = true;
    const items = [...pending];
    pending.clear();
    const toDelete = [...deletions];
    deletions.clear();
    for (const rel of toDelete) {
      await deleteRemote(config, rel);
    }
    for (const rel of items) {
      if (!fs.existsSync(path.join(config.watchDir, rel))) continue;
      await uploadOne(config, rel, folderCache);
      if (config.uploadDelay > 0) await sleep(config.uploadDelay);
    }
    running = false;
    if (pending.size > 0 || deletions.size > 0) schedule();
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => flush().catch((err) => log(`同步异常：${err.message}`)), config.debounce);
  }

  log(`启动：监听 ${config.watchDir} → ${config.server}${config.remoteFolder || '/'}`);
  const knownFiles = new Set(collectFiles(config.watchDir, config.ignore));
  const deletions = new Set();
  await initialSync(config, folderCache);

  try {
    fs.watch(config.watchDir, { recursive: true }, (eventType, filename) => {
      if (!filename) return;
      const rel = normalizeRel(filename);
      if (isIgnored(config, rel)) return;
      const abs = path.join(config.watchDir, rel);
      if (!fs.existsSync(abs)) {
        if (knownFiles.has(rel)) deletions.add(rel);
        knownFiles.delete(rel);
      } else {
        knownFiles.add(rel);
        deletions.delete(rel);
      }
      pending.add(rel);
      schedule();
    });
    log('文件监听已开启（事件驱动，含删除同步）');
  } catch (err) {
    log(`文件监听不可用：${err.message}`);
  }

  const shutdown = () => {
    clearTimeout(timer);
    log('已停止');
    flushLogs().finally(() => process.exit(0));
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
