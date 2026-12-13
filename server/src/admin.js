'use strict';

const { sendJson } = require('./upload');
const {
  login, logout, requireSession, parseCookies,
} = require('./auth');
const {
  verifyUserPassword, changePassword, mustChangePassword, deleteSessionsForUser,
  consumeInitPlaintext, listTokens, createToken, renameToken, deleteToken,
} = require('./credentials');
const audit = require('./audit');
const { purgeExpired, RETAIN_DAYS } = require('./db');

const COOKIE_NAME = 'rb_session';
const COOKIE_MAX_AGE = 24 * 60 * 60;

function cookieHeader(value, maxAge) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAge}`,
  ];
  return parts.join('; ');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 64 * 1024) { reject(new Error('请求体过大')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      try { resolve(text ? JSON.parse(text) : {}); } catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}

function deny(res, status = 401) {
  return sendJson(res, status, { error: '需要管理员登录' });
}

async function handleLogin(req, res) {
  let body;
  try { body = await readBody(req); } catch { return sendJson(res, 400, { error: '无效的 JSON' }); }
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  const result = login(req, username, password);
  if (!result.ok) {
    const headers = { 'Cache-Control': 'no-store' };
    if (result.retryAfter) headers['Retry-After'] = String(result.retryAfter);
    return sendJson(res, result.status, { error: result.error, retryAfter: result.retryAfter }, headers);
  }
  audit.record(req, 'login', `用户 ${username} 登录`, username);
  const headers = { 'Set-Cookie': cookieHeader(result.sid, COOKIE_MAX_AGE), 'Cache-Control': 'no-store' };
  return sendJson(res, 200, {
    ok: true,
    username: result.username,
    mustChangePassword: result.mustChangePassword,
  }, headers);
}

function handleLogout(req, res) {
  logout(req);
  audit.record(req, 'logout', '登出');
  return sendJson(res, 200, { ok: true }, {
    'Set-Cookie': cookieHeader('', 0), 'Cache-Control': 'no-store',
  });
}

function handleSession(req, res) {
  const session = requireSession(req);
  if (!session) return sendJson(res, 200, { authenticated: false }, { 'Cache-Control': 'no-store' });
  return sendJson(res, 200, {
    authenticated: true,
    username: session.username,
    mustChangePassword: mustChangePassword(session.username),
  }, { 'Cache-Control': 'no-store' });
}

async function handleChangePassword(req, res) {
  const session = requireSession(req);
  if (!session) return deny(res);
  let body;
  try { body = await readBody(req); } catch { return sendJson(res, 400, { error: '无效的 JSON' }); }
  const current = String(body.currentPassword || '');
  const next = String(body.newPassword || '');
  if (!next || next.length < 8) return sendJson(res, 400, { error: '新密码至少 8 位' });
  if (!verifyUserPassword(session.username, current)) {
    audit.record(req, 'password.change.failed', '当前密码错误');
    return sendJson(res, 400, { error: '当前密码错误' });
  }
  audit.record(req, 'password.change', `用户 ${session.username} 修改密码`, session.username);
  changePassword(session.username, next);
  deleteSessionsForUser(session.username);
  return sendJson(res, 200, { ok: true, mustRelogin: true }, {
    'Set-Cookie': cookieHeader('', 0), 'Cache-Control': 'no-store',
  });
}

function handleListTokens(req, res) {
  if (!requireSession(req)) return deny(res);
  const tokens = listTokens();
  const initPlaintext = consumeInitPlaintext();
  return sendJson(res, 200, {
    tokens,
    initPlaintext: initPlaintext || undefined,
  }, { 'Cache-Control': 'no-store' });
}

async function handleCreateToken(req, res) {
  if (!requireSession(req)) return deny(res);
  let body;
  try { body = await readBody(req); } catch { return sendJson(res, 400, { error: '无效的 JSON' }); }
  const name = String(body.name || '').trim();
  if (!name) return sendJson(res, 400, { error: '名称不能为空' });
  const role = body.role === 'admin' ? 'admin' : 'client';
  const created = createToken(name, role);
  audit.record(req, 'token.create', `新建 token「${name}」`);
  return sendJson(res, 201, {
    ok: true,
    token: created.token,
    hash: created.hash,
    meta: created.meta,
  }, { 'Cache-Control': 'no-store' });
}

async function handleRenameToken(req, res, hash) {
  if (!requireSession(req)) return deny(res);
  let body;
  try { body = await readBody(req); } catch { return sendJson(res, 400, { error: '无效的 JSON' }); }
  const name = String(body.name || '').trim();
  if (!name) return sendJson(res, 400, { error: '名称不能为空' });
  if (!renameToken(hash, name)) return sendJson(res, 404, { error: 'token 不存在' });
  audit.record(req, 'token.rename', `重命名 token 为「${name}」`);
  return sendJson(res, 200, { ok: true });
}

function handleDeleteToken(req, res, hash) {
  if (!requireSession(req)) return deny(res);
  if (!deleteToken(hash)) return sendJson(res, 404, { error: 'token 不存在' });
  audit.record(req, 'token.delete', `删除 token ${hash.slice(0, 8)}…`);
  return sendJson(res, 200, { ok: true });
}

function handleAudit(req, res) {
  if (!requireSession(req)) return deny(res);
  const query = new URL(req.url, 'http://localhost').searchParams;
  const limit = Math.min(Math.max(Number(query.get('limit')) || 100, 1), 500);
  const offset = Math.max(Number(query.get('offset')) || 0, 0);
  return sendJson(res, 200, audit.list(limit, offset), { 'Cache-Control': 'no-store' });
}

function handleGc(req, res) {
  if (!requireSession(req)) return deny(res);
  let removed = 0;
  try { removed = purgeExpired(); } catch (err) { return sendJson(res, 500, { error: 'GC 失败: ' + err.message }); }
  audit.record(req, 'gc', `手动触发 GC，清理 ${removed} 条`);
  return sendJson(res, 200, { ok: true, removed, retained_days: RETAIN_DAYS });
}

module.exports = {
  handleLogin, handleLogout, handleSession, handleChangePassword,
  handleListTokens, handleCreateToken, handleRenameToken, handleDeleteToken,
  handleAudit, handleGc,
};
