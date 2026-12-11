/* Design 탭 — PRD 와 Work 사이. 지금의 구조 설계(docs/personal-agent/DESIGN.md)와 그림을 보여 준다.
   dashboard.html 은 고치지 않는다: 탭 버튼과 화면을 실행 중에 끼우고, 대시보드의 탭 목록(TABS)에 올린다.
   그림은 diagram-svg 스킬로 만든 SVG(라이트/다크 두 벌)를 테마에 맞춰 넣는다. */
(() => {
  'use strict';
  const menu = document.getElementById('tabMenu'), prdTab = menu && menu.querySelector('.tab[data-view="prd"]'), workView = document.getElementById('workView');
  if (!prdTab || !workView || typeof TABS === 'undefined' || typeof selectTab !== 'function' || document.getElementById('designView')) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = (s) => (typeof mdHtml === 'function' ? mdHtml(s) : esc(s).replace(/\n/g, '<br>'));

  // 탭 버튼(PRD 다음)과 화면(Work 앞)
  const tab = document.createElement('button');
  tab.className = 'tab'; tab.dataset.view = 'design'; tab.setAttribute('role', 'tab'); tab.setAttribute('aria-selected', 'false'); tab.textContent = 'Design';
  prdTab.after(tab); tab.onclick = () => selectTab(tab);
  const view = document.createElement('section');
  view.className = 'view'; view.id = 'designView'; view.setAttribute('role', 'tabpanel');
  view.innerHTML = '<div class="wrap pd"><div class="toolbar"><span class="cnt" data-el="meta"></span><span class="sp"></span><button class="ib-btn" data-a="ask">Ask the agent</button><button class="ib-btn" data-a="refresh">Refresh</button></div><nav class="pd-toc" data-el="toc" aria-label="목차"></nav><div data-el="body"></div></div>';
  workView.before(view);
  TABS.splice(TABS.indexOf('prd') + 1, 0, 'design');
  const q = (n) => view.querySelector(`[data-el="${n}"]`);

  let doc = null;
  const mode = () => (document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light');
  // 우리 저장소의 SVG 만 넣는다. 그래도 스크립트·바깥 참조는 걷어 낸다.
  function cleanSvg(text) {
    const t = document.createElement('template'); t.innerHTML = text;
    const svg = t.content.querySelector('svg'); if (!svg) return null;
    svg.querySelectorAll('script, foreignObject, iframe, object, embed').forEach((n) => n.remove());
    svg.querySelectorAll('*').forEach((n) => [...n.attributes].forEach((a) => { if (/^on/i.test(a.name) || (/href$/i.test(a.name) && !a.value.startsWith('#'))) n.removeAttribute(a.name); }));
    return svg;
  }
  function paintDiagrams() {
    if (!doc) return;
    view.querySelectorAll('[data-diagram]').forEach((box) => {
      const d = doc.diagrams[box.dataset.diagram], want = mode();
      if (box.dataset.mode === want) return;
      const svg = d && cleanSvg(d[want] || d.light);
      box.replaceChildren(svg || Object.assign(document.createElement('p'), { className: 'pd-miss', textContent: `그림 "${box.dataset.diagram}" 을 찾지 못했습니다 — scripts/design-render.sh 로 다시 만드세요.` }));
      box.dataset.mode = want;
    });
  }
  function render() {
    if (!doc.md) { q('body').innerHTML = '<div class="card pd-card"><p>아직 Design 문서가 없습니다. ANA 채팅에서 "구조 설계를 Design 에 정리해 줘"라고 하면 만들어 줍니다.</p></div>'; q('toc').innerHTML = ''; return; }
    // "## " 구역마다 카드 하나. 그림 자리({{diagram:이름}})는 문단에서 떼어 그림 칸으로 바꾼다.
    const parts = doc.md.split(/\n(?=## )/), head = parts.shift();
    const section = (text) => text.split(/\n?\{\{((?:diagram|shot):[a-z0-9-]+)\}\}\n?/).map((chunk, i) => (i % 2
      ? (chunk.startsWith('shot:') ? `<figure class="pd-shot"><a href="/api/personal/design/shot/${esc(chunk.slice(5))}.png" target="_blank" rel="noopener"><img src="/api/personal/design/shot/${esc(chunk.slice(5))}.png" alt="화면: ${esc(chunk.slice(5))}" loading="lazy"></a></figure>` : `<figure class="pd-fig" data-diagram="${esc(chunk.slice(8))}"></figure>`)
      : (chunk.trim() ? `<div class="md">${md(chunk)}</div>` : ''))).join('');
    const title = (text) => (/^## (.+)$/m.exec(text) || [, ''])[1];
    q('body').innerHTML = `<div class="card pd-card pd-head">${section(head)}</div>` + parts.map((p, i) => `<section class="card pd-card" id="pd-s${i}">${section(p)}</section>`).join('');
    q('toc').innerHTML = parts.map((p, i) => `<button data-to="pd-s${i}">${esc(title(p))}</button>`).join('');
    const when = new Date(doc.updatedAt);
    q('meta').textContent = isNaN(when) ? '' : `구조 설계 · 고친 날 ${when.toLocaleDateString()}`;
    paintDiagrams();
  }
  async function load() {
    try {
      const r = await fetch('/api/personal/design');
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? '이 화면은 주인만 볼 수 있습니다.' : `불러오지 못했습니다 (${r.status})`);
      doc = await r.json(); render();
    } catch (e) { q('body').innerHTML = `<div class="card pd-card"><p>${esc(e.message)}</p></div>`; }
  }
  view.addEventListener('click', (e) => {
    const to = e.target.closest('[data-to]'); if (to) { const s = document.getElementById(to.dataset.to); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const a = e.target.closest('[data-a]'); if (!a) return;
    if (a.dataset.a === 'refresh') load();
    if (a.dataset.a === 'ask') {
      const box = document.getElementById('input'); if (!box || typeof openChat !== 'function') return;
      box.value = '[Design] 지금 코드의 구조를 보고 docs/personal-agent/DESIGN.md 와 그림(design/diagrams.js → scripts/design-render.sh)을 맞게 고쳐 주세요. 달라진 점: ';
      openChat(); setTimeout(() => { if (typeof autoGrow === 'function') autoGrow(); box.focus(); box.setSelectionRange(box.value.length, box.value.length); }, 80);
    }
  });
  // 테마가 바뀌면 그림도 바꾼다
  new MutationObserver(paintDiagrams).observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
  if (typeof REFRESH_TAB !== 'undefined') REFRESH_TAB.design = load;
  // 주소(#/design)나 지난번에 연 탭이 Design 이면 지금 연다 — 대시보드가 처음 열 때는 이 탭이 아직 없었다.
  const boot = window.__paBoot || { hash: location.hash, tab: '' };
  if (/^#\/design\b/.test(boot.hash) || (boot.tab === 'design' && !/^#\/[a-z]/.test(boot.hash))) selectTab(tab);
})();
