(function (global) {
  'use strict';
  const C = global.Core;
  const Api = global.Api;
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
  let statsLoaded = false;

  function renderTabs() {
    const box = $('tabs');
    if (!box) return;
    box.innerHTML = '';
    for (const p of tabs) {
      const tab = document.createElement('div');
      tab.className = 'tab' + (p === currentPath ? ' active' : '');
      const label = p === '' ? '全部文件' : p.split('/').filter(Boolean).pop();
      tab.title = p || '全部文件';
      tab.innerHTML = `${ico.folder}<span>${esc(label)}</span><button class="tab-close" title="关闭标签">${ico.close}</button>`;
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
    add.title = '把当前目录固定为标签';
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
    root.textContent = '全部文件';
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
        <td class="check"><input type="checkbox" class="row-check" data-kind="folder" data-id="${f.id}" data-name="${esc(f.name)}"></td>
        <td class="name"><a data-enter="${esc(f.path)}" role="button" tabindex="0">${ico.folder}<span>${esc(f.name)}</span></a></td>
        <td><span class="type-tag">文件夹</span></td>
        <td>${fmtSize(f.size || 0)}</td>
        <td class="dim">${fmtDate(f.created_at)}</td>
        <td class="actions">
          <button class="icon-btn" data-ren-folder="${f.id}" data-name="${esc(f.name)}" title="重命名文件夹">${ico.edit}</button>
          <button class="icon-btn danger" data-del-folder="${f.id}" data-name="${esc(f.name)}" title="删除文件夹">${ico.trash}</button>
        </td>
      `;
      tbody.appendChild(tr);
    }

    for (const f of lastFiles) {
      if (!hit(f.name)) continue;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="check"><input type="checkbox" class="row-check" data-kind="file" data-id="${f.id}" data-name="${esc(f.name)}"></td>
        <td class="name"><a href="/files/${encodeURIComponent(f.stored_name)}" download="${esc(f.name)}">${ico.file}<span>${esc(f.name)}</span></a>${f.versions > 1 ? `<span class="badge">v${f.version}/${f.versions}</span>` : ''}</td>
        <td><span class="type-tag">${esc(ext(f.name))}</span></td>
        <td>${fmtSize(f.size)}</td>
        <td class="dim">${fmtDate(f.created_at)}</td>
        <td class="actions">
          <a class="icon-btn" href="/files/${encodeURIComponent(f.stored_name)}" download="${esc(f.name)}" title="下载">${ico.download}</a>
          <button class="icon-btn" data-versions="${f.id}" data-name="${esc(f.name)}" title="历史版本">${ico.history}</button>
          <button class="icon-btn" data-ren-file="${f.id}" data-name="${esc(f.name)}" title="重命名文件">${ico.edit}</button>
          <button class="icon-btn danger" data-id="${f.id}" data-name="${esc(f.name)}" title="删除文件">${ico.trash}</button>
        </td>
      `;
      tbody.appendChild(tr);
    }

    tbody.querySelectorAll('.row-check').forEach((box) => {
      box.checked = selected.has(box.dataset.kind + ':' + box.dataset.id);
    });
    $('empty').hidden = tbody.children.length > 0;
    $('count').textContent = tbody.children.length ? `显示 ${tbody.children.length} 项` : '';
    $('bulkDelete').hidden = selected.size === 0;
    $('bulkDelete').textContent = `删除选中 (${selected.size})`;
    $('selectAll').checked = tbody.children.length > 0 && [...tbody.querySelectorAll('.row-check')].every((b) => b.checked);
  }

  function updatePager() {
    const pages = Math.max(1, Math.ceil(fileTotal / PAGE_SIZE));
    $('pager').hidden = fileTotal === 0;
    $('pageInfo').textContent = `第 ${currentPage} / ${pages} 页 · ${fileTotal} 个文件`;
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
    $('uploadTarget').textContent = currentPath || '全部文件';
    await Promise.all([load(), loadStats()]);
  }

  async function openVersions(id, name) {
    versionsFileId = id;
    versionsName = name;
    $('versionsTitle').textContent = '历史版本 - ' + name;
    $('versionsList').innerHTML = '';
    openModal('versionsOverlay');
    await loadVersions(id);
  }

  async function loadVersions(id) {
    modalMsg('versionsOverlay', '加载中…');
    try {
      const versions = await Api.versions(id);
      modalMsg('versionsOverlay', '');
      $('versionsList').innerHTML = '';
      for (const v of versions) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${v.version === versions[0].version ? `<span class="badge">v${v.version} 当前</span>` : 'v' + v.version}${v.deleted_at ? '<span class="badge">已删</span>' : ''}</td>
          <td>${fmtSize(v.size)}</td>
          <td class="hash" title="${esc(v.hash)}">${esc(v.hash.slice(0, 12))}…</td>
          <td class="dim">${fmtDate(v.created_at)}${v.retained_until ? `<br><span class="dim" style="font-size:11px">保留至 ${fmtDate(v.retained_until)}</span>` : ''}</td>
          <td class="actions">${v.deleted_at
            ? '<span class="dim" style="font-size:12px">已删除</span>'
            : `<a class="icon-btn" href="/files/${v.hash}" download="${esc(versionsName)}" title="下载此版本">${ico.download}</a>
               <button class="icon-btn danger" data-del-version="${v.id}" data-version="${v.version}" title="删除此版本" ${versions.length <= 1 ? 'disabled' : ''}>${ico.trash}</button>`
          }</td>
        `;
        $('versionsList').appendChild(tr);
      }
    } catch (err) {
      modalMsg('versionsOverlay', '加载失败: ' + err.message, true);
    }
  }

  function askDeleteVersion(versionId, versionNo) {
    confirmAction = async () => {
      try {
        const data = await Api.deleteVersion(versionId);
        showToast(`已删除 v${versionNo}：${data.name}（剩余 ${data.remaining} 个版本，保留 ${data.retained_days} 天）`);
        closeModal('confirmOverlay');
        versionsFileId = data.fileId;
        loadVersions(data.fileId);
        refresh();
      } catch (err) {
        modalMsg('confirmOverlay', err.message, true);
      }
    };
    $('confirmTitle').textContent = '删除历史版本';
    $('confirmText').textContent = `确认删除「${versionsName}」的 v${versionNo}？历史保留 30 天，到期后自动清理。`;
    openModal('confirmOverlay');
  }

  function askRename(type, id, name) {
    renameTarget = { type, id };
    $('renameTitle').textContent = type === 'folder' ? '重命名文件夹' : '重命名文件';
    $('renameSub').textContent = type === 'folder'
      ? '重命名后，文件夹内的所有文件会同步更新路径'
      : '可只改名称，文件仍留在当前目录';
    $('renameInput').value = name;
    openModal('renameOverlay');
  }

  async function doRename() {
    if (!renameTarget) return;
    const name = $('renameInput').value.trim();
    if (!name) return modalMsg('renameOverlay', '请输入新名称', true);
    try {
      const data = await Api.rename(renameTarget.type, renameTarget.id, name, currentPath);
      closeModal('renameOverlay');
      const renamedType = renameTarget.type;
      showToast(renamedType === 'folder' ? `已重命名为：${data.path}` : `已重命名为：${data.name}`);
      renameTarget = null;
      refresh();
    } catch (err) {
      modalMsg('renameOverlay', err.message, true);
    }
  }

  function askDeleteFile(id, name) {
    confirmAction = async () => {
      try {
        const data = await Api.deleteFile(id);
        showToast(`已删除：${data.name}（共 ${data.versions} 个版本，历史保留 ${data.retained_days} 天）`);
        closeModal('confirmOverlay');
        refresh();
      } catch (err) { modalMsg('confirmOverlay', err.message, true); }
    };
    $('confirmTitle').textContent = '删除文件';
    $('confirmText').textContent = `确认删除「${name}」及其全部版本？历史保留 30 天，到期后自动清理。`;
    openModal('confirmOverlay');
  }

  function askDeleteFolder(id, name) {
    confirmAction = async () => {
      try {
        const data = await Api.deleteFolder(id);
        showToast(`已删除文件夹：${name}（含 ${data.files} 个文件，历史保留 ${data.retained_days} 天）`);
        closeModal('confirmOverlay');
        const deletedPath = data.path || '';
        if (currentPath === deletedPath || currentPath.startsWith(deletedPath + '/')) global.App.navigate('files', '');
        else refresh();
      } catch (err) { modalMsg('confirmOverlay', err.message, true); }
    };
    $('confirmTitle').textContent = '删除文件夹';
    $('confirmText').textContent = `确认删除文件夹「${name}」及其中的全部文件？历史保留 30 天。`;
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
      showToast(`已删除 ${okFiles} 个文件、${okFolders} 个文件夹`);
      refresh();
    };
    $('confirmTitle').textContent = '批量删除';
    $('confirmText').textContent = `确认删除选中的 ${files.length} 个文件和 ${folders.length} 个文件夹？历史保留 30 天。`;
    openModal('confirmOverlay');
  }

  async function createFolder() {
    const name = $('newFolder').value.trim();
    if (!name) return modalMsg('folderOverlay', '请输入文件夹名称', true);
    try {
      const data = await Api.createFolder(name, currentPath);
      $('newFolder').value = '';
      closeModal('folderOverlay');
      const detail = data.created > 1 ? `，共 ${data.created} 层` : '';
      const reused = data.reused ? `，复用 ${data.reused} 层` : '';
      showToast('已创建文件夹：' + data.path + detail + reused);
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

    $('refreshBtn').addEventListener('click', () => refresh().catch(() => showToast('加载失败', 'error')));
    $('openUpload').addEventListener('click', () => {
      selectedFile = null;
      $('file').value = '';
      $('filePick').textContent = '点击选择文件';
      $('filePick').classList.remove('has-file');
      openModal('uploadOverlay');
    });
    $('openFolder').addEventListener('click', () => { $('newFolder').value = ''; openModal('folderOverlay'); });
    $('file').addEventListener('change', () => {
      selectedFile = $('file').files[0];
      $('filePick').textContent = selectedFile ? selectedFile.name : '点击选择文件';
      $('filePick').classList.toggle('has-file', !!selectedFile);
    });
    $('upload').addEventListener('click', async () => {
      if (!selectedFile) return modalMsg('uploadOverlay', '请先选择文件', true);
      $('upload').disabled = true;
      modalMsg('uploadOverlay', '上传中…');
      try {
        const data = await Api.upload(selectedFile, currentPath);
        if (data.duplicate) showToast(`内容未变化，未新增版本：${data.name}（v${data.version}）`);
        else if (data.restored) showToast(`已恢复到历史版本：${data.name}（v${data.version}，复用原 SHA）`);
        else showToast(`已上传：${data.name}（v${data.version}）` + (data.removed ? `，已清理 ${data.removed} 个旧版本` : ''));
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
        load().catch(() => C.showToast('排序失败', 'error'));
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
