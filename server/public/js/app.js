(function (global) {
  'use strict';
  const C = global.Core;
  const $ = C.$;

  let current = null;
  let currentPath = '';
  let currentAdmin = '';

  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [name, query = ''] = raw.split('?');
    const params = new URLSearchParams(query);
    const parts = name.split('/');
    const head = parts[0];
    const recognized = ['files', 'logs', 'admin'].includes(head) ? head : 'files';
    return {
      name: recognized,
      sub: recognized === 'admin' ? (parts[1] || 'login') : '',
      path: params.get('path') || '',
    };
  }

  function renderNav(name) {
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.classList.toggle('active', el.dataset.nav === name);
    });
    $('view-files').hidden = name !== 'files';
    $('view-logs').hidden = name !== 'logs';
    $('view-admin').hidden = name !== 'admin';
    $('searchBox').hidden = name !== 'files';
    document.querySelectorAll('[data-admin-tab]').forEach((el) => {
      el.classList.toggle('active', el.dataset.adminTab === currentAdmin);
    });
  }

  async function ensureAuth() {
    const state = C.getAuthState();
    if (state.checked) return;
    try {
      const res = await global.Api.adminSession();
      C.setAuthState({
        authenticated: !!res.authenticated,
        username: res.username || '',
        mustChangePassword: !!res.mustChangePassword,
      });
    } catch {
      C.setAuthState({ authenticated: false, username: '', mustChangePassword: false });
    }
  }

  async function route() {
    const { name, path, sub } = parseHash();
    if (name === 'admin') {
      await ensureAuth();
      current = name;
      currentAdmin = sub;
      currentPath = '';
      renderNav(name);
      global.AdminView.activate(sub);
      return;
    }
    if (name === 'files' && current === 'files' && path === currentPath) return;
    if (current === 'logs' && name !== 'logs') global.LogsView.deactivate();
    current = name;
    currentPath = name === 'files' ? path : '';
    currentAdmin = '';
    renderNav(name);
    if (name === 'files') {
      global.FilesView.activate(path).catch(() => C.showToast(global.I18n.t('toast.loadFail'), 'error'));
    } else {
      global.LogsView.activate();
    }
  }

  function navigate(name, path, sub) {
    let hash;
    if (name === 'files') {
      hash = '#/files' + (path ? '?path=' + encodeURIComponent(path) : '');
    } else if (name === 'admin') {
      hash = '#/admin' + (sub ? '/' + sub : '');
    } else {
      hash = '#/logs';
    }
    if (location.hash === hash) {
      route();
    } else {
      location.hash = hash;
    }
  }

  global.App = { navigate, route };

  function init() {
    C.initCore();
    global.I18n.init();
    global.FilesView.init();
    global.LogsView.init();
    global.AdminView.init();
    window.addEventListener('hashchange', route);
    global.addEventListener('i18n:change', () => {
      if (current === 'files') global.FilesView.activate(currentPath);
      else if (current === 'logs') global.LogsView.activate();
      else if (current === 'admin') global.AdminView.activate(currentAdmin);
    });
    ensureAuth();

    const legacy = new URLSearchParams(location.search).get('path');
    if (legacy && !location.hash) {
      location.replace(location.pathname + '#/files?path=' + encodeURIComponent(legacy));
      return;
    }
    if (!location.hash) location.replace(location.pathname + '#/files');
    else route();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
