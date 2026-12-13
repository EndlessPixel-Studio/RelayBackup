(function (global) {
  'use strict';
  const C = global.Core;
  const Api = global.Api;
  const t = global.I18n.t;
  const { $, ico, esc, fmtSize, fmtDate, ext, showToast, modalMsg, openModal, closeModal, loadTabs, saveTabs, headers } = C;

  const PAGE_SIZE = 50;
  let currentPath = '';
  let tabs = loadTabs();
  let currentPage = 1;
  let fileTotal = 0;
  let loadingFiles = false;
  let lastFolders = [];
  let lastFiles = [];
  let searchTerm = '';
  let sortKey = 'id';
  let sortOrder = 'desc';
  let selected = new Set();
  let selectedFile = null;
  let confirmAction = null;
  let versionsFileId = null;
  let versionsName = '';
  let renameTarget = null;
  let moveTarget = null;
  let moveSelectedPath = '';
  let statsLoaded = false;

  function renderTabs() {
    const box = $('tabs');
    if (!box) return;
    box.innerHTML = '';
    for (const p of tabs) {
      const tab = document.createElement('div');
      tab.className = 'tab' + (p === currentPath ? ' active' : '');
      const label = p === '' ? t('allFiles') : p.split('/').filter(Boolean).pop();
      tab.title = p || t('allFiles');
      tab.innerHTML = `${ico.folder}<span>${esc(label)}</span><button class="tab-close" title="${t('tab.close')}">${ico.close}</button>`;
      tab.addEventListener('click', (e) => {
        if (e.target.closest('.tab-close')) {
          e.stopPropagation();
          tabs = tabs.filter((x) => x !== p);
          saveTabs(tabs);
          renderTabs();
          return;
        }
        global.App.navigate('files', p);
      });
      box.appendChild(tab);
    }
    const add = document.createElement('button');
    add.className = 'tab-add';
    add.title = t('tab.pin');
    add.innerHTML = ico.plus;
    add.addEventListener('click', () => {
      if (!tabs.includes(currentPath)) { tabs.push(currentPath); saveTabs(tabs); }
      renderTabs();
    });
    box.appendChild(add);
  }

  function renderCrumbs() {
    const box = $('crumbs');
    box.innerHTML = '';
    const root = document.createElement('a');
    root.textContent = t('allFiles');
    if (currentPath === '') root.className = 'cur';
    else root.addEventListener('click', () => global.App.navigate('files', ''));
    box.appendChild(root);
    let built = '';
    const segments = currentPath.split('/').filter(Boolean);
    segments.forEach((name, index) => {
      built += '/' + name;
      const sep = document.createElement('span');
      sep.className = 'sep';
      sep.textContent = '/';
      box.appendChild(sep);
      if (index === segments.length - 1) {
        const cur = document.createElement('span');
        cur.className = 'cur';
        cur.textContent = name;
        box.appendChild(cur);
      } else {
        const link = document.createElement('a');
        link.textContent = name;
        const target = built;
        link.addEventListener('click', () => global.App.navigate('files', target));
        box.appendChild(link);
      }
    });
  }

  function renderSortIndicators() {
    document.querySelectorAll('th[data-sort]').forEach((th) => {
      const ind = th.querySelector('.sort-ind');
      if (!ind) return;
      ind.textContent = th.dataset.sort === sortKey ? (sortOrder === 'asc' ? '▲' : '▼') : '';
    });
  }

  function sortFolders(folders) {
    const factor = sortOrder === 'asc' ? 1 : -1;
    const key = sortKey === 'size' ? 'size' : sortKey === 'created_at' ? 'created_at' : 'name';
    return folders.slice().sort((a, b) => {
      let av = a[key], bv = b[key];
      if (key === 'name') {
        av = String(av || '').toLowerCase();
        bv = String(bv || '').toLowerCase();
        return av < bv ? -factor : av > bv ? factor : 0;
      }
      return ((av || 0) < (bv || 0) ? -factor : (av || 0) > (bv || 0) ? factor : 0);
    });
  }

  function renderList() {
    const tbody = $('list');
    tbody.innerHTML = '';
    const kw = searchTerm.toLowerCase();
    const hit = (name) => !kw || String(name).toLowerCase().includes(kw);
    renderSortIndicators();

    const childFolders = sortFolders(lastFolders.filter((f) => {
      const parent = f.path.slice(0, f.path.lastIndexOf('/'));
      return parent === currentPath && hit(f.name);
    }));
    for (const f of childFolders) {
      const tr = document.createElement('tr');
      tr.className = 'folder-row';
      tr.innerHTML = `
        <td class="check write-action"><input type="checkbox" class="row-check" data-kind="folder" data-id="${f.id}" data-name="${esc(f.name)}"></td>
        <td class="name"><a data-enter="${esc(f.path)}" role="button" tabindex="0">${ico.folder}<span>${esc(f.name)}</span></a></td>
        <td class="col-type"><span class="type-tag">${t('folder')}</span></td>
        <td class="col-sha hash">—</td>
        <td>${fmtSize(f.size || 0)}</td>
        <td class="dim col-time">${fmtDate(f.created_at)}</td>
        <td class="actions">
          <button class="icon-btn write-action" data-ren-folder="${f.id}" data-name="${esc(f.name)}" title="${t('action.renameFolder')}">${ico.edit}</button>
          <button class="icon-btn danger write-action" data-del-folder="${f.id}" data-name="${esc(f.name)}" title="${t('action.deleteFolder')}">${ico.trash}</button>
        </td>
      `;
      tbody.appendChild(tr);
    }

    for (const f of lastFiles) {
      if (!hit(f.name)) continue;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="check write-action"><input type="checkbox" class="row-check" data-kind="file" data-id="${f.id}" data-name="${esc(f.name)}"></td>
        <td class="name"><a href="/files/${encodeURIComponent(f.stored_name)}" download="${esc(f.name)}">${ico.file}<span>${esc(f.name)}</span></a>${f.versions > 1 ? `<span class="badge">v${f.version}/${f.versions}</span>` : ''}</td>
        <td class="col-type"><span class="type-tag">${esc(ext(f.name, t('type.file')))}</span></td>
        <td class="col-sha hash" title="${esc(f.hash)}">${esc(f.hash ? f.hash.slice(0, 12) : '—')}…</td>
        <td>${fmtSize(f.size)}</td>
        <td class="dim col-time">${fmtDate(f.created_at)}</td>
        <td class="actions">
          <a class="icon-btn" href="/files/${encodeURIComponent(f.stored_name)}" download="${esc(f.name)}" title="${t('action.download')}">${ico.download}</a>
          <button class="icon-btn" data-versions="${f.id}" data-name="${esc(f.name)}" title="${t('action.versions')}">${ico.history}</button>
          <button class="icon-btn write-action" data-ren-file="${f.id}" data-name="${esc(f.name)}" title="${t('action.renameFile')}">${ico.edit}</button>
          <button class="icon-btn write-action" data-move-file="${f.id}" data-name="${esc(f.name)}" title="${t('action.moveFile')}">${ico.move}</button>
          <button class="icon-btn danger write-action" data-id="${f.id}" data-name="${esc(f.name)}" title="${t('action.deleteFile')}">${ico.trash}</button>
        </td>
      `;
      tbody.appendChild(tr);
    }

    tbody.querySelectorAll('.row-check').forEach((box) => {
      box.checked = selected.has(box.dataset.kind + ':' + box.dataset.id);
    });
    $('empty').hidden = tbody.children.length > 0;
    $('count').textContent = tbody.children.length ? t('count.items', { n: tbody.children.length }) : '';
    $('bulkDelete').hidden = selected.size === 0;
    $('bulkDelete').textContent = t('delete.selected', { n: selected.size });
    $('selectAll').checked = tbody.children.length > 0 && [...tbody.querySelectorAll('.row-check')].every((b) => b.checked);
  }

  function updatePager() {
    const pages = Math.max(1, Math.ceil(fileTotal / PAGE_SIZE));
    $('pager').hidden = fileTotal === 0;
    $('pageInfo').textContent = t('pager.files', { page: currentPage, pages, total: fileTotal });
    const box = $('pageButtons');
    box.innerHTML = '';
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(pages, currentPage + 2);
    for (let p = start; p <= end; p++) {
      const btn = document.createElement('button');
      btn.className = 'pg' + (p === currentPage ? ' active' : '');
      btn.textContent = p;
      btn.addEventListener('click', () => gotoPage(p));
      box.appendChild(btn);
    }
    $('pageFirst').disabled = currentPage <= 1;
    $('pagePrev').disabled = currentPage <= 1;
    $('pageNext').disabled = currentPage >= pages;
    $('pageLast').disabled = currentPage >= pages;
  }

  async function gotoPage(page) {
    const pages = Math.max(1, Math.ceil(fileTotal / PAGE_SIZE));
    const target = Math.min(Math.max(page, 1), pages);
    if (target === currentPage || loadingFiles) return;
    currentPage = target;
    selected.clear();
    await load();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setSkeleton(on) {
    $('listSkeleton').hidden = !on;
    $('list').hidden = on;
    if (on) {
      $('empty').hidden = true;
      $('pager').hidden = true;
    }
  }

  async function load() {
    loadingFiles = true;
    setSkeleton(true);
    try {
      const [folders, page] = await Promise.all([
        Api.listFolders(currentPath),
        Api.listFiles(currentPath, currentPage, PAGE_SIZE, sortKey, sortOrder),
      ]);
      lastFolders = folders;
      lastFiles = page.files || [];
      fileTotal = page.total || 0;
      setSkeleton(false);
      renderList();
      updatePager();
    } catch (err) {
      setSkeleton(false);
      throw err;
    } finally {
      loadingFiles = false;
    }
  }

  async function loadStats() {
    try {
      const data = await Api.stats();
      $('statTotal').textContent = fmtSize(data.totalSize);
      $('statDb').textContent = fmtSize(data.dbSize);
      $('statFiles').textContent = data.fileCount;
    } catch {
      $('statTotal').textContent = '—';
      $('statDb').textContent = '—';
      $('statFiles').textContent = '—';
    }
  }

  async function refresh() {
    renderCrumbs();
    $('uploadTarget').textContent = currentPath || t('allFiles');
    await Promise.all([load(), loadStats()]);
  }

  async function openVersions(id, name) {
    versionsFileId = id;
    versionsName = name;
    $('versionsTitle').textContent = t('versions.title', { name });
    $('versionsList').innerHTML = '';
    openModal('versionsOverlay');
    await loadVersions(id);
  }

  async function loadVersions(id) {
    modalMsg('versionsOverlay', t('versions.loading'));
    try {
      const versions = await Api.versions(id);
      modalMsg('versionsOverlay', '');
      $('versionsList').innerHTML = '';
      for (const v of versions) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${v.version === versions[0].version ? `<span class="badge">${t('versions.current', { n: v.version })}</span>` : 'v' + v.version}${v.deleted_at ? `<span class="badge">${t('versions.deleted')}</span>` : ''}</td>
          <td>${fmtSize(v.size)}</td>
          <td class="hash" title="${esc(v.hash)}">${esc(v.hash.slice(0, 12))}…</td>
          <td class="dim">${fmtDate(v.created_at)}${v.retained_until ? `<br><span class="dim" style="font-size:11px">${t('versions.retainUntil', { date: fmtDate(v.retained_until) })}</span>` : ''}</td>
          <td class="actions">${v.deleted_at
            ? `<span class="dim" style="font-size:12px">${t('versions.deletedLabel')}</span>`
            : `<a class="icon-btn" href="/files/${v.hash}" download="${esc(versionsName)}" title="${t('versions.download')}">${ico.download}</a>
               <button class="icon-btn danger write-action" data-del-version="${v.id}" data-version="${v.version}" title="${t('versions.delete')}" ${versions.length <= 1 ? 'disabled' : ''}>${ico.trash}</button>`
          }</td>
        `;
        $('versionsList').appendChild(tr);
      }
    } catch (err) {
      modalMsg('versionsOverlay', t('versions.loadFail', { err: err.message }), true);
    }
  }

  function askDeleteVersion(versionId, versionNo) {
    confirmAction = async () => {
      try {
        const data = await Api.deleteVersion(versionId);
        showToast(t('toast.versionDeleted', { n: versionNo, name: data.name, n2: data.remaining, days: data.retained_days }));
        closeModal('confirmOverlay');
        versionsFileId = data.fileId;
        loadVersions(data.fileId);
        refresh();
      } catch (err) {
        modalMsg('confirmOverlay', err.message, true);
      }
    };
    $('confirmTitle').textContent = t('delete.version.title');
    $('confirmText').textContent = t('delete.version.text', { name: versionsName, n: versionNo });
    openModal('confirmOverlay');
  }

  function askRename(type, id, name) {
    renameTarget = { type, id };
    $('renameTitle').textContent = t(type === 'folder' ? 'rename.title.folder' : 'rename.title.file');
    $('renameSub').textContent = type === 'folder'
      ? t('rename.sub.folder')
      : t('rename.sub.file');
    $('renameInput').value = name;
    openModal('renameOverlay');
  }

  async function doRename() {
    if (!renameTarget) return;
    const name = $('renameInput').value.trim();
    if (!name) return modalMsg('renameOverlay', t('rename.empty'), true);
    try {
      const data = await Api.rename(renameTarget.type, renameTarget.id, name, currentPath);
      closeModal('renameOverlay');
      const renamedType = renameTarget.type;
      showToast(t(renamedType === 'folder' ? 'rename.toast.folder' : 'rename.toast.file', { path: data.path, name: data.name }));
      renameTarget = null;
      refresh();
    } catch (err) {
      modalMsg('renameOverlay', err.message, true);
    }
  }

  function folderNode(folder, depth) {
    const wrap = document.createElement('div');
    wrap.className = 'folder-node-wrap';
    const node = document.createElement('div');
    node.className = 'folder-node';
    node.dataset.path = folder.path;
    node.style.paddingLeft = (8 + depth * 16) + 'px';
    node.innerHTML = `
      <button class="folder-toggle" type="button" aria-label="${esc(t('move.expand'))}">▸</button>
      <span class="folder-node-ico">${ico.folder}</span>
      <span class="folder-node-name">${esc(folder.name)}</span>
    `;
    const children = document.createElement('div');
    children.className = 'folder-children';
    children.hidden = true;
    wrap.appendChild(node);
    wrap.appendChild(children);
    return { wrap, node, children };
  }

  async function loadFolderChildren(container, parentPath) {
    try {
      const folders = await Api.listFolders(parentPath);
      container.innerHTML = '';
      folders.forEach((folder) => {
        const { wrap, node, children } = folderNode(folder, 0);
        node.addEventListener('click', (e) => {
          if (!e.target.closest('.folder-toggle')) {
            selectMoveTarget(folder.path, node);
          }
        });
        const toggle = node.querySelector('.folder-toggle');
        let loaded = false;
        toggle.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (children.hidden) {
            if (!loaded) {
              toggle.textContent = '…';
              await loadFolderChildren(children, folder.path);
              loaded = true;
            }
            children.hidden = false;
            toggle.textContent = '▾';
          } else {
            children.hidden = true;
            toggle.textContent = '▸';
          }
        });
        container.appendChild(wrap);
      });
    } catch (err) {
      modalMsg('moveOverlay', err.message || t('move.loadFail'), true);
    }
  }

  function selectMoveTarget(path, node) {
    moveSelectedPath = path;
    document.querySelectorAll('#folderTree .folder-node.selected').forEach((el) => el.classList.remove('selected'));
    (node || document.querySelector('#folderTree .folder-node.root')).classList.add('selected');
  }

  async function askMove(id, name) {
    moveTarget = { id, name };
    $('moveSub').textContent = t('move.sub', { name });
    modalMsg('moveOverlay', '');
    selectMoveTarget('', document.querySelector('#folderTree .folder-node.root'));
    const root = $('folderTreeRoot');
    root.innerHTML = '';
    openModal('moveOverlay');
    await loadFolderChildren(root, '');
  }

  async function doMove() {
    if (!moveTarget) return;
    const btn = $('doMove');
    btn.disabled = true;
    try {
      const data = await Api.rename('file', moveTarget.id, moveTarget.name, moveSelectedPath);
      closeModal('moveOverlay');
      showToast(t('move.success', { name: moveTarget.name, path: data.folder_path || '/' }));
      moveTarget = null;
      refresh();
    } catch (err) {
      modalMsg('moveOverlay', err.message || t('move.fail'), true);
    } finally {
      btn.disabled = false;
    }
  }

  function askDeleteFile(id, name) {
    confirmAction = async () => {
      try {
        const data = await Api.deleteFile(id);
        showToast(t('toast.fileDeleted', { name: data.name, n: data.versions, days: data.retained_days }));
        closeModal('confirmOverlay');
        refresh();
      } catch (err) { modalMsg('confirmOverlay', err.message, true); }
    };
    $('confirmTitle').textContent = t('delete.file.title');
    $('confirmText').textContent = t('delete.file.text', { name });
    openModal('confirmOverlay');
  }

  function askDeleteFolder(id, name) {
    confirmAction = async () => {
      try {
        const data = await Api.deleteFolder(id);
        showToast(t('toast.folderDeleted', { name, n: data.files, days: data.retained_days }));
        closeModal('confirmOverlay');
        const deletedPath = data.path || '';
        if (currentPath === deletedPath || currentPath.startsWith(deletedPath + '/')) global.App.navigate('files', '');
        else refresh();
      } catch (err) { modalMsg('confirmOverlay', err.message, true); }
    };
    $('confirmTitle').textContent = t('delete.folder.title');
    $('confirmText').textContent = t('delete.folder.text', { name });
    openModal('confirmOverlay');
  }

  function askBulkDelete() {
    const files = [...selected].filter((x) => x.startsWith('file:'));
    const folders = [...selected].filter((x) => x.startsWith('folder:'));
    confirmAction = async () => {
      let okFiles = 0, okFolders = 0;
      for (const item of files) { try { await Api.deleteFile(item.slice(5)); okFiles++; } catch {} }
      for (const item of folders) { try { await Api.deleteFolder(item.slice(7)); okFolders++; } catch {} }
      selected.clear();
      closeModal('confirmOverlay');
      showToast(t('toast.bulkDeleted', { files: okFiles, folders: okFolders }));
      refresh();
    };
    $('confirmTitle').textContent = t('delete.bulk.title');
    $('confirmText').textContent = t('delete.bulk.text', { files: files.length, folders: folders.length });
    openModal('confirmOverlay');
  }

  async function createFolder() {
    const name = $('newFolder').value.trim();
    if (!name) return modalMsg('folderOverlay', t('folder.empty'), true);
    try {
      const data = await Api.createFolder(name, currentPath);
      $('newFolder').value = '';
      closeModal('folderOverlay');
      const detail = data.created > 1 ? t('folder.levels', { n: data.created }) : '';
      const reused = data.reused ? t('folder.reused', { n: data.reused }) : '';
      showToast(t('folder.created', { path: data.path }) + detail + reused);
      global.App.navigate('files', data.path);
    } catch (err) { modalMsg('folderOverlay', err.message, true); }
  }

  function init() {
    $('confirmDelete').addEventListener('click', async () => {
      if (!confirmAction) return;
      const action = confirmAction;
      confirmAction = null;
      await action();
    });
    $('doRename').addEventListener('click', doRename);
    $('renameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') doRename(); });
    $('createFolder').addEventListener('click', createFolder);
    $('newFolder').addEventListener('keydown', (e) => { if (e.key === 'Enter') createFolder(); });

    $('refreshBtn').addEventListener('click', () => refresh().catch(() => showToast(t('toast.refreshFail'), 'error')));
    $('openUpload').addEventListener('click', () => {
      selectedFile = null;
      $('file').value = '';
      $('filePick').textContent = t('upload.pick');
      $('filePick').classList.remove('has-file');
      openModal('uploadOverlay');
    });
    $('openFolder').addEventListener('click', () => { $('newFolder').value = ''; openModal('folderOverlay'); });
    $('file').addEventListener('change', () => {
      selectedFile = $('file').files[0];
      $('filePick').textContent = selectedFile ? selectedFile.name : t('upload.pick');
      $('filePick').classList.toggle('has-file', !!selectedFile);
    });
    $('upload').addEventListener('click', async () => {
      if (!selectedFile) return modalMsg('uploadOverlay', t('upload.noFile'), true);
      $('upload').disabled = true;
      modalMsg('uploadOverlay', t('upload.uploading'));
      try {
        const data = await Api.upload(selectedFile, currentPath);
        if (data.duplicate) showToast(t('upload.duplicate', { name: data.name, n: data.version }));
        else if (data.restored) showToast(t('upload.restored', { name: data.name, n: data.version }));
        else showToast(t('upload.success', { name: data.name, n: data.version }) + (data.removed ? t('upload.removed', { n: data.removed }) : ''));
        closeModal('uploadOverlay');
        refresh();
      } catch (err) { modalMsg('uploadOverlay', err.message, true); }
      finally { $('upload').disabled = false; }
    });

    document.querySelectorAll('th[data-sort]').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.sort;
        if (sortKey === key) sortOrder = sortOrder === 'asc' ? 'desc' : 'asc';
        else { sortKey = key; sortOrder = key === 'name' ? 'asc' : 'desc'; }
        currentPage = 1;
        load().catch(() => C.showToast(t('toast.sortFail'), 'error'));
      });
    });
    $('search').addEventListener('input', (e) => { searchTerm = e.target.value.trim(); renderList(); });
    $('selectAll').addEventListener('change', (e) => {
      const boxes = [...$('list').querySelectorAll('.row-check')];
      for (const box of boxes) {
        const key = box.dataset.kind + ':' + box.dataset.id;
        if (e.target.checked) selected.add(key); else selected.delete(key);
      }
      renderList();
    });
    $('bulkDelete').addEventListener('click', askBulkDelete);

    $('list').addEventListener('change', (e) => {
      const box = e.target.closest('.row-check');
      if (!box) return;
      const key = box.dataset.kind + ':' + box.dataset.id;
      if (box.checked) selected.add(key); else selected.delete(key);
      renderList();
    });
    $('list').addEventListener('click', (e) => {
      const renFolder = e.target.closest('button[data-ren-folder]');
      if (renFolder) return askRename('folder', renFolder.dataset.renFolder, renFolder.dataset.name);
      const renFile = e.target.closest('button[data-ren-file]');
      if (renFile) return askRename('file', renFile.dataset.renFile, renFile.dataset.name);
      const moveFile = e.target.closest('button[data-move-file]');
      if (moveFile) return askMove(moveFile.dataset.moveFile, moveFile.dataset.name);
      const delFolder = e.target.closest('button[data-del-folder]');
      if (delFolder) return askDeleteFolder(delFolder.dataset.delFolder, delFolder.dataset.name);
      const versions = e.target.closest('button[data-versions]');
      if (versions) return openVersions(versions.dataset.versions, versions.dataset.name);
      const del = e.target.closest('button[data-id]');
      if (del) return askDeleteFile(del.dataset.id, del.dataset.name);
      const row = e.target.closest('tr.folder-row');
      if (row && !e.target.closest('input, button')) {
        e.preventDefault();
        global.App.navigate('files', row.querySelector('a[data-enter]').dataset.enter);
      }
    });
    $('versionsList').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-del-version]');
      if (btn) askDeleteVersion(btn.dataset.delVersion, btn.dataset.version);
    });

    $('doMove').addEventListener('click', doMove);
    const rootNode = document.querySelector('#folderTree .folder-node.root');
    if (rootNode) rootNode.addEventListener('click', () => selectMoveTarget('', rootNode));

    $('pageFirst').addEventListener('click', () => gotoPage(1));
    $('pagePrev').addEventListener('click', () => gotoPage(currentPage - 1));
    $('pageNext').addEventListener('click', () => gotoPage(currentPage + 1));
    $('pageLast').addEventListener('click', () => gotoPage(Math.ceil(fileTotal / PAGE_SIZE)));
  }

  function activate(path) {
    currentPath = path || '';
    currentPage = 1;
    selected.clear();
    renderTabs();
    return refresh();
  }

  global.FilesView = { init, activate };
})(window);
