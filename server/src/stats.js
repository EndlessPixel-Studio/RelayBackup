const { sizeStats, countFiles } = require('./db');
const { sendJson } = require('./upload');

let cache = { at: 0, data: null };
function handleStats(req, res) {
  const now = Date.now();
  if (!cache.data || now - cache.at > 5000) {
    const { totalSize, dbSize } = sizeStats();
    cache = { at: now, data: { totalSize, dbSize, fileCount: countFiles() } };
  }
  return sendJson(res, 200, cache.data);
}

module.exports = { handleStats };
