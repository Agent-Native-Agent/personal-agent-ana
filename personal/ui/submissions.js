/* Submissions 탭 — Work 다음. submissions/<id>/ 에 있는 출품 자료(설명서 · 영상 · 실행 기록 · 제출 요건)를 보여 준다. */
(() => {
  'use strict';
  const menu = document.getElementById('tabMenu'), workTab = menu && menu.querySelector('.tab[data-view="work"]'), workView = document.getElementById('workView');
  if (!workTab || !workView || typeof TABS === 'undefined' || typeof selectTab !== 'function' || document.getElementById('submissionsView')) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tab = document.createElement('button');
  tab.className = 'tab'; tab.dataset.view = 'submissions'; tab.setAttribute('role', 'tab'); tab.setAttribute('aria-selected', 'false'); tab.textContent = 'Submissions';
  workTab.after(tab); tab.onclick = () => selectTab(tab);
  const view = document.createElement('section'); view.className = 'view'; view.id = 'submissionsView'; view.setAttribute('role', 'tabpanel');
  view.innerHTML = '<div class="wrap pd sb"></div>'; workView.after(view);
  TABS.splice(TABS.indexOf('work') + 1, 0, 'submissions');
  const box = view.firstElementChild, VERDICT = { act: '행동', silent: '침묵', hold: '보류', withdraw: '철회' }, STATUS = { pending: '결정 대기', approved: '승인', rejected: '거절', withdrawn: '철회됨' };
  const size = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1e3))}KB`);
  function left(deadline) { const ms = Date.parse(deadline) - Date.now(); if (!(ms > 0)) return '마감됨'; const d = Math.floor(ms / 864e5); return d ? `마감까지 ${d}일 ${Math.floor(ms % 864e5 / 36e5)}시간` : `마감까지 ${Math.floor(ms / 36e5)}시간`; }
  function one(s) {
    const url = (f) => `/api/personal/submissions/${s.id}/file/${f}`, video = s.documents.find((d) => d.ready && /\.mp4$/.test(d.file)), c = s.competition;
    return `<div class="card pd-card sb-head"><span class="pw-src"><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}</a> · ${esc(left(c.deadline))}</span>
        <h2>${esc(s.title)}</h2>${s.statement ? `<p class="sb-state">${esc(s.statement)}</p>` : ''}<p>${esc(s.summary)}</p><dl class="pw-profile"><dt>팀명</dt><dd>${s.team ? esc(s.team) : '<b class="sb-todo">미정 — 제출 전 입력 필요</b>'}</dd>${c.host ? `<dt>대회</dt><dd>${esc(c.host)}</dd>` : ''}<dt>대상</dt><dd>${esc(s.user)}</dd></dl>
        <div class="pw-btns sb-l"><button class="pa-btn pri" data-demo>예제 재생</button>${s.documents.filter((d) => d.ready).map((d) => `<a class="pa-btn" href="${esc(url(d.file))}" target="_blank" rel="noopener">${esc(d.label)} <small>${size(d.size)}</small></a>`).join('')}</div></div>
      ${video ? `<section class="card pd-card"><h3>시연 영상</h3><video controls preload="metadata" playsinline src="${esc(url(video.file))}"></video></section>` : ''}
      <section class="card pd-card"><h3>제출 요건</h3><table class="sb-t"><tbody>${s.requirements.map((r) => `<tr><td><em class="${r.done ? 'ok' : 'todo'}">${r.done ? '완료' : '남음'}</em></td><th>${esc(r.name)}</th><td>${esc(r.note)}</td></tr>`).join('')}</tbody></table></section>
      <section class="card pd-card"><h3>심사 기준별 근거</h3><table class="sb-t"><tbody>${s.criteria.map((r) => `<tr><th>${esc(r.name)} <small>${r.points}점</small></th><td>${esc(r.evidence)}</td></tr>`).join('')}</tbody></table></section>
      <section class="card pd-card"><h3>핵심 실행 기록 ${s.records.length}건</h3><table class="sb-t"><tbody>${s.records.map((r) => `<tr><td><em class="v-${esc(r.run.verdict)}">${VERDICT[r.run.verdict]}</em></td><th>${esc(r.label)}</th><td>${esc(r.run.reason)}${r.run.action ? `<small>${esc(r.run.action.label)} · ${STATUS[r.run.action.status]}</small>` : ''}</td><td><a href="${esc(url(r.file))}" target="_blank" rel="noopener">원본</a></td></tr>`).join('')}</tbody></table></section>
      <section class="card pd-card"><h3>알려진 한계</h3><ul>${s.limits.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
  }
  async function load() {
    try {
      const r = await fetch('/api/personal/submissions'); if (!r.ok) throw new Error(`불러오지 못했습니다 (${r.status})`);
      const list = (await r.json()).submissions; box.innerHTML = list.length ? list.map(one).join('') : '<div class="card pd-card"><p>등록한 출품이 없습니다.</p></div>';
    } catch (e) { box.innerHTML = `<div class="card pd-card"><p>${esc(e.message)}</p></div>`; }
  }
  view.addEventListener('click', (e) => { if (e.target.closest('[data-demo]') && window.paWatchOpen) window.paWatchOpen('demo'); });
  if (typeof REFRESH_TAB !== 'undefined') REFRESH_TAB.submissions = load;
  const boot = window.__paBoot || { hash: location.hash, tab: '' };
  if (/^#\/submissions\b/.test(boot.hash) || (boot.tab === 'submissions' && !/^#\/[a-z]/.test(boot.hash))) selectTab(tab);
})();
