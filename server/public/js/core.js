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

  // extension -> semantic type i18n key; unknown types fall back to "<EXT> File"
  const FILE_KINDS = {
    // documents
    txt: 'kind.text', md: 'kind.text', rtf: 'kind.text', doc: 'kind.document', docx: 'kind.document',
    odt: 'kind.document', pdf: 'kind.pdf', xls: 'kind.spreadsheet', xlsx: 'kind.spreadsheet',
    ods: 'kind.spreadsheet', csv: 'kind.spreadsheet', ppt: 'kind.presentation', pptx: 'kind.presentation',
    // programming / source
    py: 'kind.python', js: 'kind.javascript', ts: 'kind.javascript', jsx: 'kind.javascript', tsx: 'kind.javascript',
    java: 'kind.java', c: 'kind.c', h: 'kind.c', cpp: 'kind.cpp', hpp: 'kind.cpp', cs: 'kind.csharp',
    go: 'kind.go', rs: 'kind.rust', php: 'kind.php', rb: 'kind.ruby', sh: 'kind.shell', bash: 'kind.shell',
    ps1: 'kind.shell', bat: 'kind.shell', cmd: 'kind.shell', sql: 'kind.sql', html: 'kind.markup',
    htm: 'kind.markup', css: 'kind.markup', scss: 'kind.markup', less: 'kind.markup', xml: 'kind.markup',
    json: 'kind.data', yaml: 'kind.data', yml: 'kind.data', toml: 'kind.data', ini: 'kind.data',
    conf: 'kind.data', properties: 'kind.data', log: 'kind.log',
    // images
    png: 'kind.image', jpg: 'kind.image', jpeg: 'kind.image', gif: 'kind.image', bmp: 'kind.image',
    webp: 'kind.image', svg: 'kind.image', ico: 'kind.image', tif: 'kind.image', tiff: 'kind.image',
    psd: 'kind.image', raw: 'kind.image',
    // audio / video
    mp3: 'kind.audio', wav: 'kind.audio', flac: 'kind.audio', aac: 'kind.audio', ogg: 'kind.audio', m4a: 'kind.audio',
    mp4: 'kind.video', mkv: 'kind.video', avi: 'kind.video', mov: 'kind.video', webm: 'kind.video', flv: 'kind.video', wmv: 'kind.video',
    // archive
    zip: 'kind.archive', rar: 'kind.archive', '7z': 'kind.archive', tar: 'kind.archive', gz: 'kind.archive',
    bz2: 'kind.archive', xz: 'kind.archive', iso: 'kind.disk',
    // database / game data
    db: 'kind.database', sqlite: 'kind.database', db3: 'kind.database', mdb: 'kind.database',
    dat: 'kind.gamedata', mca: 'kind.gamedata', nbt: 'kind.gamedata', dat_old: 'kind.gamedata',
    // font / executable
    ttf: 'kind.font', otf: 'kind.font', woff: 'kind.font', woff2: 'kind.font',
    exe: 'kind.executable', msi: 'kind.executable', dll: 'kind.library', so: 'kind.library', jar: 'kind.executable',
  };

  function fileType(name) {
    const i = String(name || '').lastIndexOf('.');
    const e = i > 0 ? name.slice(i + 1).toLowerCase() : '';
    if (e && FILE_KINDS[e]) return { key: FILE_KINDS[e], ext: e.toUpperCase() };
    return { key: null, ext: e ? e.toUpperCase() : '' };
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
    $, ico, esc, fmtSize, fmtDate, ext, fileType, getToken, saveToken, headers,
    showToast, modalMsg, openModal, closeModal, initCore,
    setAuthState, getAuthState,
  };
})(window);
