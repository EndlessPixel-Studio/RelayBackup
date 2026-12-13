'use strict';

const {
  verifyToken, getSession, verifyUserPassword, createSession, deleteSession,
  mustChangePassword,
} = require('./credentials');

const MAX_ATTEMPTS = 5;
const FREEZE_MS = 2 * 60 * 1000;
const attempts = new Map();

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '');
  return forwarded.split(',')[0].trim()
    || String(req.headers['x-real-ip'] || '')
    || (req.socket && req.socket.remoteAddress)
    || 'unknown';
}

function attemptKey(ip, username) {
  return ip + '|' + String(username || '').toLowerCase();
}

function freezeState(ip, username) {
  const key = attemptKey(ip, username);
  const state = attempts.get(key);
  if (!state) return null;
  if (state.frozenUntil && state.frozenUntil > Date.now()) {
    return { frozen: true, remaining: Math.ceil((state.frozenUntil - Date.now()) / 1000) };
  }
  if (state.frozenUntil && state.frozenUntil <= Date.now()) {
    attempts.delete(key);
    return null;
  }
  return null;
}

function recordFailure(ip, username) {
  const key = attemptKey(ip, username);
  let state = attempts.get(key) || { count: 0 };
  state.count += 1;
  state.lastAt = Date.now();
  if (state.count >= MAX_ATTEMPTS) {
    state.frozenUntil = Date.now() + FREEZE_MS;
    state.count = 0;
  }
  attempts.set(key, state);
  return freezeState(ip, username);
}

function clearFailures(ip, username) {
  attempts.delete(attemptKey(ip, username));
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const cookies = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(value);
  }
  return cookies;
}

function sessionFromRequest(req) {
  const sid = parseCookies(req).rb_session;
  if (!sid) return null;
  const session = getSession(sid);
  if (!session) return null;
  return { sid, username: session.username };
}

function tokenFromRequest(req) {
  const header = req.headers['x-token'] || req.headers.authorization || '';
  const value = String(header).replace(/^Bearer\s+/i, '').trim();
  if (!value) return null;
  return verifyToken(value);
}

function writeIdentity(req) {
  const session = sessionFromRequest(req);
  if (session) return { type: 'user', name: session.username };
  const token = tokenFromRequest(req);
  if (token) return { type: 'token', name: token.name, hash: token.hash };
  return null;
}

function isAuthorized(req) {
  return writeIdentity(req) !== null;
}

function requireSession(req) {
  return sessionFromRequest(req);
}

function login(req, username, password) {
  const ip = clientIp(req);
  const frozen = freezeState(ip, username);
  if (frozen) return { ok: false, status: 429, error: `尝试次数过多，请 ${frozen.remaining} 秒后重试`, retryAfter: frozen.remaining };

  if (!verifyUserPassword(username, password)) {
    const state = recordFailure(ip, username);
    if (state && state.frozen) {
      return { ok: false, status: 429, error: `连续失败 5 次，账号已临时冻结 ${state.remaining} 秒`, retryAfter: state.remaining };
    }
    return { ok: false, status: 401, error: '用户名或密码错误' };
  }

  clearFailures(ip, username);
  const sid = createSession(username);
  return {
    ok: true,
    sid,
    username,
    mustChangePassword: mustChangePassword(username),
  };
}

function logout(req) {
  const sid = parseCookies(req).rb_session;
  if (sid) deleteSession(sid);
  return sid;
}

module.exports = {
  isAuthorized, writeIdentity, requireSession,
  login, logout, parseCookies, sessionFromRequest, tokenFromRequest,
  clientIp, freezeState, recordFailure, clearFailures,
  MAX_ATTEMPTS, FREEZE_MS,
};
