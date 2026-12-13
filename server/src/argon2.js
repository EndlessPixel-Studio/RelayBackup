'use strict';

const crypto = require('node:crypto');
const { argon2id } = require('../vendor/noble/argon2.js');
const { bytesToHex, hexToBytes, concatBytes, utf8ToBytes } = require('../vendor/noble/utils.js');

const DEFAULT = { m: 65536, t: 2, p: 1, dkLen: 32 };

function hashPassword(password, opts = {}) {
  const m = opts.memoryCost || DEFAULT.m;
  const t = opts.timeCost || DEFAULT.t;
  const p = opts.parallelism || DEFAULT.p;
  const dkLen = opts.hashLength || DEFAULT.dkLen;
  const salt = crypto.randomBytes(16);
  const tag = argon2id(utf8ToBytes(String(password)), new Uint8Array(salt), { m, t, p, dkLen });
  return `$argon2id$v=19$m=${m},t=${t},p=${p}$${bytesToHex(salt)}$${bytesToHex(tag)}`;
}

function parseEncoded(encoded) {
  const parts = String(encoded).split('$');
  if (parts.length !== 6 || parts[1] !== 'argon2id' || parts[2] !== 'v=19') return null;
  const params = {};
  for (const item of parts[3].split(',')) {
    const [k, v] = item.split('=');
    params[k] = Number(v);
  }
  if (!params.m || !params.t || !params.p) return null;
  try {
    return {
      m: params.m, t: params.t, p: params.p,
      salt: hexToBytes(parts[4]),
      tag: hexToBytes(parts[5]),
    };
  } catch {
    return null;
  }
}

function verifyPassword(password, encoded) {
  const parsed = parseEncoded(encoded);
  if (!parsed) return false;
  let tag;
  try {
    tag = argon2id(utf8ToBytes(String(password)), parsed.salt, {
      m: parsed.m, t: parsed.t, p: parsed.p, dkLen: parsed.tag.length,
    });
  } catch {
    return false;
  }
  if (tag.length !== parsed.tag.length) return false;
  return crypto.timingSafeEqual(Buffer.from(tag), Buffer.from(parsed.tag));
}

module.exports = { hashPassword, verifyPassword };
