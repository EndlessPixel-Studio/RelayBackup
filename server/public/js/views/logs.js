(function (global) {
  'use strict';
  const C = global.Core;
  const Api = global.Api;
  const { $, esc, fmtDate, showToast } = C;

  let active = false;
  let latest = 0;
  let rows = [];
  let timer = null;
  let clients = new Set();

  function appendRows(list) {
    if (!$('logSkeleton').hidden) {
      $('logSkeleton').hidden = true;
      $('logList').hidden = false;
    }
    const tbody = $('logList');
    for (const row of list) {
      clients.add(row.client);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="log-time">${fmtDate(row.created_at)}</td>
        <td class="log-client">${esc(row.client)}</td>
        <td><span class="level ${esc(row.level)}">${esc(row.level)}</span></td>
        <td class="log-msg">${esc(row.message)}</td>
      `;
      tbody.appendChild(tr);
      rows.push(row);
    }
    const count = tbody.querySelectorAll('tr').length;
    $('logEmpty').hidden = count > 0;
    $('logCount').textContent = `显示 ${count} 条`;
    const select = $('logClient');
    for (const client of clients) {
      if ([...select.options].some((o) => o.value === client)) continue;
      const opt = document.createElement('option');
      opt.value = client;
      opt.textContent = client;
      select.appendChild(opt);
    }
    tbody.scrollTop = tbody.scrollHeight;
  }

  function applyFilter() {
    const client = $('logClient').value;
    const level = $('logLevel').value;
    [...$('logList').children].forEach((tr, i) => {
      const row = rows[i];
      tr.hidden = (client && row.client !== client) || (level && row.level !== level);
    });
  }

  async function poll(initial = false) {
    if (!active) return;
    if (!initial && !$('autoRefresh').checked) return;
    const params = { limit: 200 };
    if (initial) {
      rows = [];
      $('logList').innerHTML = '';
      clients = new Set();
      $('logSkeleton').hidden = false;
      $('logList').hidden = true;
      $('logEmpty').hidden = true;
    } else if (latest > 0) {
      params.after = latest;
    }
    try {
      const data = await Api.logs(params.limit, params.after, $('logClient').value, $('logLevel').value);
      if (data.latest > latest) latest = data.latest;
      $('logSkeleton').hidden = true;
      $('logList').hidden = false;
      if (data.logs && data.logs.length) {
        appendRows(data.logs.slice().reverse());
        applyFilter();
      } else if (initial) {
        $('logEmpty').hidden = false;
        $('logCount').textContent = '暂无日志';
      }
    } catch {
      if (initial) {
        $('logSkeleton').hidden = true;
        $('logList').hidden = false;
        showToast('加载同步日志失败', 'error');
      }
    }
  }

  function schedule() {
    clearTimeout(timer);
    if (active && $('autoRefresh').checked) {
      timer = setTimeout(() => poll().then(schedule), 2000);
    }
  }

  function init() {
    $('autoRefresh').addEventListener('change', () => {
      $('liveDot').classList.toggle('off', !$('autoRefresh').checked);
      $('liveText').textContent = $('autoRefresh').checked ? '自动刷新' : '已暂停';
      schedule();
    });
    $('logClient').addEventListener('change', applyFilter);
    $('logLevel').addEventListener('change', applyFilter);
    $('clearLogs').addEventListener('click', () => {
      rows = [];
      $('logList').innerHTML = '';
      $('logEmpty').hidden = false;
      $('logCount').textContent = '';
    });
  }

  function activate() {
    active = true;
    poll(true).then(schedule);
  }

  function deactivate() {
    active = false;
    clearTimeout(timer);
  }

  global.LogsView = { init, activate, deactivate };
})(window);
