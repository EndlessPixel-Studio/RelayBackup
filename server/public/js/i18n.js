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
      'action.rename': '重命名',
      'check.all': '全选',
      'col.name': '文件名',
      'col.version': '版本',
      'col.type': '类型',
      'col.sha': 'SHA-256',
      'type.file': '文件',
      // semantic file kinds
      'kind.text': '文本文档', 'kind.document': '文档', 'kind.pdf': 'PDF 文档',
      'kind.spreadsheet': '电子表格', 'kind.presentation': '演示文稿',
      'kind.python': 'Python 源文件', 'kind.javascript': 'JavaScript 源文件',
      'kind.java': 'Java 源文件', 'kind.c': 'C 源文件', 'kind.cpp': 'C++ 源文件',
      'kind.csharp': 'C# 源文件', 'kind.go': 'Go 源文件', 'kind.rust': 'Rust 源文件',
      'kind.php': 'PHP 源文件', 'kind.ruby': 'Ruby 源文件', 'kind.shell': '脚本文件',
      'kind.sql': 'SQL 文件', 'kind.markup': '网页/标记文件', 'kind.data': '数据文件',
      'kind.log': '日志文件', 'kind.image': '图片文件', 'kind.audio': '音频文件',
      'kind.video': '视频文件', 'kind.archive': '压缩文件', 'kind.disk': '磁盘镜像',
      'kind.database': '数据库文件', 'kind.gamedata': '游戏数据文件',
      'kind.font': '字体文件', 'kind.executable': '可执行文件', 'kind.library': '库文件',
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
      // move file
      'action.moveFile': '移动文件',
      'move.title': '移动文件',
      'move.sub': '选择「{name}」的目标文件夹',
      'move.target': '目标文件夹',
      'move.root': '根目录',
      'move.confirm': '移动到此处',
      'move.expand': '展开子文件夹',
      'move.loadFail': '加载文件夹失败',
      'move.success': '已移动「{name}」到 {path}',
      'move.fail': '移动失败',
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
      // sync log message templates (client-generated messages)
      'logmsg.upload': '{target}上传 {rel} → {dest}{tag}',
      'logmsg.uploadFail': '{target}上传失败 {rel}: {err}',
      'logmsg.delete': '删除 {rel} → {dest}（历史保留 {days} 天）',
      'logmsg.deleteFail': '删除失败 {rel}: {err}',
      'logmsg.baseline': '{target}首次基线完成：上传 {ok}，跳过已存在 {skip}，共 {total} 个文件',
      'logmsg.start': '启动：{n} 个同步目标 → {server}',
      'logmsg.watch': '{target}监听 {dir} → {dest}',
      'logmsg.watchOn': '{target}文件监听已开启（事件驱动，含删除同步）',
      'logmsg.watchFail': '{target}文件监听不可用：{err}',
      'logmsg.syncError': '{target}同步异常：{err}',
      'logmsg.stopped': '已停止',
      'logmsg.tagDuplicate': '（服务端内容未变）',
      // footer
      'footer.tagline': 'content-addressed backup & sync',
      'footer.by': 'by',
      // admin
      'nav.admin': '管理',
      'admin.login.nav': '登录',
      'admin.logout': '退出登录',
      'admin.tab.login': '登录',
      'admin.tab.password': '修改密码',
      'admin.tab.tokens': 'Token 管理',
      'admin.tab.audit': '审计日志',
      'admin.login.title': '管理员登录',
      'admin.login.sub': '登录后可使用上传、删除、重命名等写操作',
      'admin.login.username': '用户名',
      'admin.login.password': '密码',
      'admin.login.submit': '登录',
      'admin.login.required': '请输入用户名和密码',
      'admin.login.success': '登录成功',
      'admin.login.failed': '登录失败',
      'admin.logout.success': '已退出登录',
      'admin.pw.title': '修改密码',
      'admin.pw.sub': '首次登录必须修改初始密码；修改后需重新登录',
      'admin.pw.current': '当前密码',
      'admin.pw.new': '新密码（至少 8 位）',
      'admin.pw.confirm': '确认新密码',
      'admin.pw.submit': '确认修改',
      'admin.pw.tooShort': '新密码至少 8 位',
      'admin.pw.mismatch': '两次输入的新密码不一致',
      'admin.pw.success': '密码已修改，请重新登录',
      'admin.pw.failed': '修改密码失败',
      'admin.token.title': 'Token 管理',
      'admin.token.sub': '客户端使用 X-Token 请求头；明文仅在创建时显示一次',
      'admin.token.initHint': '初始 token（仅显示一次，请立即复制）：',
      'admin.token.createdHint': '新 token（仅显示一次，请立即复制）：',
      'admin.token.copy': '一键复制',
      'admin.token.copied': '已复制到剪贴板',
      'admin.token.namePlaceholder': 'token 名称',
      'admin.token.create': '新建 token',
      'admin.token.name': '名称',
      'admin.token.role': '角色',
      'admin.token.lastUsed': '最后使用',
      'admin.token.empty': '暂无 token',
      'admin.token.nameRequired': '请填写 token 名称',
      'admin.token.created': 'token 已创建',
      'admin.token.createFail': '创建 token 失败',
      'admin.token.loadFail': '加载 token 失败',
      'admin.token.newName': '输入新的 token 名称',
      'admin.token.renameTitle': '重命名 Token',
      'admin.token.renameSub': '当前名称：{name}',
      'admin.token.renamed': 'token 已重命名',
      'admin.token.newNameLabel': '新名称',
      'admin.token.deleteTitle': '吊销 Token',
      'admin.token.deleteConfirm': '确认吊销「{name}」？使用它的客户端将立即失效。',
      'admin.token.deleted': 'token 已吊销',
      'admin.audit.title': '审计日志',
      'admin.audit.sub': '记录操作者身份、动作与时间',
      'admin.audit.gc': '立即清理过期历史',
      'admin.audit.actor': '操作者',
      'admin.audit.action': '动作',
      'admin.audit.detail': '详情',
      'admin.audit.empty': '暂无审计记录',
      'admin.gc.done': '已清理 {n} 条过期记录',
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
      'action.rename': 'Rename',
      'check.all': 'Select all',
      'col.name': 'Name',
      'col.version': 'Version',
      'col.type': 'Type',
      'col.sha': 'SHA-256',
      'type.file': 'File',
      // semantic file kinds
      'kind.text': 'Text document', 'kind.document': 'Document', 'kind.pdf': 'PDF document',
      'kind.spreadsheet': 'Spreadsheet', 'kind.presentation': 'Presentation',
      'kind.python': 'Python source', 'kind.javascript': 'JavaScript source',
      'kind.java': 'Java source', 'kind.c': 'C source', 'kind.cpp': 'C++ source',
      'kind.csharp': 'C# source', 'kind.go': 'Go source', 'kind.rust': 'Rust source',
      'kind.php': 'PHP source', 'kind.ruby': 'Ruby source', 'kind.shell': 'Shell script',
      'kind.sql': 'SQL file', 'kind.markup': 'Web / markup file', 'kind.data': 'Data file',
      'kind.log': 'Log file', 'kind.image': 'Image', 'kind.audio': 'Audio',
      'kind.video': 'Video', 'kind.archive': 'Archive', 'kind.disk': 'Disk image',
      'kind.database': 'Database file', 'kind.gamedata': 'Game data file',
      'kind.font': 'Font file', 'kind.executable': 'Executable', 'kind.library': 'Library file',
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
      // move file
      'action.moveFile': 'Move file',
      'move.title': 'Move file',
      'move.sub': 'Choose a destination folder for "{name}"',
      'move.target': 'Destination folder',
      'move.root': 'Root folder',
      'move.confirm': 'Move here',
      'move.expand': 'Expand subfolder',
      'move.loadFail': 'Failed to load folders',
      'move.success': 'Moved "{name}" to {path}',
      'move.fail': 'Move failed',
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
      // sync log message templates (client-generated messages)
      'logmsg.upload': '{target}uploaded {rel} → {dest}{tag}',
      'logmsg.uploadFail': '{target}upload failed {rel}: {err}',
      'logmsg.delete': 'deleted {rel} → {dest} (history kept {days} days)',
      'logmsg.deleteFail': 'delete failed {rel}: {err}',
      'logmsg.baseline': '{target}baseline done: uploaded {ok}, skipped {skip}, {total} files total',
      'logmsg.start': 'started: {n} sync targets → {server}',
      'logmsg.watch': '{target}watching {dir} → {dest}',
      'logmsg.watchOn': '{target}file watcher started (event-driven, deletion sync included)',
      'logmsg.watchFail': '{target}file watcher unavailable: {err}',
      'logmsg.syncError': '{target}sync error: {err}',
      'logmsg.stopped': 'stopped',
      'logmsg.tagDuplicate': ' (content unchanged on server)',
      'footer.tagline': 'content-addressed backup & sync',
      'footer.by': 'by',
      // admin
      'nav.admin': 'Admin',
      'admin.login.nav': 'Login',
      'admin.logout': 'Log out',
      'admin.tab.login': 'Login',
      'admin.tab.password': 'Change password',
      'admin.tab.tokens': 'Tokens',
      'admin.tab.audit': 'Audit log',
      'admin.login.title': 'Admin login',
      'admin.login.sub': 'Sign in to upload, delete, rename and other write actions',
      'admin.login.username': 'Username',
      'admin.login.password': 'Password',
      'admin.login.submit': 'Sign in',
      'admin.login.required': 'Enter username and password',
      'admin.login.success': 'Signed in',
      'admin.login.failed': 'Login failed',
      'admin.logout.success': 'Signed out',
      'admin.pw.title': 'Change password',
      'admin.pw.sub': 'You must change the initial password on first login; re-login is required afterwards',
      'admin.pw.current': 'Current password',
      'admin.pw.new': 'New password (at least 8 chars)',
      'admin.pw.confirm': 'Confirm new password',
      'admin.pw.submit': 'Change password',
      'admin.pw.tooShort': 'New password must be at least 8 characters',
      'admin.pw.mismatch': 'New passwords do not match',
      'admin.pw.success': 'Password changed, please sign in again',
      'admin.pw.failed': 'Failed to change password',
      'admin.token.title': 'Token management',
      'admin.token.sub': 'Clients use the X-Token header; plaintext is shown only once on creation',
      'admin.token.initHint': 'Initial token (shown once, copy it now):',
      'admin.token.createdHint': 'New token (shown once, copy it now):',
      'admin.token.copy': 'Copy',
      'admin.token.copied': 'Copied to clipboard',
      'admin.token.namePlaceholder': 'Token name',
      'admin.token.create': 'Create token',
      'admin.token.name': 'Name',
      'admin.token.role': 'Role',
      'admin.token.lastUsed': 'Last used',
      'admin.token.empty': 'No tokens',
      'admin.token.nameRequired': 'Token name is required',
      'admin.token.created': 'Token created',
      'admin.token.createFail': 'Failed to create token',
      'admin.token.loadFail': 'Failed to load tokens',
      'admin.token.newName': 'Enter the new token name',
      'admin.token.renameTitle': 'Rename token',
      'admin.token.renameSub': 'Current name: {name}',
      'admin.token.renamed': 'Token renamed',
      'admin.token.newNameLabel': 'New name',
      'admin.token.deleteTitle': 'Revoke token',
      'admin.token.deleteConfirm': 'Revoke "{name}"? Clients using it will stop working immediately.',
      'admin.token.deleted': 'Token revoked',
      'admin.audit.title': 'Audit log',
      'admin.audit.sub': 'Records actor, action and time',
      'admin.audit.gc': 'Purge expired history now',
      'admin.audit.actor': 'Actor',
      'admin.audit.action': 'Action',
      'admin.audit.detail': 'Detail',
      'admin.audit.empty': 'No audit entries',
      'admin.gc.done': 'Purged {n} expired entries',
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

  function translateLog(message) {
    const s = String(message || '');
    const targetPrefix = (name) => name ? '[' + name + '] ' : '';
    let m;
    // upload: [name]上传 rel → dest （服务端内容未变|vN）
    if ((m = s.match(/^(?:\[([^\]]+)\] )?上传 (.+?) → (.+?)(?: （(服务端内容未变|v\d+)）)?$/))) {
      const tag = m[4] ? (m[4] === '服务端内容未变' ? t('logmsg.tagDuplicate') : ' (' + m[4] + ')') : '';
      return t('logmsg.upload', { target: targetPrefix(m[1]), rel: m[2], dest: m[3], tag });
    }
    if ((m = s.match(/^(?:\[([^\]]+)\] )?上传失败 (.+?): (.+)$/))) {
      return t('logmsg.uploadFail', { target: targetPrefix(m[1]), rel: m[2], err: m[3] });
    }
    if ((m = s.match(/^删除 (.+?) → (.+?)（历史保留 (\d+) 天）$/))) {
      return t('logmsg.delete', { rel: m[1], dest: m[2], days: m[3] });
    }
    if ((m = s.match(/^删除失败 (.+?): (.+)$/))) {
      return t('logmsg.deleteFail', { rel: m[1], err: m[2] });
    }
    if ((m = s.match(/^(?:\[([^\]]+)\] )?首次基线完成：上传 (\d+)，跳过已存在 (\d+)，共 (\d+) 个文件$/))) {
      return t('logmsg.baseline', { target: targetPrefix(m[1]), ok: m[2], skip: m[3], total: m[4] });
    }
    if ((m = s.match(/^启动：(\d+) 个同步目标 → (.+)$/))) {
      return t('logmsg.start', { n: m[1], server: m[2] });
    }
    if ((m = s.match(/^(?:\[([^\]]+)\] )?监听 (.+?) → (.+)$/))) {
      return t('logmsg.watch', { target: targetPrefix(m[1]), dir: m[2], dest: m[3] });
    }
    if ((m = s.match(/^(?:\[([^\]]+)\] )?文件监听已开启（事件驱动，含删除同步）$/))) {
      return t('logmsg.watchOn', { target: targetPrefix(m[1]) });
    }
    if ((m = s.match(/^(?:\[([^\]]+)\] )?文件监听不可用：(.+)$/))) {
      return t('logmsg.watchFail', { target: targetPrefix(m[1]), err: m[2] });
    }
    if ((m = s.match(/^(?:\[([^\]]+)\] )?同步异常：(.+)$/))) {
      return t('logmsg.syncError', { target: targetPrefix(m[1]), err: m[2] });
    }
    if (s === '已停止') return t('logmsg.stopped');
    return s;
  }

  global.I18n = { t, setLang, init, applyStatic, translateLog, get lang() { return lang; } };
})(window);
