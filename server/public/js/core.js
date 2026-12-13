(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const ico = {
    folder: '<svg class="ico-folder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    file: '<svg class="ico-file" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l4 2"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M9 7V4h6v3m-8 0l1 13h8l1-13"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    move: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v2M3 7v10a2 2 0 0 0 2 2h6M14 13l4 4m0 0l4-4m-4 4V9"/></svg>',
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }
  function fmtSize(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    if (n >= 1024 * 1024 * 1024) return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
    return (n / 1024 / 1024).toFixed(1) + ' MB';
  }
  function fmtDate(v) { return String(v || '').replace('T', ' ').slice(0, 19); }
  function ext(name, suffix) {
    const label = suffix === undefined
      ? (global.I18n ? global.I18n.t('type.file') : '')
      : suffix;
    const i = name.lastIndexOf('.');
    return i > 0 ? name.slice(i + 1).toUpperCase() + ' ' + label : label;
  }
  function getToken() { try { return localStorage.getItem('token') || ''; } catch { return ''; } }
  function saveToken(v) { try { localStorage.setItem('token', v.trim()); } catch {} }
  function headers() {
    const h = {};
    const t = getToken();
    if (t) h['X-Token'] = t;
    return h;
  }

  function showToast(text, type = 'ok') {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = text;
    $('toasts').appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 3200);
  }
  function modalMsg(id, text, isError = false) {
    const el = document.querySelector(`[data-msg="${id}"]`);
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('error', isError);
  }
  function openModal(id) {
    document.querySelectorAll('.token-input').forEach((el) => { el.value = getToken(); });
    modalMsg(id, '');
    const overlay = $(id);
    overlay.classList.add('open');
    const focusable = overlay.querySelector('input:not([type="hidden"])');
    if (focusable) setTimeout(() => focusable.focus(), 0);
  }
  function closeModal(id) { $(id).classList.remove('open'); }

  function loadTabs() {
    try {
      const saved = JSON.parse(localStorage.getItem('backupTabs'));
      if (Array.isArray(saved)) return saved.filter((p) => typeof p === 'string');
    } catch {}
    return [''];
  }
  function saveTabs(tabs) {
    try { localStorage.setItem('backupTabs', JSON.stringify(tabs)); } catch {}
  }

  function getTheme() {
    try { return localStorage.getItem('relaybackup.theme') || 'auto'; } catch { return 'auto'; }
  }
  function applyTheme(theme) {
    const resolved = theme === 'auto'
      ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      : theme;
    document.documentElement.setAttribute('data-theme', resolved);
    try { localStorage.setItem('relaybackup.theme', theme); } catch {}
  }
  function initTheme() {
    applyTheme(getTheme());
    const btn = $('themeToggle');
    if (btn) btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'light' ? 'dark' : 'light');
    });
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
        if (getTheme() === 'auto') applyTheme('auto');
      });
    }
  }

  function initCore() {
    initTheme();
    document.querySelectorAll('[data-close]').forEach((el) => {
      el.addEventListener('click', () => closeModal(el.dataset.close));
    });
    document.querySelectorAll('.overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(overlay.id); });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') document.querySelectorAll('.overlay.open').forEach((o) => closeModal(o.id));
    });
    document.querySelectorAll('.token-input').forEach((el) => {
      el.addEventListener('input', () => {
        saveToken(el.value);
        document.querySelectorAll('.token-input').forEach((other) => { if (other !== el) other.value = el.value; });
      });
    });
  }

  let authState = { authenticated: false, username: '', mustChangePassword: false, checked: false };
  function setAuthState(next) {
    authState = { ...authState, ...next, checked: true };
    document.body.classList.toggle('can-write', authState.authenticated && !authState.mustChangePassword);
    document.querySelectorAll('[data-auth="write"]').forEach((el) => {
      el.hidden = !(authState.authenticated && !authState.mustChangePassword);
    });
    document.querySelectorAll('[data-auth="logged-in"]').forEach((el) => {
      el.hidden = !authState.authenticated;
    });
    document.querySelectorAll('[data-auth="logged-out"]').forEach((el) => {
      el.hidden = authState.authenticated;
    });
    const user = $('authUser');
    if (user) user.textContent = authState.username || '';
  }
  function getAuthState() { return authState; }

  global.Core = {
    $, ico, esc, fmtSize, fmtDate, ext, getToken, saveToken, headers,
    showToast, modalMsg, openModal, closeModal, loadTabs, saveTabs, initCore,
    setAuthState, getAuthState,
  };
})(window);
