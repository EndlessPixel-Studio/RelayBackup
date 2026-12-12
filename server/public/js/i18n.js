(function (global) {
  'use strict';

  const messages = {
    'zh-CN': {
      // document
      'page.title': 'RelayBackup · 文件管理',
      // nav & topbar
      'nav.files': '文件',
      'nav.logs': '同步日志',
      'stat.tip': '总数据大小 / 索引库大小 / 文件数',
      'stat.total': '总数据',
      'stat.db': '索引库',
      'stat.files': '个文件',
      'search.placeholder': '搜索当前目录的文件…',
      'tip.github': '在 GitHub 查看',
      'tip.theme': '切换主题',
      'tip.language': '语言',
      // file page
      'action.deleteSelected': '删除选中',
      'action.refresh': '刷新',
      'action.newFolder': '新建文件夹',
      'action.upload': '上传文件',
      'action.cancel': '取消',
      'action.create': '创建',
      'action.close': '关闭',
      'action.confirm': '确定',
      'action.delete': '删除',
      'check.all': '全选',
      'col.name': '文件名',
      'col.version': '版本',
      'col.type': '类型',
      'col.size': '大小',
      'col.time': '上传时间',
      'col.action': '操作',
      'col.level': '级别',
      'col.client': '来源',
      'col.content': '内容',
      'empty.files': '这里空空如也',
      'folder': '文件夹',
      'action.renameFolder': '重命名文件夹',
      'action.deleteFolder': '删除文件夹',
      'action.download': '下载',
      'action.versions': '历史版本',
      'action.renameFile': '重命名文件',
      'action.deleteFile': '删除文件',
      'count.items': '显示 {n} 项',
      'delete.selected': '删除选中 ({n})',
      'pager.files': '第 {page} / {pages} 页 · {total} 个文件',
      'allFiles': '全部文件',
      'tab.close': '关闭标签',
      'tab.pin': '把当前目录固定为标签',
      // versions modal
      'versions.title': '历史版本 - {name}',
      'versions.sub': '同名文件最多保留 10 个版本,删除的历史保留 30 天,可下载任意版本',
      'versions.current': 'v{n} 当前',
      'versions.deleted': '已删',
      'versions.retainUntil': '保留至 {date}',
      'versions.deletedLabel': '已删除',
      'versions.download': '下载此版本',
      'versions.delete': '删除此版本',
      'versions.loading': '加载中…',
      'versions.loadFail': '加载失败: {err}',
      // delete dialogs
      'delete.version.title': '删除历史版本',
      'delete.version.text': '确认删除「{name}」的 v{n}?历史保留 30 天,到期后自动清理。',
      'delete.file.title': '删除文件',
      'delete.file.text': '确认删除「{name}」及其全部版本?历史保留 30 天,到期后自动清理。',
      'delete.folder.title': '删除文件夹',
      'delete.folder.text': '确认删除文件夹「{name}」及其中的全部文件?历史保留 30 天。',
      'delete.bulk.title': '批量删除',
      'delete.bulk.text': '确认删除选中的 {files} 个文件和 {folders} 个文件夹?历史保留 30 天。',
      'toast.versionDeleted': '已删除 v{n}:{name}(剩余 {n2} 个版本,保留 {days} 天)',
      'toast.fileDeleted': '已删除:{name}(共 {n} 个版本,历史保留 {days} 天)',
      'toast.folderDeleted': '已删除文件夹:{name}(含 {n} 个文件,历史保留 {days} 天)',
      'toast.bulkDeleted': '已删除 {files} 个文件、{folders} 个文件夹',
      // rename
      'rename.title.file': '重命名文件',
      'rename.title.folder': '重命名文件夹',
      'rename.sub.folder': '重命名后,文件夹内的所有文件会同步更新路径',
      'rename.sub.file': '可只改名称,文件仍留在当前目录',
      'rename.label': '新名称',
      'rename.placeholder': '输入新名称',
      'rename.empty': '请输入新名称',
      'rename.toast.file': '已重命名为:{name}',
      'rename.toast.folder': '已重命名为:{path}',
      // folder modal
      'folder.modal.title': '新建文件夹',
      'folder.modal.sub': '在当前目录下创建,用 / 分隔可一次创建多层',
      'folder.name': '文件夹名称',
      'folder.placeholder': '如 photos 或 photos/2026',
      'folder.empty': '请输入文件夹名称',
      'folder.created': '已创建文件夹:{path}',
      'folder.levels': ',共 {n} 层',
      'folder.reused': ',复用 {n} 层',
      // upload modal
      'upload.title': '上传文件',
      'upload.target': '上传到当前目录:',
      'upload.select': '选择文件',
      'upload.pick': '点击选择文件',
      'upload.token': '管理 Token',
      'upload.tokenPlaceholder': '输入管理 Token',
      'upload.noFile': '请先选择文件',
      'upload.uploading': '上传中…',
      'upload.duplicate': '内容未变化,未新增版本:{name}(v{n})',
      'upload.restored': '已恢复到历史版本:{name}(v{n},复用原 SHA)',
      'upload.success': '已上传:{name}(v{n})',
      'upload.removed': ',已清理 {n} 个旧版本',
      // misc toasts
      'toast.loadFail': '加载列表失败',
      'toast.refreshFail': '加载失败',
      'toast.sortFail': '排序失败',
      // logs
      'log.auto': '自动刷新',
      'log.paused': '已暂停',
      'log.allSources': '全部来源',
      'log.allLevels': '全部级别',
      'log.realtime': '实时',
      'log.clear': '清空显示',
      'log.empty': '暂无同步日志',
      'log.count': '共 {n} 条',
      'log.pager': '第 {page} / {pages} 页 · {total} 条',
      'log.loadFail': '加载同步日志失败',
      // footer
      'footer.tagline': 'content-addressed backup & sync',
      'footer.by': 'by',
    },
    'en': {
      'page.title': 'RelayBackup · File Manager',
      'nav.files': 'Files',
      'nav.logs': 'Sync Logs',
      'stat.tip': 'Total data / index size / file count',
      'stat.total': 'Total',
      'stat.db': 'Index',
      'stat.files': 'files',
      'search.placeholder': 'Search files in this folder…',
      'tip.github': 'View on GitHub',
      'tip.theme': 'Toggle theme',
      'tip.language': 'Language',
      'action.deleteSelected': 'Delete selected',
      'action.refresh': 'Refresh',
      'action.newFolder': 'New Folder',
      'action.upload': 'Upload',
      'action.cancel': 'Cancel',
      'action.create': 'Create',
      'action.close': 'Close',
      'action.confirm': 'Confirm',
      'action.delete': 'Delete',
      'check.all': 'Select all',
      'col.name': 'Name',
      'col.version': 'Version',
      'col.type': 'Type',
      'col.size': 'Size',
      'col.time': 'Uploaded',
      'col.action': 'Actions',
      'col.level': 'Level',
      'col.client': 'Source',
      'col.content': 'Message',
      'empty.files': 'Nothing here yet',
      'folder': 'Folder',
      'action.renameFolder': 'Rename folder',
      'action.deleteFolder': 'Delete folder',
      'action.download': 'Download',
      'action.versions': 'Version history',
      'action.renameFile': 'Rename file',
      'action.deleteFile': 'Delete file',
      'count.items': 'Showing {n} items',
      'delete.selected': 'Delete selected ({n})',
      'pager.files': 'Page {page} / {pages} · {total} files',
      'allFiles': 'All Files',
      'tab.close': 'Close tab',
      'tab.pin': 'Pin current folder as tab',
      'versions.title': 'Version history - {name}',
      'versions.sub': 'Up to 10 versions per file; deleted history is kept for 30 days. Download any version.',
      'versions.current': 'v{n} current',
      'versions.deleted': 'deleted',
      'versions.retainUntil': 'retained until {date}',
      'versions.deletedLabel': 'Deleted',
      'versions.download': 'Download this version',
      'versions.delete': 'Delete this version',
      'versions.loading': 'Loading…',
      'versions.loadFail': 'Load failed: {err}',
      'delete.version.title': 'Delete version',
      'delete.version.text': 'Delete v{n} of "{name}"? History is kept for 30 days, then purged automatically.',
      'delete.file.title': 'Delete file',
      'delete.file.text': 'Delete "{name}" and all its versions? History is kept for 30 days, then purged automatically.',
      'delete.folder.title': 'Delete folder',
      'delete.folder.text': 'Delete folder "{name}" and everything inside? History is kept for 30 days.',
      'delete.bulk.title': 'Bulk delete',
      'delete.bulk.text': 'Delete {files} files and {folders} folders? History is kept for 30 days.',
      'toast.versionDeleted': 'Deleted v{n}: {name} ({n2} versions left, kept {days} days)',
      'toast.fileDeleted': 'Deleted: {name} ({n} versions, kept {days} days)',
      'toast.folderDeleted': 'Deleted folder: {name} ({n} files, kept {days} days)',
      'toast.bulkDeleted': 'Deleted {files} files and {folders} folders',
      'rename.title.file': 'Rename file',
      'rename.title.folder': 'Rename folder',
      'rename.sub.folder': 'Files inside the folder will have their paths updated too',
      'rename.sub.file': 'Only the name changes; the file stays in this folder',
      'rename.label': 'New name',
      'rename.placeholder': 'Enter a new name',
      'rename.empty': 'Please enter a new name',
      'rename.toast.file': 'Renamed to: {name}',
      'rename.toast.folder': 'Renamed to: {path}',
      'folder.modal.title': 'New folder',
      'folder.modal.sub': 'Created in the current folder. Use / to create multiple levels at once.',
      'folder.name': 'Folder name',
      'folder.placeholder': 'e.g. photos or photos/2026',
      'folder.empty': 'Please enter a folder name',
      'folder.created': 'Created folder: {path}',
      'folder.levels': ', {n} levels',
      'folder.reused': ', {n} reused',
      'upload.title': 'Upload file',
      'upload.target': 'Upload to current folder:',
      'upload.select': 'Choose file',
      'upload.pick': 'Click to choose a file',
      'upload.token': 'Admin Token',
      'upload.tokenPlaceholder': 'Enter admin token',
      'upload.noFile': 'Please choose a file first',
      'upload.uploading': 'Uploading…',
      'upload.duplicate': 'Unchanged, no new version: {name} (v{n})',
      'upload.restored': 'Restored historical version: {name} (v{n}, reused SHA)',
      'upload.success': 'Uploaded: {name} (v{n})',
      'upload.removed': ', purged {n} old versions',
      'toast.loadFail': 'Failed to load file list',
      'toast.refreshFail': 'Load failed',
      'toast.sortFail': 'Sort failed',
      'log.auto': 'Auto refresh',
      'log.paused': 'Paused',
      'log.allSources': 'All sources',
      'log.allLevels': 'All levels',
      'log.realtime': 'Live',
      'log.clear': 'Clear display',
      'log.empty': 'No sync logs yet',
      'log.count': '{n} entries',
      'log.pager': 'Page {page} / {pages} · {total} entries',
      'log.loadFail': 'Failed to load sync logs',
      'footer.tagline': 'content-addressed backup & sync',
      'footer.by': 'by',
    },
  };

  let lang = 'zh-CN';
  try {
    const saved = localStorage.getItem('relaybackup.lang');
    if (saved && messages[saved]) lang = saved;
    else if (navigator.language && navigator.language.toLowerCase().startsWith('en')) lang = 'en';
  } catch {}

  function t(key, params) {
    let text = (messages[lang] && messages[lang][key]) || messages['zh-CN'][key] || key;
    if (params) {
      for (const [k, v] of Object.entries(params)) text = text.replace(new RegExp('\\{' + k + '\\}', 'g'), String(v));
    }
    return text;
  }

  function setLang(next) {
    if (!messages[next]) return;
    lang = next;
    try { localStorage.setItem('relaybackup.lang', next); } catch {}
    document.documentElement.lang = next;
    document.title = t('page.title');
    applyStatic();
    global.dispatchEvent(new CustomEvent('i18n:change', { detail: { lang: next } }));
  }

  function applyStatic() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.placeholder = t(el.dataset.i18nPlaceholder);
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = t(el.dataset.i18nTitle);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.setAttribute('aria-label', t(el.dataset.i18nAria));
    });
  }

  function init() {
    document.documentElement.lang = lang;
    document.title = t('page.title');
    const select = document.getElementById('langSelect');
    if (select) {
      select.value = lang;
      select.addEventListener('change', () => setLang(select.value));
    }
    applyStatic();
  }

  global.I18n = { t, setLang, init, applyStatic, get lang() { return lang; } };
})(window);
