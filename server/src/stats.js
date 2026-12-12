const { sizeStats, countFiles } = require('./db');
const { sendJson } = require('./upload');

function handleStats(req, res) {
  const { totalSize, dbSize } = sizeStats();
  return sendJson(res, 200, {
    totalSize,
    dbSize,
    fileCount: countFiles(),
  });
}

module.exports = { handleStats };
