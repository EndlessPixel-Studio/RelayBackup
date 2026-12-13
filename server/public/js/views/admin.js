(function (global) {
  'use strict';
  const C = global.Core;
  const $ = C.$;
  const esc = C.esc;
  let current = '';

  function fmt(v) { return C.fmtDate(v); }

  function panel(id) {
    return document.querySelectorAll('.admin-panel').forEach((el) => {
      el.hidden = el.id !== id;
    });
  }

  function resetForms() {
    ['loginError', 'pwError', 'tokenError'].forEach((id) => {
      const el = $(id);
      if (el) { el.textContent = ''; el.classList.remove('error'); }
    });
    const lu = $('loginUser'), lp = $('loginPass');
    if (lu) lu.value = '';
    if (lp) lp.value = '';
    const cp = $('curPass'), np = $('newPass'), np2 = $('newPass2');
    if (cp) cp.value = '';
    if (np) np.value = '';
    if (np2) np2.value = '';
    const tn = $('newTokenName');
    if (tn) tn.value = '';
  }

  function showError(id, text) {
    const el = $(id);
    if (!el) return;
    el.textContent = text;
    el.classList.add('error');
  }

  async function doLogin() {
    const username = ($('loginUser').value || '').trim();
    const password = $('loginPass').value || '';
    if (!username || !password) return showError('loginError', global.I18n.t('admin.login.required'));
    try {
      const res = await global.Api.adminLogin(username, password);
      C.setAuthState({ authenticated: true, username: res.username, mustChangePassword: res.mustChangePassword });
      C.showToast(global.I18n.t('admin.login.success'));
      resetForms();
      if (res.mustChangePassword) global.App.navigate('admin', '', 'password');
      else global.App.navigate('admin', '', 'tokens');
    } catch (err) {
      showError('loginError', err.message || global.I18n.t('admin.login.failed'));
    }
  }

  async function doLogout() {
    try { await global.Api.adminLogout(); } catch {}
    C.setAuthState({ authenticated: false, username: '', mustChangePassword: false });
    global.App.navigate('admin', '', 'login');
    C.showToast(global.I18n.t('admin.logout.success'));
  }

  async function doChangePassword() {
    const currentPassword = $('curPass').value;
    const newPassword = $('newPass').value;
    const confirm = $('newPass2').value;
    if (!newPassword || newPassword.length < 8) return showError('pwError', global.I18n.t('admin.pw.tooShort'));
    if (newPassword !== confirm) return showError('pwError', global.I18n.t('admin.pw.mismatch'));
    try {
      await global.Api.adminPassword(currentPassword, newPassword);
      C.setAuthState({ authenticated: false, mustChangePassword: false, username: '' });
      C.showToast(global.I18n.t('admin.pw.success'));
      resetForms();
      global.App.navigate('admin', '', 'login');
    } catch (err) {
      showError('pwError', err.message || global.I18n.t('admin.pw.failed'));
    }
  }

  function tokenRow(token) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${esc(token.name)}</td>
      <td class="dim">${esc(token.role)}</td>
      <td class="mono">${esc(token.preview)}</td>
      <td class="dim">${fmt(token.createdAt)}</td>
      <td class="dim">${token.lastUsedAt ? fmt(token.lastUsedAt) : '—'}</td>
      <td><button class="icon-btn" data-token-rename="${esc(token.hash)}" data-name="${esc(token.name)}" title="${esc(global.I18n.t('action.rename'))}">${C.ico.edit}</button><button class="icon-btn danger" data-token-del="${esc(token.hash)}" data-name="${esc(token.name)}" title="${esc(global.I18n.t('action.delete'))}">${C.ico.trash}</button></td>
    `;
    return tr;
  }

  function setSkeleton(listId, skeletonId, on) {
    const list = $(listId), skel = $(skeletonId);
    if (!list || !skel) return;
    skel.hidden = !on;
    list.hidden = on;
    if (on) {
      const empty = $(listId === 'tokenList' ? 'tokenEmpty' : 'auditEmpty');
      if (empty) empty.hidden = true;
    }
  }

  async function loadTokens(showInitPlaintext) {
    const tbody = $('tokenList');
    if (!tbody) return;
    tbody.innerHTML = '';
    setSkeleton('tokenList', 'tokenSkeleton', true);
    try {
      const data = await global.Api.adminTokens();
      data.tokens.forEach((token) => tbody.appendChild(tokenRow(token)));
      $('tokenEmpty').hidden = data.tokens.length > 0;
      const box = $('initPlaintextBox');
      if (box) {
        if (showInitPlaintext && data.initPlaintext) {
          box.hidden = false;
          $('initPlaintextValue').textContent = data.initPlaintext;
        } else {
          box.hidden = true;
        }
      }
    } catch (err) {
      C.showToast(err.message || global.I18n.t('admin.token.loadFail'), 'error');
    } finally {
      setSkeleton('tokenList', 'tokenSkeleton', false);
    }
  }

  async function doCreateToken() {
    const name = ($('newTokenName').value || '').trim();
    if (!name) return showError('tokenError', global.I18n.t('admin.token.nameRequired'));
    try {
      const res = await global.Api.adminCreateToken(name, 'client');
      $('newTokenName').value = '';
      const box = $('createdTokenBox');
      box.hidden = false;
      $('createdTokenValue').textContent = res.token;
      $('createdTokenName').textContent = name;
      loadTokens(false);
      C.showToast(global.I18n.t('admin.token.created'));
    } catch (err) {
      showError('tokenError', err.message || global.I18n.t('admin.token.createFail'));
    }
  }

  let pendingToken = null;

  function askRenameToken(hash, name) {
    pendingToken = hash;
    $('adminRenameSub').textContent = global.I18n.t('admin.token.renameSub', { name });
    $('adminRenameInput').value = name;
    C.openModal('adminRenameOverlay');
  }

  async function doRenameToken() {
    const name = ($('adminRenameInput').value || '').trim();
    if (!name) return C.modalMsg('adminRenameOverlay', global.I18n.t('admin.token.nameRequired'), true);
    if (!pendingToken) return;
    try {
      await global.Api.adminRenameToken(pendingToken, name);
      C.closeModal('adminRenameOverlay');
      pendingToken = null;
      loadTokens(false);
      C.showToast(global.I18n.t('admin.token.renamed'));
    } catch (err) {
      C.modalMsg('adminRenameOverlay', err.message, true);
    }
  }

  function askDeleteToken(hash, name) {
    pendingToken = hash;
    $('adminConfirmText').textContent = global.I18n.t('admin.token.deleteConfirm', { name });
    C.openModal('adminConfirmOverlay');
  }

  async function doDeleteToken() {
    if (!pendingToken) return;
    try {
      await global.Api.adminDeleteToken(pendingToken);
      C.closeModal('adminConfirmOverlay');
      pendingToken = null;
      loadTokens(false);
      C.showToast(global.I18n.t('admin.token.deleted'));
    } catch (err) {
      C.modalMsg('adminConfirmOverlay', err.message, true);
    }
  }

  async function loadAudit() {
    const tbody = $('auditList');
    if (!tbody) return;
    tbody.innerHTML = '';
    setSkeleton('auditList', 'auditSkeleton', true);
    try {
      const data = await global.Api.adminAudit(100, 0);
      data.entries.forEach((entry) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="dim">${fmt(entry.at)}</td>
          <td>${esc(entry.actor)}</td>
          <td><span class="badge">${esc(entry.action)}</span></td>
          <td class="dim">${esc(entry.ip)}</td>
          <td>${esc(entry.detail)}</td>
        `;
        tbody.appendChild(tr);
      });
      $('auditEmpty').hidden = data.entries.length > 0;
    } catch (err) {
      C.showToast(err.message, 'error');
    } finally {
      setSkeleton('auditList', 'auditSkeleton', false);
    }
  }

  async function doGc() {
    try {
      const res = await global.Api.adminGc();
      C.showToast(global.I18n.t('admin.gc.done', { n: res.removed }));
      loadAudit();
    } catch (err) {
      C.showToast(err.message, 'error');
    }
  }

  function activate(sub) {
    current = sub || 'login';
    resetForms();
    const state = C.getAuthState();

    if (current === 'login') {
      panel('adminLogin');
      if (state.authenticated) global.App.navigate('admin', '', 'tokens');
      return;
    }
    if (!state.authenticated) {
      global.App.navigate('admin', '', 'login');
      return;
    }
    if (state.mustChangePassword && current !== 'password') {
      global.App.navigate('admin', '', 'password');
      return;
    }
    if (!state.mustChangePassword && current === 'password') {
      global.App.navigate('admin', '', 'tokens');
      return;
    }

    if (current === 'password') panel('adminPassword');
    else if (current === 'tokens') { panel('adminTokens'); loadTokens(true); }
    else if (current === 'audit') { panel('adminAudit'); loadAudit(); }
  }

  function init() {
    const loginBtn = $('loginSubmit');
    if (loginBtn) loginBtn.addEventListener('click', doLogin);
    const lp = $('loginPass');
    if (lp) lp.addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin(); });
    const logoutBtn = $('adminLogout');
    if (logoutBtn) logoutBtn.addEventListener('click', doLogout);
    const pwBtn = $('pwSubmit');
    if (pwBtn) pwBtn.addEventListener('click', doChangePassword);
    const ctBtn = $('createTokenBtn');
    if (ctBtn) ctBtn.addEventListener('click', doCreateToken);
    const copyCreated = $('copyCreatedToken');
    if (copyCreated) copyCreated.addEventListener('click', () => {
      navigator.clipboard.writeText($('createdTokenValue').textContent).then(() => C.showToast(global.I18n.t('admin.token.copied')));
    });
    const list = $('tokenList');
    if (list) list.addEventListener('click', (e) => {
      const rename = e.target.closest('[data-token-rename]');
      if (rename) return askRenameToken(rename.dataset.tokenRename, rename.dataset.name);
      const del = e.target.closest('[data-token-del]');
      if (del) return askDeleteToken(del.dataset.tokenDel, del.dataset.name);
    });
    const renameConfirm = $('adminRenameConfirm');
    if (renameConfirm) renameConfirm.addEventListener('click', doRenameToken);
    const renameInput = $('adminRenameInput');
    if (renameInput) renameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') doRenameToken(); });
    const delConfirm = $('adminConfirmDelete');
    if (delConfirm) delConfirm.addEventListener('click', doDeleteToken);
    const gcBtn = $('gcBtn');
    if (gcBtn) gcBtn.addEventListener('click', doGc);
  }

  global.AdminView = { init, activate, get current() { return current; } };
})(window);
