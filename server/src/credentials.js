'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DATA_DIR } = require('./db');
const { hashPassword, verifyPassword } = require('./argon2');

const ADMIN_PATH = path.join(DATA_DIR, 'admin.json');
const TOKENS_PATH = path.join(DATA_DIR, 'tokens.json');
const LEGACY_TOKEN_PATH = path.join(DATA_DIR, 'token');

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function previewOf(token) {
  const s = String(token);
  return s.length <= 8 ? s : s.slice(0, 4) + '…' + s.slice(-4);
}

function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  const tmp = file + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, file);
}

let adminData = null;
let tokensData = null;
const sessions = new Map();
const SESSION_TTL = 24 * 60 * 60 * 1000;

function initCredentials() {
  let printed = false;
  adminData = readJson(ADMIN_PATH, null);
  if (!adminData || typeof adminData !== 'object' || !adminData.users) {
    adminData = { users: {}, initPlaintextShown: false };
  }

  const usernames = Object.keys(adminData.users);
  if (usernames.length === 0) {
    const username = 'admin';
    const password = crypto.randomBytes(18).toString('base64url');
    adminData.users[username] = {
      passwordHash: hashPassword(password),
      mustChangePassword: true,
      createdAt: new Date().toISOString(),
    };
    adminData.initialPassword = password;
    adminData.initPlaintextShown = false;
    writeJson(ADMIN_PATH, adminData);
    console.log('\n========== 首次启动，已生成管理员账号 ==========');
    console.log('用户名: ' + username);
    console.log('密码:   ' + password);
    console.log('首次登录后会强制修改密码');
    console.log('================================================\n');
    printed = true;
  }

  tokensData = readJson(TOKENS_PATH, null);
  if (!tokensData || typeof tokensData !== 'object') tokensData = {};

  if (Object.keys(tokensData).length === 0) {
    let token;
    if (fs.existsSync(LEGACY_TOKEN_PATH)) {
      token = fs.readFileSync(LEGACY_TOKEN_PATH, 'utf8').trim();
    }
    if (!token) {
      token = crypto.randomBytes(24).toString('hex');
      fs.writeFileSync(LEGACY_TOKEN_PATH, token, { mode: 0o600 });
    }
    tokensData[sha256(token)] = {
      name: 'init',
      role: 'admin',
      preview: previewOf(token),
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
    };
    writeJson(TOKENS_PATH, tokensData);
  }

  if (!printed) {
    const initial = Object.entries(adminData.users).find(([, u]) => u.mustChangePassword);
    if (initial) {
      console.log('\n========== 管理员密码仍为初始密码 ==========');
      console.log('用户名: ' + initial[0]);
      if (adminData.initialPassword) console.log('密码:   ' + adminData.initialPassword);
      console.log('请登录后尽快修改密码');
      console.log('==========================================\n');
    }
  }
}

function getUser(username) {
  return adminData && adminData.users[username];
}

function verifyUserPassword(username, password) {
  const user = getUser(username);
  if (!user || !user.passwordHash) return false;
  return verifyPassword(String(password), user.passwordHash);
}

function mustChangePassword(username) {
  const user = getUser(username);
  return !!(user && user.mustChangePassword);
}

function changePassword(username, newPassword) {
  const user = getUser(username);
  if (!user) return false;
  user.passwordHash = hashPassword(String(newPassword));
  user.mustChangePassword = false;
  user.passwordChangedAt = new Date().toISOString();
  delete adminData.initialPassword;
  writeJson(ADMIN_PATH, adminData);
  return true;
}

function initPlaintext() {
  try {
    if (!fs.existsSync(LEGACY_TOKEN_PATH)) return '';
    return fs.readFileSync(LEGACY_TOKEN_PATH, 'utf8').trim();
  } catch {
    return '';
  }
}

function consumeInitPlaintext() {
  if (adminData.initPlaintextShown) return null;
  const token = initPlaintext();
  adminData.initPlaintextShown = true;
  writeJson(ADMIN_PATH, adminData);
  return token || null;
}

function listTokens() {
  return Object.entries(tokensData).map(([hash, meta]) => ({
    hash,
    name: meta.name,
    role: meta.role,
    preview: meta.preview,
    createdAt: meta.createdAt,
    lastUsedAt: meta.lastUsedAt || null,
  }));
}

function createToken(name, role = 'client') {
  const token = crypto.randomBytes(24).toString('hex');
  const hash = sha256(token);
  tokensData[hash] = {
    name: String(name),
    role: role === 'admin' ? 'admin' : 'client',
    preview: previewOf(token),
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
  };
  writeJson(TOKENS_PATH, tokensData);
  return { token, hash, meta: tokensData[hash] };
}

function renameToken(hash, name) {
  const meta = tokensData[hash];
  if (!meta) return false;
  meta.name = String(name);
  writeJson(TOKENS_PATH, tokensData);
  return true;
}

function deleteToken(hash) {
  if (!tokensData[hash]) return false;
  delete tokensData[hash];
  writeJson(TOKENS_PATH, tokensData);
  return true;
}

function verifyToken(token) {
  if (!token) return null;
  const hash = sha256(token);
  const meta = tokensData[hash];
  if (!meta) return null;
  meta.lastUsedAt = new Date().toISOString();
  writeJson(TOKENS_PATH, tokensData);
  return { hash, name: meta.name, role: meta.role };
}

function createSession(username) {
  const id = crypto.randomBytes(32).toString('hex');
  sessions.set(id, { username, expiresAt: Date.now() + SESSION_TTL });
  return id;
}

function getSession(id) {
  if (!id) return null;
  const session = sessions.get(id);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    sessions.delete(id);
    return null;
  }
  return session;
}

function deleteSession(id) {
  sessions.delete(id);
}

function deleteSessionsForUser(username) {
  for (const [id, session] of sessions) {
    if (session.username === username) sessions.delete(id);
  }
}

module.exports = {
  initCredentials,
  getUser, verifyUserPassword, mustChangePassword, changePassword,
  consumeInitPlaintext, initPlaintext,
  listTokens, createToken, renameToken, deleteToken, verifyToken,
  createSession, getSession, deleteSession, deleteSessionsForUser,
  sha256, previewOf,
};
