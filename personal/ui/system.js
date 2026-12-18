/* System 탭에 개인 에이전트의 두 갈래를 더한다 — Settings(모델 키·워크스페이스, 키·토큰 등록)와 Usage(사용량).
   dashboard.html 은 고치지 않는다: 원래 System 내용을 Status 갈래로 감싸고, 대시보드의 하위 탭(SUBTABS)에 두 갈래를 올린다. */
(() => {
  'use strict';
  const view = document.getElementById('systemView');
  const wrap = view && view.querySelector('.wrap');
  if (!wrap || typeof SUBTABS === 'undefined' || typeof renderSubtabs !== 'function') return;
  const API = '/api/personal';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (m) => (typeof toast === 'function' ? toast(m) : console.log(m));
  async function call(method, path, body) {
    const r = await fetch(API + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `요청 실패 (${r.status})`);
    return j;
  }
  const when = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };

  // 원래 내용 → Status 갈래
  const status = document.createElement('div'); status.dataset.subsec = 'status';
  while (wrap.firstChild) status.appendChild(wrap.firstChild);
  const settings = document.createElement('div'); settings.dataset.subsec = 'settings'; settings.className = 'ps';
  const usage = document.createElement('div'); usage.dataset.subsec = 'usage'; usage.className = 'ps';
  wrap.append(status, settings, usage);
  SUBTABS.system = [['status', 'Status'], ['settings', 'Settings'], ['usage', 'Usage']];
  renderSubtabs('system');

  /* ---------------- Settings ---------------- */
  let keyState = null;
  let editing = '';   // 지금 그 줄에서 값을 넣고 있는 키 이름
  function modelLine(m) {
    if (m.mode === 'mock') return ['ok', '연습 모드 — 바깥으로 아무것도 보내지 않습니다.'];
    if (!m.mode) return ['warn', '아직 연결되지 않았습니다. Claude API 키를 넣어 주세요.'];
    if (m.needs === 'workspace') return ['warn', `키 ${m.hint} 는 저장했습니다. 이 키는 워크스페이스에 묶여 있지 않아 워크스페이스 ID 가 있어야 쓸 수 있습니다.`];
    return ['ok', `${m.mode === 'key' ? `API 키 ${m.hint}` : '이 머신의 자격'}${m.workspaceId ? ` · 워크스페이스 ${m.workspaceId}` : ''} · 확인됨 ${when(m.savedAt)}`];
  }
  function renderSettings() {
    if (!keyState) { settings.innerHTML = '<div class="card ps-card">불러오는 중…</div>'; return; }
    const m = keyState.model, [tone, line] = modelLine(m), mock = m.mode === 'mock';
    const theme = typeof currentTheme === 'function' ? currentTheme() : 'auto';
    settings.innerHTML = `
      <div class="sec-head"><h2>화면 테마</h2></div>
      <div class="card ps-card">
        <div class="ps-seg" role="radiogroup" aria-label="화면 테마">${[['auto', '자동', '◐'], ['light', '라이트', '☀'], ['dark', '다크', '☾']].map(([v, l, i]) => `<button type="button" role="radio" aria-checked="${v === theme}" class="${v === theme ? 'on' : ''}" data-theme-set="${v}"><i>${i}</i>${l}</button>`).join('')}</div>
        <p class="ps-help">자동은 기기의 라이트·다크 설정을 따르고, 밤(21시~5시)에는 어둡게 바뀝니다. 이 브라우저에만 저장됩니다.</p>
      </div>
      <div class="sec-head"><h2>모델 — Claude API</h2></div>
      <form class="card ps-card" data-f="model">
        <p class="ps-state ${tone}"><i></i>${esc(line)}</p>
        <label class="ps-field"><span>API 키</span><input name="apiKey" type="password" autocomplete="off" spellcheck="false" placeholder="${m.mode === 'key' ? '저장된 키를 그대로 쓰려면 비워 두세요' : 'sk-ant-…'}"${mock ? ' disabled' : ''}></label>
        <label class="ps-field"><span>워크스페이스 ID <em>(키가 워크스페이스에 묶여 있지 않을 때만)</em></span><input name="workspaceId" autocomplete="off" spellcheck="false" placeholder="wrkspc_…" value="${esc(m.workspaceId || '')}"${mock ? ' disabled' : ''}></label>
        <p class="ps-help">워크스페이스 ID 는 Claude Console › Settings › Workspaces 에서 워크스페이스를 열면 보입니다. 키는 이 머신의 데이터 폴더에만 저장되고 다시 화면에 나오지 않습니다(끝 4자만).</p>
        <div class="ps-actions">${m.mode === 'key' || m.mode === 'machine' ? '<button type="button" class="ib-btn" data-a="unlink">연결 끊기</button>' : ''}<span class="sp"></span>
          <button type="button" class="ib-btn" data-a="machine"${mock ? ' disabled' : ''}>이 머신의 자격 쓰기</button><button class="ib-btn pri"${mock ? ' disabled' : ''}>저장하고 확인</button></div>
      </form>
      <div class="sec-head"><h2>모델 — Azure (Microsoft Foundry)</h2></div>
      <form class="card ps-card" data-f="azure">
        <p class="ps-state ${m.azure ? 'ok' : 'warn'}"><i></i>${m.azure ? `리소스 ${esc(m.azure.resource)} · API 키 ${esc(m.azure.hint)} · 확인됨 ${when(m.azure.savedAt)}` : '등록되지 않았습니다.'}</p>
        <label class="ps-field"><span>리소스 이름 또는 엔드포인트 주소</span><input name="resource" autocomplete="off" spellcheck="false" placeholder="my-foundry 또는 https://my-foundry.openai.azure.com/…" value="${esc(m.azure ? m.azure.resource : '')}"${mock ? ' disabled' : ''}></label>
        <label class="ps-field"><span>API 키</span><input name="apiKey" type="password" autocomplete="off" spellcheck="false" placeholder="${m.azure ? '저장된 키를 그대로 쓰려면 비워 두세요' : 'Foundry 포털의 API 키'}"${mock ? ' disabled' : ''}></label>
        <p class="ps-help">Foundry 에 배포한 Claude 와 Azure OpenAI 모델을 이 리소스 하나로 씁니다. 어느 쪽을 쓸지와 배포 이름은 Work 탭의 설정에서 고릅니다. 키는 이 머신의 데이터 폴더에만 저장되고 다시 화면에 나오지 않습니다(끝 4자만).</p>
        <div class="ps-actions">${m.azure ? '<button type="button" class="ib-btn" data-a="unlink-azure">연결 끊기</button>' : ''}<span class="sp"></span><button class="ib-btn pri"${mock ? ' disabled' : ''}>저장하고 확인</button></div>
      </form>
      <div class="sec-head"><h2>키 · 토큰</h2><span class="cnt">${keyState.keys.filter((k) => k.set).length}</span></div>
      <div class="card ps-card">
        <p class="ps-help">연결(connector)이 쓰는 키와 토큰을 여기에 등록합니다. 값은 저장만 하고 다시 보여 주지 않습니다. 연결은 자기 이름으로 시작하는 것(<code>연결이름.키이름</code>)만 읽습니다.</p>
        <div class="ps-keys">${keyState.keys.length ? keyState.keys.map((k) => `
          <div class="ps-key"><div><b>${esc(k.label)}</b>${k.declared ? `<code>${esc(k.name)}</code>` : ''}<span>${k.set ? `${esc(k.hint)} · ${when(k.savedAt)}${k.note ? ` · ${esc(k.note)}` : ''}` : (k.required ? '필요 — 아직 등록되지 않음' : '등록되지 않음')}</span></div>
            <div class="ps-key-b"><button class="ib-btn" data-a="fill" data-name="${esc(k.name)}">${k.set ? '바꾸기' : '등록'}</button>${k.set ? `<button class="ib-btn" data-a="del" data-name="${esc(k.name)}">지우기</button>` : ''}</div>
            ${editing === k.name ? `<form class="ps-edit" data-f="edit" data-name="${esc(k.name)}">
              <input name="value" type="password" placeholder="${k.set ? '새 값' : '값'}" autocomplete="off" spellcheck="false" aria-label="${esc(k.label)} 값">
              <input name="note" placeholder="메모 (선택)" autocomplete="off" aria-label="메모" value="${esc(k.note || '')}">
              <button type="button" class="ib-btn" data-a="cancel">취소</button><button class="ib-btn pri">저장</button></form>` : ''}</div>`).join('') : '<p class="ps-empty">아직 등록한 키가 없습니다.</p>'}</div>
        <form class="ps-add" data-f="key">
          <input name="name" placeholder="이름 (예: slack.token)" autocomplete="off" spellcheck="false" aria-label="이름">
          <input name="value" type="password" placeholder="값" autocomplete="off" spellcheck="false" aria-label="값">
          <input name="note" placeholder="메모 (선택)" autocomplete="off" aria-label="메모">
          <button class="ib-btn pri">등록</button>
        </form>
      </div>`;
  }
  async function loadSettings() { try { keyState = await call('GET', '/keys'); } catch (e) { settings.innerHTML = `<div class="card ps-card">${esc(e.message)}</div>`; return; } renderSettings(); }
  settings.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, d = new FormData(f);
    try {
      if (f.dataset.f === 'model') {
        const r = await call('POST', '/setup', { mode: 'key', apiKey: d.get('apiKey'), workspaceId: d.get('workspaceId') });
        say(r.needs === 'workspace' ? '키는 저장했습니다. 워크스페이스 ID 가 필요합니다.' : '모델 연결을 확인했습니다.');
      } else if (f.dataset.f === 'azure') {
        await call('POST', '/setup/azure', { resource: d.get('resource'), apiKey: d.get('apiKey') }); say('Azure 연결을 확인했습니다.');
      } else if (f.dataset.f === 'edit') {
        await call('POST', '/keys', { name: f.dataset.name, value: d.get('value'), note: d.get('note') });
        editing = '';
        say('저장했습니다.');
      } else {
        await call('POST', '/keys', { name: d.get('name'), value: d.get('value'), note: d.get('note') });
        say('등록했습니다.');
      }
      await loadSettings();
    } catch (x) { say(x.message); }
  });
  settings.addEventListener('click', async (e) => {
    const th = e.target.closest('[data-theme-set]');
    if (th) { if (typeof setTheme === 'function') setTheme(th.dataset.themeSet); renderSettings(); dispatchEvent(new Event('pa-theme')); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    try {
      // 그 줄 안에서 바로 넣고 고친다(아래 등록 칸으로 보내지 않는다).
      if (b.dataset.a === 'fill') { editing = b.dataset.name; renderSettings(); const f = settings.querySelector('[data-f="edit"]'); if (f) f.value.focus(); return; }
      if (b.dataset.a === 'cancel') { editing = ''; renderSettings(); return; }
      if (b.dataset.a === 'del') { if (!confirm(`${b.dataset.name} 을(를) 지울까요?`)) return; await call('DELETE', `/keys/${encodeURIComponent(b.dataset.name)}`, {}); }
      if (b.dataset.a === 'unlink-azure') { if (!confirm('저장된 Azure 키를 지울까요?')) return; await call('DELETE', '/setup/azure', {}); }
      if (b.dataset.a === 'unlink') { if (!confirm('저장된 모델 키를 지울까요?')) return; await call('DELETE', '/setup', {}); }
      if (b.dataset.a === 'machine') { await call('POST', '/setup', { mode: 'machine', workspaceId: settings.querySelector('[name=workspaceId]').value }); say('이 머신의 자격으로 연결했습니다.'); }
      await loadSettings();
    } catch (x) { say(x.message); }
  });

  /* ---------------- Usage ---------------- */
  let days = Number(localStorage.getItem('pa-usage-days')) || 14, use = null;
  const n = (v) => Math.round(v).toLocaleString();
  const compact = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(v >= 1e4 ? 0 : 1)}K` : String(Math.round(v)));
  const usd = (v) => `$${v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v.toFixed(v >= 0.01 || v === 0 ? 2 : 4)}`;
  const tokIn = (t) => t.in + t.cacheRead + t.cacheWrite;
  function renderUsage() {
    if (!use) { usage.innerHTML = '<div class="card ps-card">불러오는 중…</div>'; return; }
    const t = use.total, max = Math.max(...use.byDay.map((d) => d.cost), 0), byTok = max === 0;
    const top = byTok ? Math.max(...use.byDay.map((d) => tokIn(d) + d.out), 1) : max;
    const val = (d) => (byTok ? tokIn(d) + d.out : d.cost);
    const row = (name, x) => `<tr><td>${esc(name)}</td><td>${n(x.calls)}</td><td>${n(tokIn(x))}</td><td>${n(x.cacheRead)}</td><td>${n(x.out)}</td><td>${x.unpriced && !x.cost ? '—' : usd(x.cost)}</td></tr>`;
    const head = (first) => `<thead><tr><th>${first}</th><th>호출</th><th>입력 토큰</th><th>그중 캐시</th><th>출력 토큰</th><th>예상 비용</th></tr></thead>`;
    usage.innerHTML = `
      <div class="toolbar"><span class="cnt">개인 에이전트의 Claude API 사용량 — 이 앱이 부른 것만</span><span class="sp"></span>
        <select class="ps-range" aria-label="기간">${[7, 14, 30, 90].map((d) => `<option value="${d}"${d === days ? ' selected' : ''}>최근 ${d}일</option>`).join('')}</select>
        <button class="ib-btn" data-a="refresh">Refresh</button></div>
      <div class="ps-tiles">
        <div class="card ps-tile"><span>오늘 예상 비용</span><b>${usd(use.today.cost)}</b><small>호출 ${n(use.today.calls)}회</small></div>
        <div class="card ps-tile"><span>최근 ${use.days}일 예상 비용</span><b>${usd(t.cost)}</b><small>하루 평균 ${usd(t.cost / use.days)}</small></div>
        <div class="card ps-tile"><span>이번 달 예상 비용</span><b>${usd(use.month.cost)}</b><small>${use.month.budgetUsd ? `한도 ${usd(use.month.budgetUsd)} 중 ${Math.round((use.month.cost / use.month.budgetUsd) * 100)}%` : '한도 없음'}</small>
          ${use.month.budgetUsd ? `<div class="ps-meter" role="img" aria-label="이번 달 한도 사용 ${Math.round((use.month.cost / use.month.budgetUsd) * 100)}%"><i style="width:${Math.min(100, (use.month.cost / use.month.budgetUsd) * 100)}%"></i></div>` : ''}</div>
        <div class="card ps-tile"><span>호출 · 토큰</span><b>${n(t.calls)}</b><small>토큰 ${compact(tokIn(t) + t.out)}${t.searches ? ` · 검색 ${n(t.searches)}회` : ''}</small></div>
      </div>
      <div class="card ps-card">
        <div class="ps-chart-h"><b>${byTok ? '날짜별 토큰' : '날짜별 예상 비용'}</b><span>${byTok ? '' : `가장 많은 날 ${usd(max)}`}</span></div>
        ${t.calls ? `<div class="ps-chart" role="img" aria-label="${byTok ? '날짜별 토큰' : '날짜별 예상 비용'} 막대 그래프. 아래 표에 같은 값이 있습니다.">
          ${use.byDay.map((d) => `<div class="ps-col" tabindex="0" data-tip="${esc(`${d.day} · ${usd(d.cost)} · 호출 ${n(d.calls)}회 · 입력 ${n(tokIn(d))} · 출력 ${n(d.out)}`)}"><i style="height:${val(d) ? Math.max(2, (val(d) / top) * 100) : 0}%"></i></div>`).join('')}
          <div class="ps-tip" hidden></div></div>
        <div class="ps-axis"><span>${esc(use.byDay[0].day.slice(5))}</span><span>${esc(use.byDay[use.byDay.length - 1].day.slice(5))}</span></div>
        <details class="ps-table"><summary>표로 보기</summary><table>${head('날짜')}<tbody>${use.byDay.filter((d) => d.calls).reverse().map((d) => row(d.day, d)).join('')}</tbody></table></details>`
        : '<p class="ps-empty">이 기간에는 아직 사용 기록이 없습니다. 개인 에이전트와 대화하면 여기에 쌓입니다.</p>'}
      </div>
      ${t.calls ? `<div class="sec-head"><h2>모델별</h2></div><div class="card ps-card ps-table"><table>${head('모델')}<tbody>${use.byModel.map((x) => row(x.model, x)).join('')}</tbody></table></div>
      <div class="sec-head"><h2>세션별</h2></div><div class="card ps-card ps-table"><table>${head('세션')}<tbody>${use.bySession.map((x) => row(x.title, x)).join('')}</tbody></table></div>` : ''}
      <form class="card ps-card ps-budget" data-f="budget"><label class="ps-field"><span>월 예산 한도 (USD) <em>— 이번 달 예상 비용이 한도에 닿으면 개인 에이전트가 멈춥니다. 0 은 한도 없음.</em></span>
        <span class="ps-inline"><input name="budgetUsd" type="number" min="0" step="1" inputmode="decimal" value="${use.month.budgetUsd || 0}"><button class="ib-btn pri">저장</button></span></label></form>
      <p class="ps-help">비용은 토큰 수에 공개 단가를 곱한 <b>예상값</b>입니다(캐시 쓰기는 입력 단가의 1.25배, 웹 검색은 1회 $0.01 로 계산). 실제 청구액과 잔액은 Claude Console 에서 확인하세요. 대화 내용은 기록하지 않고 토큰 수만 남깁니다. ANA 코딩 채팅(구독)의 사용량은 여기에 들어가지 않습니다.</p>`;
  }
  async function loadUsage() { try { use = await call('GET', `/usage?days=${days}`); } catch (e) { usage.innerHTML = `<div class="card ps-card">${esc(e.message)}</div>`; return; } renderUsage(); }
  usage.addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await call('POST', '/settings', { budgetUsd: Number(new FormData(e.target).get('budgetUsd')) }); say('예산 한도를 저장했습니다.'); loadUsage(); } catch (x) { say(x.message); }
  });
  usage.addEventListener('change', (e) => { if (e.target.classList.contains('ps-range')) { days = Number(e.target.value); localStorage.setItem('pa-usage-days', days); loadUsage(); } });
  usage.addEventListener('click', (e) => { if (e.target.closest('[data-a="refresh"]')) loadUsage(); });
  // 막대 위 설명: 마우스를 올리거나 키보드로 옮겨 가면 그 날의 값
  const tip = (e) => {
    const col = e.target.closest && e.target.closest('.ps-col'), box = usage.querySelector('.ps-tip'); if (!box) return;
    if (!col || e.type === 'mouseout' || e.type === 'focusout') { box.hidden = true; return; }
    box.textContent = col.dataset.tip; box.hidden = false;
    const c = col.getBoundingClientRect(), p = col.parentElement.getBoundingClientRect();
    box.style.left = Math.min(Math.max(c.left - p.left + c.width / 2, box.offsetWidth / 2), p.width - box.offsetWidth / 2) + 'px';
  };
  ['mouseover', 'mouseout', 'focusin', 'focusout'].forEach((t) => usage.addEventListener(t, tip));

  // 갈래가 보일 때 불러온다
  const refresh = () => { if (!view.classList.contains('on')) return; if (!settings.hidden) loadSettings(); if (!usage.hidden) loadUsage(); };
  new MutationObserver(refresh).observe(view, { attributes: true, attributeFilter: ['class'] });
  for (const el of [settings, usage]) new MutationObserver(refresh).observe(el, { attributes: true, attributeFilter: ['hidden'] });
  refresh();
})();
