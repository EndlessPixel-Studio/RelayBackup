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
  };

  global.Api = api;
})(window);
