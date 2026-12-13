(function (global) {
  'use strict';
  const C = global.Core;
  const Api = global.Api;
  const t = global.I18n.t;
  const { $, esc, fmtDate, showToast } = C;

  const PAGE_SIZE = 50;
  let active = false;
  let page = 1;
  let total = 0;
  let latest = 0;
  let loading = false;
  let timer = null;
  let clients = new Set();
  let clearAfter = 0;

  function filters() {
    return { client: $('logClient').value, level: $('logLevel').value };
  }

  function renderRows(list) {
    const tbody = $('logList');
    tbody.innerHTML = '';
    for (const row of list) {
      clients.add(row.client);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="log-time">${fmtDate(row.created_at)}</td>
        <td class="log-client">${esc(row.client)}</td>
        <td><span class="level ${esc(row.level)}">${esc(row.level)}</span></td>
        <td class="log-msg" title="${esc(row.message)}">${esc(global.I18n.translateLog(row.message))}</td>
      `;
      tbody.appendChild(tr);
    }
    $('logEmpty').hidden = list.length > 0;
    $('logCount').textContent = t('log.count', { n: total });
    const select = $('logClient');
    for (const client of clients) {
      if ([...select.options].some((o) => o.value === client)) continue;
      const opt = document.createElement('option');
      opt.value = client;
      opt.textContent = client;
      select.appendChild(opt);
    }
  }

  function renderPager() {
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    $('logPager').hidden = total === 0;
    $('logPageInfo').textContent = t('log.pager', { page, pages, total });
    const box = $('logPageButtons');
    box.innerHTML = '';
    const start = Math.max(1, page - 2);
    const end = Math.min(pages, page + 2);
    for (let p = start; p <= end; p++) {
      const btn = document.createElement('button');
      btn.className = 'pg' + (p === page ? ' active' : '');
      btn.textContent = p;
      btn.addEventListener('click', () => gotoPage(p));
      box.appendChild(btn);
    }
    $('logPageFirst').disabled = page <= 1;
    $('logPagePrev').disabled = page <= 1;
    $('logPageNext').disabled = page >= pages;
    $('logPageLast').disabled = page >= pages;
  }

  function hideSkeleton() {
    $('logSkeleton').hidden = true;
    $('logList').hidden = false;
  }

  async function load(initial = false) {
    if (!active || loading) return;
    if (!initial && !$('autoRefresh').checked) return;
    loading = true;
    if (initial) {
      $('logSkeleton').hidden = false;
      $('logList').hidden = true;
      $('logEmpty').hidden = true;
    }
    const f = filters();
    try {
      const data = await Api.logs(PAGE_SIZE, clearAfter, (page - 1) * PAGE_SIZE, f.client, f.level);
      latest = data.latest;
      total = data.total;
      hideSkeleton();
      renderRows(data.logs || []);
      renderPager();
    } catch {
      hideSkeleton();
      if (initial) showToast(t('log.loadFail'), 'error');
    } finally {
      loading = false;
    }
  }

  async function gotoPage(target) {
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const next = Math.min(Math.max(target, 1), pages);
    if (next === page || loading) return;
    page = next;
    await load(true);
  }

  function schedule() {
    clearTimeout(timer);
    if (active && $('autoRefresh').checked) {
      timer = setTimeout(() => {
        if (page === 1) load();
        else load(true);
        schedule();
      }, 2000);
    }
  }

  function init() {
    $('autoRefresh').addEventListener('change', () => {
      $('liveDot').classList.toggle('off', !$('autoRefresh').checked);
      $('liveText').textContent = $('autoRefresh').checked ? t('log.auto') : t('log.paused');
      schedule();
    });
    $('logClient').addEventListener('change', () => { page = 1; clearAfter = 0; load(true); });
    $('logLevel').addEventListener('change', () => { page = 1; clearAfter = 0; load(true); });
    $('clearLogs').addEventListener('click', () => {
      clearAfter = latest;
      page = 1;
      total = 0;
      $('logList').innerHTML = '';
      $('logEmpty').hidden = false;
      $('logCount').textContent = t('log.count', { n: 0 });
      renderPager();
      load(true);
      schedule();
    });
    $('logPageFirst').addEventListener('click', () => gotoPage(1));
    $('logPagePrev').addEventListener('click', () => gotoPage(page - 1));
    $('logPageNext').addEventListener('click', () => gotoPage(page + 1));
    $('logPageLast').addEventListener('click', () => gotoPage(Math.ceil(total / PAGE_SIZE)));
  }

  function activate() {
    active = true;
    page = 1;
    clearAfter = 0;
    load(true).then(schedule);
  }

  function deactivate() {
    active = false;
    clearTimeout(timer);
  }

  global.LogsView = { init, activate, deactivate };
})(window);
