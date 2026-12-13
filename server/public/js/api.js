(function (global) {
  'use strict';
  const { headers } = global.Core;

  async function request(url, options = {}) {
    const res = await fetch(url, { ...options, headers: { ...headers(), ...(options.headers || {}) } });
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch {}
    if (!res.ok) throw new Error(data.error || text || `HTTP ${res.status}`);
    return data;
  }

  function q(params) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) query.set(key, value);
    }
    return query.toString();
  }

  const api = {
    listFolders: (parent) => request('/api/folders' + (parent !== undefined ? '?' + q({ parent }) : '')),
    listFiles: (folder, page, size, sort, order) => request('/api/files?' + q({ folder, limit: size, offset: (page - 1) * size, sort, order })),
    stats: () => request('/api/stats'),
    versions: (id) => request('/api/files/' + id + '/versions'),

    upload: async (file, folder) => {
      const h = headers();
      h['Content-Type'] = file.type || 'application/octet-stream';
      return request('/api/upload?' + q({ name: file.name, folder }), { method: 'PUT', headers: h, body: file });
    },
    createFolder: (name, parent) => request('/api/folders?' + q({ name, parent }), { method: 'POST' }),
    rename: (type, id, name, folder) => request('/api/rename?' + q({ type, id, name, folder }), { method: 'POST' }),
    deleteFile: (id) => request('/api/files/' + id, { method: 'DELETE' }),
    deleteFolder: (id) => request('/api/folders/' + id, { method: 'DELETE' }),
    deleteVersion: (id) => request('/api/versions/' + id, { method: 'DELETE' }),

    logs: (limit, after, offset, client, level) => request('/api/logs?' + q({ limit, after, offset, client, level })),

    adminSession: () => request('/api/admin/session'),
    adminLogin: (username, password) => request('/api/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    }),
    adminLogout: () => request('/api/admin/logout', { method: 'POST' }),
    adminPassword: (currentPassword, newPassword) => request('/api/admin/password', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
    adminTokens: () => request('/api/admin/tokens'),
    adminCreateToken: (name, role) => request('/api/admin/tokens', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, role }),
    }),
    adminRenameToken: (hash, name) => request('/api/admin/tokens/' + hash, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }),
    adminDeleteToken: (hash) => request('/api/admin/tokens/' + hash, { method: 'DELETE' }),
    adminAudit: (limit, offset) => request('/api/admin/audit?' + q({ limit, offset })),
    adminGc: () => request('/api/admin/gc', { method: 'POST' }),
  };

  global.Api = api;
})(window);
