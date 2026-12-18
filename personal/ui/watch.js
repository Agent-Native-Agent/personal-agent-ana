/* 변경 감시 — Work 탭의 세션 목록 위 고정 항목. 확인할 제안 · 판단 기록 · 감시 대상을 보여 준다.
   "내 데이터"와 "예제 재생"(기록된 모델 응답, 내 데이터와 분리)을 전환한다. */
(() => {
  'use strict';
  const root = document.getElementById('personalRoot'), side = root && root.querySelector('.pa-side');
  if (!side || root.querySelector('.pa-watch')) return;
  const API = '/api/personal/watch';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = (s) => (typeof mdHtml === 'function' ? mdHtml(s) : esc(s).replace(/\n/g, '<br>'));
  const say = (m) => (typeof toast === 'function' ? toast(m) : console.log(m));
  const when = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString([], { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const val = (k, v) => (/^\d{4,}$/.test(v) ? `${Number(v).toLocaleString()}원` : v);
  const VERDICT = { act: '제안', silent: '침묵', hold: '보류', withdraw: '철회' }, STATUS = { pending: '결정 대기', approved: '승인함', rejected: '거절함', withdrawn: '철회됨' };
  const SOURCE = { mail: '메일', file: '파일', calendar: '일정', message: '메신저' };
  const TOOL = { events__read: '이벤트 원문 읽기', events__search: '이전 이벤트 검색', agreements__list: '감시 대상 조회', agreements__get: '감시 대상 상세 · 이력 조회', decisions__list: '지난 결정 조회', write_file: '결과물 작성', report__submit: '판단 제출', write_todos: '계획 세우기', read_file: '파일 읽기', task: '영향 검토 맡기기', edit_file: '결과물 고치기' };
  async function call(method, path, body) {
    const r = await fetch(API + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `요청 실패 (${r.status})`); return j;
  }

  const item = document.createElement('button');
  item.className = 'pa-sess pa-watch-item'; item.innerHTML = '<span class="pa-sess-t">변경 감시<i class="pa-watch-n" hidden></i></span><span class="pa-sess-s">등록한 값이 바뀌면 알림</span>';
  side.prepend(item);
  const pane = document.createElement('section'); pane.className = 'pa-watch'; pane.setAttribute('aria-label', '변경 감시');
  pane.innerHTML = `<header class="pa-head"><button class="pa-icon pa-burger" data-act="openSide" aria-label="세션 목록">☰</button><div class="pa-title"><b>변경 감시</b><span data-w="sub"></span></div>
    <div class="pw-seg" role="group" aria-label="데이터"><button data-space="mine">내 데이터</button><button data-space="demo">예제 재생</button></div></header><div class="pw-body" data-w="body"></div><dialog class="pa-dialog wide" data-w="dialog"></dialog>`;
  root.appendChild(pane);
  const w = (n) => pane.querySelector(`[data-w="${n}"]`), dialog = w('dialog');
  let space = 'mine', data = null, sig = '', editing = '', draft = null, told = null, opened = new Set();

  const changeTable = (r) => `<table class="pw-diff"><thead><tr><th>대상</th><th>항목</th><th>기존</th><th>변경</th></tr></thead><tbody>${r.changes.map((c) => `<tr><td>${esc(c.title)}</td><td>${esc(c.field)}</td><td><del>${esc(val(c.field, c.from))}</del></td><td><b>${esc(val(c.field, c.to))}</b>${c.line ? `<small class="pw-src">원문 “${esc(c.line)}”</small>` : ''}</td></tr>`).join('')}</tbody></table>`;
  // 승인한 글을 사용자의 메일 앱에서 연다 — 보내기는 사용자가 직접 누른다
  const addr = (to) => (/[^\s<>()",;]+@[^\s<>()",;]+/.exec(to) || [''])[0];
  const sendBtns = (r) => `<div class="pw-btns"><button class="pa-btn" data-copy="${esc(r.id)}">복사</button>${addr(r.action.to) ? `<a class="pa-btn pri" href="mailto:${esc(encodeURIComponent(addr(r.action.to)).replace('%40', '@'))}?subject=${encodeURIComponent(r.action.subject)}&amp;body=${encodeURIComponent(r.action.body)}">메일 앱으로 열기</a>` : ''}${space === 'mine' && data.gmailReady ? (r.action.draftAt ? '<span class="pw-src">Gmail 초안으로 저장함</span>' : `<button class="pa-btn" data-draft="${esc(r.id)}">${r.source && r.source.inGmail && addr(r.source.from) === addr(r.action.to) ? 'Gmail 답장 초안 저장' : 'Gmail 초안 저장'}</button>`) : ''}</div>`;
  const holdCard = (r) => `<article class="pw-card hold" data-run="${esc(r.id)}"><h3>${esc(r.headline)}</h3><p>${esc(r.reason)}</p>${r.source ? `<p class="pw-src">${esc(r.source.from || '')} · ${esc(r.source.subject)}</p>` : ''}${space === 'mine' ? '<div class="pw-btns"><button class="pa-btn" data-ack>확인함</button><button class="pa-btn pri" data-retry>다시 판단</button></div>' : ''}</article>`;
  // 서버가 반려한 이유(모델에게는 영어로 돌려준다)를 화면에는 우리말로 적는다
  const WHY = { '근거 인용': '원문에 없는 문장을 인용함', '등록 값 대조': '등록한 항목 · 형식과 맞지 않음', '중복 알림': '이미 알린 변경', '금액 한도': '한도와 행동이 맞지 않음', '받는 사람': '등록된 상대나 승인자가 아닌 주소', '결과물': '결과물을 작성하지 않음', '행동': '행동에 필요한 값이 빠짐', '형식': '필수 항목이 빠짐', '철회 대상': '철회할 수 없는 제안', '철회 권한': '상대가 아닌 사람의 철회', '정정 안내': '보낸 요청을 정정하는 글이 빠짐', '침묵 재확인': '처음 보는 금액 · 날짜 · 시각이 있어 다시 확인시킴', '보낸 사람': '보낸 사람 칸에 주소가 둘 이상', '승인자의 답': '거절로 읽히는 말이 있어 다시 확인시킴', '보낼 글의 값': '원문 · 등록 값에 없는 값을 약속함', '영향 검토': '제출한 값을 영향 검토에 맡기지 않음', '작성 규칙': '검토 뒤에 작성 규칙을 읽지 않음', '한도 노출': '상대에게 보낼 글에 한도 금액이 들어 있음', '통화': '원문의 통화가 등록 값과 다름', '충돌 확인': '영향 검토에서 충돌을 찾았는데 수락하려 함', '승인 대상': '어느 승인 요청에 대한 답인지 다시 확인시킴', '승인 금액': '승인자의 답에 다른 금액이 있어 다시 확인시킴' };
  for (const [o, n] of [['대장 대조', '등록 값 대조'], ['결재 한도', '금액 한도'], ['결재자의 답', '승인자의 답'], ['결재 대상', '승인 대상'], ['결재 금액', '승인 금액']]) WHY[o] = WHY[n];   // 이름을 바꾸기 전의 기록
  const EXAMPLES = [['대관 계약', '계약', 'Riverside Hall', '금액: 2400000\n시작: 2027-01-15 13:00\n종료: 2027-01-15 18:00\n장소: 3층 세미나홀'], ['항공 예약', '예약', 'Example Air', '출발: 2027-02-03 09:40\n편명: EX 721\n요금: 380000'], ['구독 서비스', '구독', 'Example Cloud', '월 요금: 22000\n결제일: 매월 5일\n요금제: Pro'], ['과제 마감', '마감', 'Bob 교수', '마감: 2027-03-12 18:00\n분량: 10쪽\n제출처: 학과 게시판']];
  const why = (c) => (c.ok ? c.detail || '' : WHY[c.check] || (/^원문 값/.test(c.check) ? '새 값이 원문에서 확인되지 않음' : /^금액 단위/.test(c.check) ? '기존 값과 20배 넘게 차이 나 단위와 통화를 다시 확인시킴' : /^값의 모양/.test(c.check) ? '값에 설명이나 주장이 섞여 있을 수 있어 다시 확인시킴' : /^값의 근거/.test(c.check) ? '새 값이 적힌 문장을 인용하지 않음' : ''));
  const day = (d) => { const n = Math.round((Date.parse(`${d}T00:00:00`) - new Date().setHours(0, 0, 0, 0)) / 864e5); return n < 0 ? '기한 지남' : n === 0 ? '오늘까지' : `${n}일 남음`; };
  const due = (r) => (r.replyBy ? `<p class="pw-due">회신 기한 ${esc(r.replyBy)}${space === 'mine' ? ` · ${day(r.replyBy)}` : ''}</p>` : '');
  const warn = (r) => ((r.action && r.action.warnings) || []).map((x) => `<p class="pw-warn">확인 필요 · ${esc(x)}</p>`).join('') + (r.action && (r.action.limits || []).length ? `<p class="pw-src">금액 한도 관련 검토 · ${esc(r.action.limits.join(' / '))}</p>` : '') + (r.action && (r.action.tight || []).length ? `<p class="pw-src">여유 적음 · ${esc(r.action.tight.join(' / '))}</p>` : '') + (r.action && (r.action.requested || []).length ? `<p class="pw-src">상대에게 요청하는 값 · ${esc(r.action.requested.join(', '))}</p>` : '');
  const SKILL = { 'accept-change': '변경 수락', 'ask-alternative': '대안 요청', 'request-approval': '승인 요청' };
  const stepName = (s) => { const k = s.tool === 'read_file' && /^\/skills\/([\w-]+)/.exec((s.input || {}).file_path || ''); return k ? `작성 규칙 읽기 — ${SKILL[k[1]] || k[1]}` : TOOL[s.tool] || s.tool; };
  // 검토 담당이 정해진 형식으로 답한 결과
  const impact = (s) => { let j; try { j = s.tool === 'task' && s.ok !== false && JSON.parse(s.output); } catch { return ''; } if (!j || !Array.isArray(j.collisions)) return ''; const n = { agreement: '다른 감시 대상', criterion: '내 기준', limit: '금액 한도' }; return `<small>검토 결과: ${j.collisions.length ? j.collisions.map((x) => `충돌(${n[x.kind] || ''}) ${esc(x.detail)}`).join(' / ') : '충돌 없음'}${(j.tight || []).length ? ` · 여유 적음: ${esc(j.tight.join(' / '))}` : ''}</small>`; };
  const trace = (r) => `<div class="pw-trace">
      ${r.source ? `<h5>입력</h5><p class="pw-src">${esc(SOURCE[r.source.source] || '')} · ${esc(r.source.from || '보낸 사람 없음')} · ${esc(r.source.subject)}</p><pre>${esc(r.source.body)}</pre>` : ''}
      ${r.evidence.length ? `<h5>근거 인용</h5><ul>${r.evidence.map((x) => `<li>“${esc(x.quote)}” <span>${esc(x.source)}</span></li>`).join('')}</ul>` : ''}
      <h5>에이전트 단계</h5>${r.steps.length ? `<ol>${r.steps.map((s) => `<li class="${s.ok === false ? 'no' : ''}">${esc(s.by ? '영향 검토 담당 · ' : '')}${esc(stepName(s))}${s.ok === false ? ` — ${s.tool === 'report__submit' ? '서버 검증에서 반려' : /Wait for the impact check/.test(s.output || '') ? '영향 검토 뒤에 읽도록 반려' : '실패'}` : ''}${s.passed ? `<small>전달한 내용: ${esc(s.passed)}</small>` : ''}${impact(s)}</li>`).join('')}</ol>` : '<p>모델을 부르지 않음</p>'}
      ${(r.attempts || []).length ? `<h5>앞선 판단 ${r.attempts.length}회</h5><ul>${r.attempts.map((x) => `<li>${esc(x.headline)} — ${esc(x.reason)} <span>단계 ${x.steps.length} · 호출 ${x.calls}회${x.finishedAt ? ` · ${when(x.finishedAt)}` : ''}</span></li>`).join('')}</ul>` : ''}
      ${r.action && (r.action.log || []).length ? `<h5>결정 이력</h5><ul>${r.action.log.map((x) => `<li>${esc(STATUS[x.status] || x.status)} <span>${x.by === 'user' ? '사용자' : '상대의 철회 연락'} · ${when(x.at)}</span></li>`).join('')}</ul>` : ''}
      <h5>서버 검증</h5><ul class="pw-checks">${r.checks.map((c) => `<li class="${c.ok ? '' : 'no'}">${c.skipped ? '적용 안 함' : c.ok ? '통과' : '걸림'} · ${esc(c.check)}${why(c) ? ` <span>${esc(why(c))}</span>` : ''}</li>`).join('')}</ul>
      ${r.action && r.action.status === 'approved' ? `<h5>승인한 글${r.action.original ? ' (직접 고침)' : ''}</h5><div class="pw-mail"><div><b>${esc(r.action.label)}</b> <span>받는 사람 ${esc(r.action.to)}</span></div><div>${esc(r.action.subject)}</div><pre>${esc(r.action.body)}</pre></div>${sendBtns(r)}` : ''}
      ${r.basis ? `<h5>판단 당시 기준</h5><p class="pw-src">금액 한도 ${r.basis.approvalLimit ? `${r.basis.approvalLimit.toLocaleString()}원` : '없음'}${r.basis.criteria.length ? ` · ${r.basis.criteria.map(esc).join(' · ')}` : ''}</p>` : ''}
      ${space === 'mine' && r.status !== 'running' ? `<form class="pw-note" data-note="${esc(r.id)}"><input name="text" maxlength="300" required placeholder="다음부터 지킬 판단 기준 (예: 강연은 15시 전에 끝나야 함)" aria-label="다음부터 지킬 판단 기준"><button class="pa-btn">기준 저장</button></form>` : ''}
      ${r.calls ? `<p class="pw-src">${esc(r.model || '')} · 호출 ${r.calls}회 · 입력 ${r.usage.in.toLocaleString()} · 출력 ${r.usage.out.toLocaleString()} 토큰 · 약 $${r.usage.cost.toFixed(3)}</p>` : ''}</div>`;
  const pendingCard = (r) => `<article class="pw-card" data-run="${esc(r.id)}"><h3>${esc(r.headline)}</h3>${due(r)}<p>${esc(r.reason)}</p>${warn(r)}${r.changes.length ? changeTable(r) : ''}
      ${r.evidence.length ? `<div class="pw-quote"><b>원문 근거</b>${r.evidence.slice(0, 3).map((x) => `<q>${esc(x.quote)}</q>`).join('')}</div>` : ''}
      ${r.result ? `<details class="pw-more" data-k="res-${esc(r.id)}"><summary>결과물</summary><div class="md">${md(r.result)}</div></details>` : ''}
      <div class="pw-mail"><div><b>${esc(r.action.label)}</b> <span>받는 사람 ${esc(r.action.to)}</span></div>${editing === r.id ? `<input data-subject maxlength="200" aria-label="제목" value="${esc(draft ? draft.subject : r.action.subject)}"><textarea data-body rows="9" aria-label="보낼 글">${esc(draft ? draft.body : r.action.body)}</textarea>` : `<div>${esc(r.action.subject)}</div><pre>${esc(r.action.body)}</pre>`}</div>
      <div class="pw-btns">${space === 'demo' ? '<span class="pw-src">예제에서는 “다음”이 시나리오의 결정을 적용합니다.</span>' : `<button class="pa-btn" data-decide="reject">거절</button>${editing === r.id ? '<button class="pa-btn" data-edit="off">고치기 취소</button>' : '<button class="pa-btn" data-edit="on">글 고치기</button>'}<button class="pa-btn pri" data-decide="approve">${editing === r.id ? '고친 글로 승인' : '승인'}</button>`}</div></article>`;
  // 결정했지만 등록 값과 어긋난 채 남은 변경
  const openRow = (r) => `<article class="pw-card hold" data-run="${esc(r.id)}"><h3>${esc(r.headline)}</h3>${due(r)}<p>${r.verdict === 'withdraw' ? '상대가 변경을 취소했지만, 앞서 보낸 요청을 정정하는 글은 거절했습니다.' : r.action.status === 'rejected' ? '준비한 글은 거절했고 상대에게 답하지 않았습니다.' : `${esc(r.action.label)} 글을 확정한 뒤 답을 기다립니다.`}</p>${r.changes.length ? changeTable(r) : ''}
      ${space === 'mine' ? '<div class="pw-btns"><button class="pa-btn" data-settle="settled">' + (r.verdict === 'withdraw' ? '정리함' : '원래 값대로 정리함') + '</button>' + (r.changes.length ? '<button class="pa-btn" data-settle="applied">바뀐 값으로 수정</button>' : '') + (r.action.kind === 'approval_request' && r.action.status === 'approved' ? '<button class="pa-btn pri" data-granted>승인 받음</button>' : '') + '</div>' : ''}</article>`;

  const FIELD = { who: '사용자', goal: '목표', approvalLimit: '금액 한도', approver: '승인자', tone: '말투' };
  const notifyOn = () => { try { return localStorage.getItem('pw-notify') === '1' && 'Notification' in window && Notification.permission === 'granted'; } catch { return false; } };
  // 처음 열 때 있던 것은 알리지 않고, 그 뒤 새로 생긴 제안 · 보류만 알린다
  function tell(list) {
    if (told && notifyOn()) for (const r of list) if (!told.has(r.id)) { const n = new Notification(r.verdict === 'hold' ? '확인할 변경' : '결정할 변경', { body: r.headline, tag: r.id }); n.onclick = () => { window.focus(); window.paWatchOpen('mine'); }; }
    told = new Set(list.map((r) => r.id));
  }
  // 회신 기한이 오늘 · 내일이면 하루에 한 번 다시 알린다
  function remind(list) {
    if (!notifyOn()) return; const today = new Date().toDateString();
    for (const r of list) { const n = r.replyBy ? Math.round((Date.parse(`${r.replyBy}T00:00:00`) - new Date().setHours(0, 0, 0, 0)) / 864e5) : 9; if (n < 0 || n > 1) continue;
      try { const k = `pw-due-${r.id}`; if (localStorage.getItem(k) === today) continue; localStorage.setItem(k, today); } catch { continue; }
      const x = new Notification(n ? '회신 기한 내일까지' : '회신 기한 오늘까지', { body: r.headline, tag: `due-${r.id}` }); x.onclick = () => { window.focus(); window.paWatchOpen('mine'); }; }
  }
  function demoBar() {
    const d = data.demo; if (!d) return '';
    const next = d.steps[d.position];
    return `<div class="pw-demo"><div><b>${esc(d.title)}</b><span class="pw-src">지어낸 데이터 · 기록된 모델 응답 재생 · 검증과 승인은 실제 코드</span></div>
      <div class="pw-steps">${d.steps.map((s, i) => `<i class="${i < d.position ? 'done' : i === d.position ? 'now' : ''}" title="${esc(s.label)}"></i>`).join('')}</div>
      <div class="pw-btns"><button class="pa-btn pri" data-demo="next" ${next && !data.busy ? '' : 'disabled'}>${data.busy ? '판단하는 중' : next ? `다음: ${esc(next.label)}` : '끝'}</button>
      <button class="pa-btn" data-demo="a" ${data.busy ? 'disabled' : ''}>처음부터</button><button class="pa-btn" data-demo="b" ${data.busy ? 'disabled' : ''}>한도 500만 원으로</button><button class="pa-btn" data-demo="c" ${data.busy ? 'disabled' : ''}>판단 기준 추가</button></div></div>`;
  }
  function render() {
    const runs = data.runs, wait = runs.filter((r) => r.action && r.action.status === 'pending'), holds = runs.filter((r) => r.verdict === 'hold' && !r.ackAt), p = data.profile, left = runs.filter((r) => (data.open || []).includes(r.id));
    if (space === 'mine') { tell([...wait, ...holds]); remind([...wait, ...left]); const n = item.querySelector('.pa-watch-n'); const k = wait.length + holds.length; n.hidden = !k; n.textContent = k; }
    pane.querySelectorAll('[data-space]').forEach((b) => b.classList.toggle('on', b.dataset.space === space));
    w('sub').textContent = `감시 대상 ${data.agreements.length}건 · 판단 ${runs.length}건 · 침묵 ${runs.filter((r) => r.verdict === 'silent').length}건`;
    const now = JSON.stringify([space, data, editing]); if (now === sig) return; sig = now;
    const body = w('body'), top = body.scrollTop, ta = body.querySelector('[data-body]'), at = document.activeElement, focus = ta && at && at.closest('.pw-mail') ? [at.matches('[data-body]') ? '[data-body]' : '[data-subject]', at.selectionStart, at.selectionEnd] : null;
    if (ta) draft = { subject: body.querySelector('[data-subject]').value, body: ta.value };   // 고치는 중에 새 이벤트가 와도 쓰던 글을 지킨다
    body.innerHTML = `${demoBar()}
      ${wait.length ? `<section><h2>결정할 제안 ${wait.length}</h2>${wait.map(pendingCard).join('')}</section>` : ''}
      ${holds.length ? `<section><h2>확인 필요 ${holds.length}</h2>${holds.map(holdCard).join('')}</section>` : ''}
      ${left.length ? `<section><h2>미해결 변경 ${left.length}</h2>${left.map(openRow).join('')}</section>` : ''}
      <section><div class="pw-h"><h2>판단 기록</h2>${space === 'mine' ? '<button class="pa-btn" data-open="event">이벤트 넣기</button>' : ''}</div>
        ${runs.length ? `<div class="pw-runs">${runs.map((r) => `<details data-k="run-${esc(r.id)}"><summary><em class="v-${esc(r.status === 'running' ? 'run' : r.verdict)}">${r.status === 'running' ? '판단 중' : VERDICT[r.verdict] || ''}</em><span><b>${esc(r.headline || (r.source && r.source.subject) || '')}</b><small>${esc(r.reason)}</small></span><time>${esc(r.action ? STATUS[r.action.status] : '')}${r.action ? ' · ' : ''}${when(r.source ? r.source.at : r.at)}</time></summary>${trace(r)}</details>`).join('')}</div>`
    : `<p class="pw-empty">${space === 'mine' ? `아직 받은 이벤트가 없습니다. 감시 대상을 등록한 뒤 <code>${esc(data.inbox)}</code> 폴더에 메일이나 문서(.txt · .md · .json)를 넣거나, “이벤트 넣기”로 붙여 넣으세요.` : '“다음”을 누르면 첫 이벤트가 도착합니다.'}</p>`}</section>
      <section><div class="pw-h"><h2>감시 대상</h2>${space === 'mine' ? '<button class="pa-btn" data-open="agreement">대상 추가</button>' : ''}</div>
        ${data.agreements.length ? `<div class="pw-ags">${data.agreements.map((a) => `<div class="pw-ag"><div class="pw-h"><b>${esc(a.title)}${a.kind ? ` <i class="pw-kind">${esc(a.kind)}</i>` : ''}</b>${space === 'mine' ? `<button class="pa-link" data-open="agreement" data-id="${esc(a.id)}">수정</button>` : ''}</div><span class="pw-src">${esc([a.partner, a.contact].filter(Boolean).join(' · '))}</span><dl>${Object.entries(a.facts).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(val(k, v))}${(a.history || []).some((h) => h.field === k) ? ' <i>변경됨</i>' : ''}</dd>`).join('')}</dl></div>`).join('')}</div>` : '<p class="pw-empty">등록한 감시 대상이 없습니다.</p>'}</section>
      <section><div class="pw-h"><h2>내 기준</h2>${space === 'mine' ? '<button class="pa-btn" data-open="profile">수정</button>' : ''}</div>
        <dl class="pw-profile"><dt>사용자</dt><dd>${esc(p.who || '미입력')}</dd><dt>목표</dt><dd>${esc(p.goal || '미입력')}</dd><dt>금액 한도</dt><dd>${p.approvalLimit ? `${p.approvalLimit.toLocaleString()}원 · 초과 시 ${esc(p.approver || '승인자 미입력')}` : '없음'}</dd><dt>말투</dt><dd>${esc(p.tone || '미입력')}</dd>${data.notes.length ? `<dt>판단 기준</dt><dd>${data.notes.map((x) => `<div class="pw-noterow">${esc(x.text)}${space === 'mine' ? ` <button class="pa-link" data-rmnote="${esc(x.id)}">삭제</button>` : ''}</div>`).join('')}</dd>` : ''}</dl>
        ${space === 'mine' ? `<label class="pw-gmail"><input type="checkbox" data-gmail ${data.gmail ? 'checked' : ''}> Gmail 새 메일도 확인 <span class="pw-src">감시 대상에 주소가 있는 상대와 승인자의 메일만, 5분마다. Gmail 커넥터 로그인 필요</span></label><label class="pw-gmail"><input type="checkbox" data-notify ${notifyOn() ? 'checked' : ''}> 새 제안과 회신 기한을 브라우저 알림으로 받기 <span class="pw-src">이 화면이 열려 있는 동안</span></label>${data.osNotify === null || data.osNotify === undefined ? '' : `<label class="pw-gmail"><input type="checkbox" data-osnotify ${data.osNotify ? 'checked' : ''}> 화면을 닫아도 이 컴퓨터의 알림으로 받기 <span class="pw-src">새 제안 · 보류, 회신 기한 하루 전 · 당일 · 지난 다음 날. 잠금 화면에 제목이 보일 수 있음</span></label>`}${data.log && data.log.length ? `<details class="pw-more" data-k="log"><summary>직접 고친 내역 ${data.log.length}</summary><ul class="pw-checks">${data.log.map((x) => `<li>${esc(x.what)} <span>${when(x.at)} · ${esc(x.detail.title || x.detail.text || `${FIELD[x.detail.field] || x.detail.field}: ${x.detail.from || '없음'} → ${x.detail.to || '없음'}`)}</span></li>`).join('')}</ul></details>` : ''}` : ''}</section>`;
    body.querySelectorAll('details[data-k]').forEach((d) => { if (opened.has(d.dataset.k)) d.open = true; });
    body.scrollTop = top; if (focus && editing) { const x = body.querySelector(focus[0]); if (x) { x.focus({ preventScroll: true }); x.setSelectionRange(focus[1], focus[2]); } }
  }
  async function load() { try { data = await call('GET', `?space=${space}`); render(); } catch (e) { w('body').innerHTML = `<p class="pw-empty">${esc(e.message)}</p>`; } }
  let t = 0; window.addEventListener('pa-watch', () => { clearTimeout(t); t = setTimeout(load, 120); });
  const show = (on) => { root.classList.toggle('watching', on); item.classList.toggle('on', on); if (on) { root.classList.remove('side-open'); load(); } };
  item.addEventListener('click', (e) => { e.stopPropagation(); show(true); });
  side.addEventListener('click', (e) => { if (e.target.closest('.pa-list [data-id], [data-act="new"]')) show(false); });
  pane.addEventListener('toggle', (e) => { const k = e.target.dataset && e.target.dataset.k; if (k) e.target.open ? opened.add(k) : opened.delete(k); }, true);
  // Submissions 탭에서 바로 여는 길
  window.paWatchOpen = (s) => { space = s === 'demo' ? 'demo' : 'mine'; const tab = document.querySelector('.tab[data-view="work"]'); if (tab && typeof selectTab === 'function') selectTab(tab); show(true); };

  const field = (label, name, value = '', attr = '') => `<label>${label}<input name="${name}" value="${esc(value)}" ${attr}></label>`;
  function open(kind, id) {
    const a = id ? data.agreements.find((x) => x.id === id) : null, p = data.profile;
    const forms = {
      event: ['이벤트 넣기', `<label>종류<select name="source"><option value="mail">메일</option><option value="message">메신저</option><option value="calendar">일정 변경</option><option value="file">문서</option></select></label>${field('보낸 사람', 'from')}${field('제목', 'subject')}<label>내용<textarea name="body" rows="8" required></textarea></label>`, '판단하기'],
      agreement: [a ? '대상 수정' : '대상 추가', `${a ? '' : '<details class="pw-fill"><summary>확정 메일로 채우기</summary><label>메일 붙여 넣기 — “항목: 값”으로 적힌 줄을 옮깁니다<textarea data-mail rows="5" placeholder="보낸 사람: Riverside Hall &lt;hall@example.com&gt;&#10;제목: 워크숍 대관 확정&#10;금액: 2,400,000원"></textarea></label><button type="button" class="pa-btn" data-fill>아래 칸 채우기</button><p class="pw-src" data-note></p></details>'}${a ? '' : `<div class="pw-ex"><span class="pw-src">예시</span>${EXAMPLES.map((x, i) => `<button type="button" class="pa-link" data-ex="${i}">${x[0]}</button>`).join('')}</div>`}${field('이름', 'title', a && a.title, 'required placeholder="워크숍 대관"')}${field('분류', 'kind', a && a.kind, 'list="pw-kinds" placeholder="계약 · 예약 · 구독 · 마감 · 일정"')}<datalist id="pw-kinds"><option>계약</option><option>예약</option><option>구독</option><option>마감</option><option>일정</option></datalist>${field('상대', 'partner', a && a.partner)}${field('상대 메일 주소', 'contact', a && a.contact, 'placeholder="user@example.com"')}<label>지켜볼 값 — 한 줄에 하나(항목: 값)<textarea name="facts" rows="6" required placeholder="금액: 2400000&#10;시작: 2027-01-15 13:00">${esc(a ? Object.entries(a.facts).map(([k, v]) => `${k}: ${v}`).join('\n') : '')}</textarea></label>`, '저장'],
      profile: ['내 기준', `${field('사용자', 'who', p.who)}${field('목표', 'goal', p.goal)}${field('금액 한도(원, 0 = 없음)', 'approvalLimit', p.approvalLimit, 'type="number" min="0"')}${field('승인자', 'approver', p.approver)}${field('말투', 'tone', p.tone)}`, '저장'],
    };
    const [title, html, ok] = forms[kind];
    dialog.innerHTML = `<form class="pw-form"><h3>${title}</h3>${html}<div class="pw-btns">${a ? '<button type="button" class="pa-btn danger" data-del>삭제</button><span></span>' : ''}<button type="button" class="pa-btn" data-close>닫기</button><button class="pa-btn pri">${ok}</button></div></form>`;
    const form = dialog.querySelector('form');
    form.onsubmit = async (e) => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(form));
      if (kind === 'agreement') { if (a) v.id = a.id; v.facts = Object.fromEntries(v.facts.split('\n').map((l) => l.split(/:(.*)/s)).filter((x) => x[1] !== undefined && x[0].trim()).map((x) => [x[0].trim(), x[1].trim()])); }
      try { data = await call('POST', kind === 'event' ? '/events' : kind === 'agreement' ? '/agreements' : '/profile', v); dialog.close(); render(); } catch (x) { say(x.message); }
    };
    dialog.onclick = async (e) => { if (e.target.closest('[data-close]')) dialog.close();
      const ex = e.target.closest('[data-ex]'); if (ex) { const x = EXAMPLES[ex.dataset.ex]; form.elements.title.value = x[0]; form.elements.kind.value = x[1]; form.elements.partner.value = x[2]; form.elements.facts.value = x[3]; }
      if (e.target.closest('[data-fill]')) { try { const d = await call('POST', '/agreements/draft', { text: dialog.querySelector('[data-mail]').value }), rows = Object.entries(d.facts).map(([k, v]) => `${k}: ${v}`);
        for (const k of ['title', 'partner', 'contact']) if (d[k]) form.elements[k].value = d[k]; if (rows.length) form.elements.facts.value = rows.join('\n'); const note = form.querySelector('[data-note]'); note.innerHTML = [rows.length ? `${rows.length}개 항목을 채움. 확인한 뒤 저장` : '“항목: 값”으로 적힌 줄이 없어 채우지 못함. 직접 입력 필요', d.check.length ? `날짜 형식 확인(2027-01-15 13:00처럼): ${d.check.join(', ')}` : '', d.left.length ? `옮기지 않은 줄: ${d.left.join(' / ')}` : ''].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join(''); } catch (x) { say(x.message); } } if (e.target.closest('[data-del]')) { try { data = await call('DELETE', `/agreements/${a.id}`, {}); dialog.close(); render(); } catch (x) { say(x.message); } } };
    dialog.showModal();
  }
  pane.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || b.closest('dialog')) return;
    try {
      if (b.dataset.space) { space = b.dataset.space; return load(); }
      if (b.dataset.open) return open(b.dataset.open, b.dataset.id);
      if (b.dataset.demo) { b.disabled = true; data = await call('POST', b.dataset.demo === 'next' ? '/demo/next' : '/demo/reset', { variant: b.dataset.demo }); return render(); }
      if (b.dataset.copy) { const r = data.runs.find((x) => x.id === b.dataset.copy); await navigator.clipboard.writeText(`${r.action.subject}\n\n${r.action.body}`); return say('복사했습니다.'); }
      if (b.dataset.draft) { b.disabled = true; data = await call('POST', `/runs/${b.dataset.draft}/draft`, {}); render(); return say('Gmail 초안으로 저장했습니다. 보내기는 Gmail 에서 직접 누릅니다.'); }
      if (b.dataset.edit) { const x = w('body').querySelector('[data-body]'); if (x) x.remove(); draft = null; editing = b.dataset.edit === 'on' ? b.closest('[data-run]').dataset.run : ''; return render(); }
      if ('granted' in b.dataset) { if (!confirm('승인자에게서 승인을 받으셨나요? 확인하면 상대에게 보낼 확정 회신을 준비합니다.')) return; b.disabled = true; data = await call('POST', `/runs/${b.closest('[data-run]').dataset.run}/granted`, {}); return render(); }
      if ('retry' in b.dataset) { b.disabled = true; data = await call('POST', `/runs/${b.closest('[data-run]').dataset.run}/retry`, {}); return render(); }
      if (b.dataset.settle) { const r = data.runs.find((x) => x.id === b.closest('[data-run]').dataset.run), lim = data.profile.approvalLimit; if (b.dataset.settle === 'applied' && lim && r.action.kind === 'approval_request' && !confirm(`금액 한도 ${lim.toLocaleString()}원을 넘는 변경입니다. 감시 대상을 바뀐 값으로 고칠까요?`)) return;
        data = await call('POST', `/runs/${b.closest('[data-run]').dataset.run}/settle`, { outcome: b.dataset.settle }); render(); return say(b.dataset.settle === 'applied' ? '등록 값을 고쳤습니다.' : '정리했습니다.'); }
      if ('ack' in b.dataset) { data = await call('POST', `/runs/${b.closest('[data-run]').dataset.run}/ack`, {}); return render(); }
      if (b.dataset.rmnote) { data = await call('DELETE', `/notes/${b.dataset.rmnote}`, {}); return render(); }
      if (b.dataset.decide) { b.disabled = true; const card = b.closest('[data-run]'), ta = card.querySelector('[data-body]'), sj = card.querySelector('[data-subject]'); data = await call('POST', `/runs/${b.closest('[data-run]').dataset.run}/${b.dataset.decide}`, ta ? { subject: sj.value, body: ta.value } : {}); if (ta) { ta.remove(); editing = ''; draft = null; } if (b.dataset.decide === 'approve') opened.add(`run-${b.closest('[data-run]').dataset.run}`); render(); say(b.dataset.decide === 'approve' ? '승인했습니다. 판단 기록에서 메일 앱으로 열 수 있습니다.' : '거절했습니다. 상대에게 답할 때까지 “미해결 변경”에 남습니다.'); }
    } catch (x) { say(x.message); load(); }
  });
  pane.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-note]'); if (!f) return; e.preventDefault();
    try { data = await call('POST', '/notes', { text: f.elements.text.value, run: f.dataset.note }); render(); say('저장했습니다. 다음 판단부터 반영합니다.'); } catch (x) { say(x.message); }
  });
  pane.addEventListener('change', async (e) => { if (e.target.matches('[data-notify]')) { let ok = e.target.checked; if (ok && 'Notification' in window) ok = (await Notification.requestPermission()) === 'granted'; try { localStorage.setItem('pw-notify', ok ? '1' : '0'); } catch {} if (e.target.checked && !ok) say('브라우저 설정에서 알림을 허용해 주세요.'); e.target.checked = ok; return; } if (e.target.matches('[data-osnotify]')) { try { data = await call('POST', '/notify', { on: e.target.checked }); render(); } catch (x) { say(x.message); } return; } if (!e.target.matches('[data-gmail]')) return; try { data = await call('POST', '/gmail', { on: e.target.checked }); render(); } catch (x) { say(x.message); } });
  load();
})();
