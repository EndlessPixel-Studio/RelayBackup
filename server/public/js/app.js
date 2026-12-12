(function (global) {
  'use strict';
  const C = global.Core;
  const $ = C.$;

  let current = null;
  let currentPath = '';

  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [name, query = ''] = raw.split('?');
    const params = new URLSearchParams(query);
    return { name: name === 'logs' ? 'logs' : 'files', path: params.get('path') || '' };
  }

  function renderNav(name) {
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.classList.toggle('active', el.dataset.nav === name);
    });
    $('view-files').hidden = name !== 'files';
    $('view-logs').hidden = name !== 'logs';
    $('searchBox').hidden = name !== 'files';
  }

  function route() {
    const { name, path } = parseHash();
    if (name === 'files' && current === 'files' && path === currentPath) return;
    if (current === 'logs' && name !== 'logs') global.LogsView.deactivate();
    current = name;
    currentPath = name === 'files' ? path : '';
    renderNav(name);
    if (name === 'files') {
      global.FilesView.activate(path).catch(() => C.showToast(global.I18n.t('toast.loadFail'), 'error'));
    } else {
      global.LogsView.activate();
    }
  }

  function navigate(name, path) {
    const targetPath = name === 'files' ? (path || '') : '';
    const hash = name === 'files'
      ? '#/files' + (targetPath ? '?path=' + encodeURIComponent(targetPath) : '')
      : '#/logs';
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
    window.addEventListener('hashchange', route);
    global.addEventListener('i18n:change', () => {
      if (current === 'files') global.FilesView.activate(currentPath);
      else if (current === 'logs') global.LogsView.activate();
    });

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
