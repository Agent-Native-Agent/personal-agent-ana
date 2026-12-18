/* 개인 에이전트 화면 — Work 탭(#personalRoot)에 올라간다. 왼쪽: 세션 목록, 오른쪽: 채팅.
   대시보드의 색·글꼴 변수와 mdHtml(마크다운)을 그대로 쓴다. 이 파일은 dashboard.html 을 고치지 않는다. */
(() => {
  'use strict';
  // System 탭의 Settings · Usage 갈래와 Design 탭(따로 떨어진 파일)
  for (const f of ['system.js', 'design.js', 'watch.js', 'submissions.js']) document.head.appendChild(Object.assign(document.createElement('script'), { src: `/personal/ui/${f}`, defer: true }));
  const root = document.getElementById('personalRoot');
  if (!root) return;
  const API = '/api/personal';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = (s) => (typeof mdHtml === 'function' ? mdHtml(s) : esc(s).replace(/\n/g, '<br>'));
  const say = (m) => (typeof toast === 'function' ? toast(m) : console.log(m));
  const time = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };

  let state = null;                 // /state 응답
  let cur = localStorage.getItem('pa-session') || 'main';
  let sess = null;                  // 지금 열린 세션(view)
  let stream = { mid: '', text: '' };   // 쓰는 중인 답변
  let mood = 'neutral', moodTimer = 0, sending = false, liveReact = '';

  async function call(method, path, body) {
    const r = await fetch(API + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `요청 실패 (${r.status})`);
    return j;
  }

  root.className = 'pa';
  root.innerHTML = `
    <aside class="pa-side" aria-label="세션">
      <div class="pa-side-head"><b>세션</b><button class="pa-icon" data-act="new" title="새 세션" aria-label="새 세션">＋</button></div>
      <div class="pa-list" role="list"></div>
      <div class="pa-side-foot">
        <button class="pa-link" data-act="connectors"><span class="pa-dot"></span><span data-el="connCount">연결</span></button>
        <button class="pa-link pa-theme" data-act="theme" data-el="theme" title="화면 테마: 자동 → 라이트 → 다크" aria-label="화면 테마 바꾸기"></button>
        <button class="pa-link" data-act="settings">설정</button>
      </div>
    </aside>
    <div class="pa-scrim" data-act="closeSide"></div>
    <section class="pa-main">
      <header class="pa-head">
        <button class="pa-icon pa-burger" data-act="openSide" aria-label="세션 목록">☰</button>
        <div class="pa-title"><b data-el="title"></b><span data-el="mission"></span></div>
        <button class="pa-workbtn" data-act="work" data-el="workBtn" hidden title="이 세션의 계획과 작업 파일" aria-label="계획과 작업 파일"></button>
        <button class="pa-handoff" data-act="handoff" title="이 대화를 ANA 코딩 채팅으로 넘겨, 앱을 고치거나 연결을 만들게 합니다">ANA 에게 넘기기</button>
        <button class="pa-icon" data-act="edit" title="세션 이름·미션" aria-label="세션 이름·미션">✎</button>
      </header>
      <aside class="pa-work" data-el="work" aria-label="계획과 작업 파일" hidden></aside>
      <div class="pa-brief" data-el="brief" hidden></div>
      <div class="pa-msgs" data-el="msgs" aria-live="polite"></div>
      <button class="pa-down" data-el="down" data-act="down" hidden aria-label="맨 아래로">↓ <span data-el="downN"></span></button>
      <div class="pa-approval" data-el="approval" hidden></div>
      <div class="pa-atts" data-el="atts" hidden></div>
      <form class="pa-composer" data-el="form">
        <button type="button" class="pa-icon pa-clip" data-act="attach" title="파일 붙이기 (이미지 · PDF · 텍스트)" aria-label="파일 붙이기">＋</button>
        <input type="file" data-el="file" multiple hidden accept="image/png,image/jpeg,image/gif,image/webp,application/pdf,text/*,.md,.csv,.json,.yaml,.yml,.log">
        <div class="pa-inputbox">
          <textarea data-el="input" rows="1" placeholder="메시지를 입력하세요" aria-label="메시지"></textarea>
          <button type="button" class="pa-emo-btn" data-act="emoji" title="이모지" aria-label="이모지 넣기">😊</button>
          <div class="pa-emo" data-el="emo" hidden>${['😊', '😂', '🥰', '👍', '🙏', '🎉', '🔥', '🤔', '😭', '😅', '👀', '💪', '✅', '❤️', '🙌', '😴'].map((e) => `<button type="button" data-emo="${e}">${e}</button>`).join('')}</div>
        </div>
        <button type="submit" class="pa-send" data-el="send" aria-label="보내기"><span data-el="sendT">보내기</span></button>
      </form>
    </section>
    <dialog class="pa-dialog" data-el="dialog"></dialog>`;
  const el = (name) => root.querySelector(`[data-el="${name}"]`);
  const list = root.querySelector('.pa-list'), msgs = el('msgs'), input = el('input'), dialog = el('dialog');

  /* ---------- 타이리 ---------- */
  // 그림 주소는 그릴 때 넣지 않고(setMood 가 맞춘다) — 표정이 바뀌어도 말풍선을 다시 만들지 않게.
  const tyri = (size, cls = '') => (state && state.tyri
    ? `<span class="pa-tyri ${cls}" style="--s:${size}px" title="타이리 (Tyri)"><img alt="타이리 (Tyri)" data-tyri src="/personal/tyri/neutral.webp"><span class="pa-look" aria-hidden="true"></span><span class="pa-fx" aria-hidden="true"></span>${cls.includes('pa-tyri-msg') ? '<em class="pa-moodcap" data-moodcap></em>' : ''}</span>`
    : `<span class="pa-tyri pa-tyri-dot ${cls}" style="--s:${Math.round(size / 3)}px"></span>`);
  const MOOD_CAP = { thinking: '생각 중', surprised: '확인 필요', sleepy: '쉬는 중' };
  const MOODS = ['neutral', 'thinking', 'happy', 'surprised', 'sad', 'sleepy', 'wink_right', 'love'];
  const paintMood = () => root.querySelectorAll('.pa-tyri').forEach((t) => {
    // 말하는 동안은 말하는 그림, 빈 화면의 큰 타이리는 평소에 반기는 그림
    const pic = stream.text ? 'talk' : mood === 'neutral' && t.closest('.pa-hero') ? 'hello' : mood;
    const img = t.querySelector('img[data-tyri]'); if (img && !img.src.endsWith(`/${pic}.webp`)) img.src = `/personal/tyri/${pic}.webp`;
    const cap = t.querySelector('[data-moodcap]'); if (cap) cap.textContent = stream.text ? '답하는 중' : MOOD_CAP[mood] || '';
    if (t.dataset.mood !== mood) { t.dataset.mood = mood; }
    t.classList.toggle('talking', !!stream.text);
  });
  function setMood(m, backAfter) {
    clearTimeout(moodTimer); moodTimer = 0; mood = MOODS.includes(m) ? m : 'neutral';
    paintMood();
    if (backAfter) moodTimer = setTimeout(() => { moodTimer = 0; setMood(restMood()); }, backAfter);
  }
  // 타이리 머리 위로 이모지가 튀어 오른다.
  function fx(emojis, count = 5) {
    const all = root.querySelectorAll('.pa-tyri .pa-fx'), box = all[all.length - 1]; if (!box) return;
    const list = Array.isArray(emojis) ? emojis : [emojis];
    for (let i = 0; i < count; i++) {
      const b = document.createElement('b'); b.textContent = list[i % list.length];
      b.style.setProperty('--x', `${Math.round((Math.random() - 0.5) * 90)}px`); b.style.setProperty('--r', `${Math.round((Math.random() - 0.5) * 50)}deg`);
      b.style.animationDelay = `${i * 70}ms`; b.addEventListener('animationend', () => b.remove()); box.appendChild(b);
    }
  }
  // 한 번 흔들기·뛰기 같은 짧은 몸짓
  // 시선: 마우스 포인터 쪽으로 얼굴을 돌린다(정면 + 8방향 그림). 평소 표정일 때만 그림을 바꾸고,
  // 다른 표정 · 말하는 중에는 살짝 기울이기만 한다. 포인터가 3초 멈추면 정면으로 돌아온다.
  let lookAt = null, lookRaf = 0, lookIdle = 0;
  const lookClear = () => root.querySelectorAll('.pa-tyri').forEach((t) => { t.classList.remove('looking'); t.style.removeProperty('--lx'); t.style.removeProperty('--ly'); });
  const lookPaint = () => {
    lookRaf = 0; if (!lookAt) return lookClear();
    root.querySelectorAll('.pa-tyri').forEach((t) => {
      const look = t.querySelector('.pa-look'); if (!look) return;
      const r = t.getBoundingClientRect(); if (!r.width) return;
      const dx = lookAt.x - (r.left + r.width / 2), dy = lookAt.y - (r.top + r.height * 0.45), d = Math.hypot(dx, dy);
      const near = d < r.width * 0.42, k = Math.min(1, d / 320);
      t.style.setProperty('--lx', `${(dx / (d || 1) * k * 3).toFixed(1)}px`); t.style.setProperty('--ly', `${(dy / (d || 1) * k * 2).toFixed(1)}px`);
      const plain = mood === 'neutral' && !stream.text;
      if (!plain || near) return t.classList.remove('looking');
      const oct = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));   // -4..4, 0 = 오른쪽, 2 = 아래
      const [cx, cy] = [[2, 1], [2, 2], [1, 2], [0, 2], [0, 1], [0, 0], [1, 0], [2, 0]][(oct + 8) % 8];
      look.style.backgroundPosition = `${cx * 50}% ${cy * 50}%`; t.classList.add('looking');
    });
  };
  if (state === null && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      lookAt = { x: e.clientX, y: e.clientY }; if (!lookRaf) lookRaf = requestAnimationFrame(lookPaint);
      clearTimeout(lookIdle); lookIdle = setTimeout(() => { lookAt = null; lookPaint(); }, 3000);
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { lookAt = null; lookPaint(); });
  }
  function gesture(name) { root.querySelectorAll('.pa-tyri').forEach((t) => { t.classList.remove(`g-${name}`); void t.offsetWidth; t.classList.add(`g-${name}`); setTimeout(() => t.classList.remove(`g-${name}`), 900); }); }
  const restMood = () => (sess && sess.pending ? 'surprised' : sess && sess.busy ? 'thinking' : 'neutral');
  let sleepy = 0;
  const wake = () => { clearTimeout(sleepy); if (mood === 'sleepy') setMood(restMood()); sleepy = setTimeout(() => { if (mood === 'neutral') setMood('sleepy'); }, 90000); };
  if (state === null) [...MOODS, 'talk', 'hello'].forEach((m) => { new Image().src = `/personal/tyri/${m}.webp`; });

  /* ---------- 그리기 ---------- */
  function renderSide() {
    list.innerHTML = state.sessions.map((s) => `
      <button role="listitem" class="pa-sess${s.id === cur ? ' on' : ''}" data-id="${esc(s.id)}">
        <span class="pa-sess-t">${s.main ? '<span class="pa-badge">메인</span>' : ''}${esc(s.title)}</span>
        <span class="pa-sess-s">${s.busy ? '<i class="pa-spin"></i>답하는 중' : s.waiting ? '승인 대기' : s.createdBy === 'agent' ? '에이전트가 만든 세션' : esc(s.mission || (s.main ? '평소 대화' : ''))}</span>
      </button>`).join('');
    const on = state.connectors.filter((c) => c.enabled).length;
    el('connCount').textContent = `연결 ${on}`;
  }
  function renderHead() {
    el('title').textContent = sess ? sess.title : '';
    const left = sess && sess.daysLeft != null ? (sess.daysLeft > 0 ? `D-${sess.daysLeft} · ` : sess.daysLeft === 0 ? '오늘 · ' : '') : '';
    el('mission').textContent = sess ? left + (sess.mission || (sess.main ? '평소 대화 — 무엇이든 물어보세요' : '')) : '';
    renderBrief();
  }
  // 아침 묶음: 메인 위에 카드 서너 장. 꺼져 있으면 한 줄로 권한다(한 번 닫으면 다시 권하지 않는다).
  let briefAsked = false, briefBusy = false;
  function renderBrief() {
    const box = el('brief'), b = state && state.brief;
    if (!b || !sess || !sess.main || !state.model.ready) { box.hidden = true; return; }
    let offered = ''; try { offered = localStorage.getItem('pa-brief-offer') || ''; } catch {}
    if (b.enabled && b.due && !briefAsked) { briefAsked = true; runBrief(); }
    if (briefBusy) { box.hidden = false; box.innerHTML = '<p class="pa-brief-note">오늘 챙길 것을 모으는 중…</p>'; return; }
    if (!b.enabled) {
      box.hidden = !!offered;
      box.innerHTML = '<p class="pa-brief-note">☀️ 아침마다 오늘 챙길 것을 카드 서너 장으로 먼저 알려 드릴까요? <button class="pa-btn pri" data-brief="on">켜기</button><button class="pa-btn" data-brief="later">괜찮아요</button></p>';
      return;
    }
    box.hidden = !b.cards.length;
    box.innerHTML = `<div class="pa-brief-h"><b>오늘 챙길 것</b><button class="pa-icon" data-brief="again" title="다시 만들기" aria-label="다시 만들기">↻</button></div><div class="pa-cards">${b.cards.map((c, i) => `
      <article class="pa-card" style="--i:${i}"><button class="pa-card-x" data-card="${esc(c.id)}" data-vote="dismiss" aria-label="치우기">✕</button>
        <span class="pa-card-e">${esc(c.emoji)}</span><h4>${esc(c.title)}</h4><p>${esc(c.body)}</p>
        <div class="pa-card-b">${c.starter ? `<button class="pa-btn pri" data-card="${esc(c.id)}" data-vote="go">이어 가기</button>` : ''}<span></span>
          <button class="pa-vote${c.vote === 'up' ? ' on' : ''}" data-card="${esc(c.id)}" data-vote="up" aria-label="도움 됨">👍</button><button class="pa-vote${c.vote === 'down' ? ' on' : ''}" data-card="${esc(c.id)}" data-vote="down" aria-label="필요 없음">👎</button></div></article>`).join('')}</div>`;
  }
  async function runBrief() {
    briefBusy = true; renderBrief();
    try { state.brief = await call('POST', '/brief/run', {}); } catch (x) { say(x.message); }
    briefBusy = false; renderBrief();
  }
  async function briefClick(t) {
    const act = t.dataset.brief, id = t.dataset.card;
    if (act === 'later') { try { localStorage.setItem('pa-brief-offer', 'no'); } catch {} el('brief').hidden = true; return; }
    if (act === 'on') { state.brief = await call('POST', '/brief/settings', { enabled: true }); briefAsked = true; return runBrief(); }
    if (act === 'again') return runBrief();
    const card = state.brief.cards.find((c) => c.id === id); if (!card) return;
    if (t.dataset.vote === 'go') {       // 카드가 가리키는 세션으로 가서 첫 마디를 보낸다
      if (card.session !== cur && state.sessions.some((x) => x.id === card.session)) { cur = card.session; stream = { mid: '', text: '' }; await loadSession(true); renderSide(); }
      input.value = card.starter; send(); return;
    }
    state.brief = await call('POST', `/brief/${id}/feedback`, { vote: t.dataset.vote }); renderBrief();
    if (t.dataset.vote === 'up') { setMood('happy', 1600); gesture('hop'); }
  }
  // 붙인 파일: 이미지는 작게 보여 주고, 나머지는 이름표
  const filesHtml = (files) => (files && files.length ? `<div class="pa-files">${files.map((f) => (f.kind === 'image'
    ? `<a href="${API}/attachments/${esc(f.id)}" target="_blank" rel="noopener"><img src="${API}/attachments/${esc(f.id)}" alt="${esc(f.name)}" loading="lazy"></a>`
    : `<a class="pa-file" href="${API}/attachments/${esc(f.id)}" download>${f.kind === 'pdf' ? 'PDF' : 'TXT'} · ${esc(f.name)}</a>`)).join('')}</div>` : '');
  // 출처: 웹 검색으로 답했을 때 어디서 왔는지. http(s) 주소만 링크로 만든다.
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const sourcesHtml = (src, looked) => { const ok = (src || []).filter((x) => /^https?:\/\//i.test(x.url)); return ok.length ? `<div class="pa-sources"><span>${looked ? '찾아본 곳' : '출처'}</span>${ok.map((x, i) => `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" title="${esc(x.title)}">${i + 1}. ${esc(host(x.url))}</a>`).join('')}</div>` : ''; };
  const REACT = /^\s*(?:<thinking_mode>[a-z]*<\/thinking_mode>\s*)?(?:<<r:([^:<>\s]{1,12}):([a-z_]{1,12})>>\s*)?/;
  const MY_REACTIONS = ['👍', '❤️', '😂', '🤔', '👏', '😮'];
  const reactHtml = (it) => (it.react ? `<span class="pa-react${it.seen ? ' seen' : ''}" title="${esc(state.settings.agentName)}의 반응">${esc(it.react)}</span>` : '');
  function itemHtml(it, isLastAgent) {
    if (it.t === 'user') return `<div class="pa-row me"><time class="pa-when">${time(it.at)}</time><div class="pa-bubble me${it.from === 'agent' ? ' kick' : ''}">${it.from === 'agent' ? '<span class="pa-kick">메인 에이전트가 맡긴 일</span>' : ''}${filesHtml(it.files)}${esc(it.text).replace(/\n/g, '<br>')}${reactHtml(it)}</div></div>`;
    if (it.t === 'agent') return `<div class="pa-row">${isLastAgent ? tyri(88, 'pa-tyri-msg') : '<span class="pa-gap"></span>'}<div class="pa-bubble"><div class="pa-meta"><b>${esc(state.settings.agentName)}</b> ${time(it.at)}</div><div class="md">${md(it.text)}</div>${sourcesHtml(it.sources, it.looked)}
      ${it.myReact ? `<button class="pa-react mine" data-react="${esc(it.myReact)}" data-mi="${it.mi}" title="내 반응 — 누르면 뗍니다">${esc(it.myReact)}</button>` : ''}
      <div class="pa-acts" role="group" aria-label="반응">${MY_REACTIONS.map((e) => `<button data-react="${e}" data-mi="${it.mi}" aria-label="${e} 반응">${e}</button>`).join('')}<button data-copy="${it.mi}" title="복사" aria-label="복사">⧉</button></div></div></div>`;
    if (it.t === 'tool') return `<div class="pa-row"><span class="pa-gap"></span><div class="pa-tool ${it.status}">${it.status === 'running' ? '<i class="pa-spin"></i>' : it.status === 'error' ? '✕' : '<b class="pa-ok">✓</b>'} ${esc(it.label)}${it.detail ? ` — ${esc(it.detail)}` : ''}</div></div>`;
    return `<div class="pa-notice ${esc(it.kind)}">${esc(it.text)}</div>`;
  }
  const hello = () => { const h = new Date().getHours(); return h < 5 ? '늦은 밤이네요.' : h < 11 ? '좋은 아침이에요!' : h < 14 ? '점심은 드셨어요?' : h < 18 ? '좋은 오후예요!' : h < 22 ? '좋은 저녁이에요!' : '오늘도 수고 많으셨어요.'; };
  let drawn = [], drawnFor = '', heroOn = false;   // 화면에 그려진 줄들: { key, html, node }
  const atBottom = () => msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 120;
  const toBottom = (smooth) => msgs.scrollTo({ top: msgs.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  let missed = 0;
  function downBtn() { const b = el('down'); if (atBottom()) missed = 0; b.hidden = atBottom(); el('downN').textContent = missed ? `새 메시지 ${missed}` : ''; b.classList.toggle('has', missed > 0); }
  // 쓰는 중인 답에서 숨은 반응 표시를 떼어 낸다(다 오기 전의 앞부분도 보이지 않게).
  function liveText() {
    const t = stream.text, r = REACT.exec(t);
    if (r[1] && !stream.reacted) { stream.reacted = true; onReact(r[1], r[2]); }
    const rest = t.slice(r[0].length);
    // 표시가 아직 다 오지 않았으면(꺾쇠로 시작하는 짧은 앞부분) 보이지 않게 기다린다
    const T = '<thinking_mode>';
    return !stream.reacted && rest.length < 70 && (rest.startsWith('<<') || rest.startsWith(T) || (rest && T.startsWith(rest))) ? '' : rest;
  }
  function onReact(emoji, m) {
    const u = sess && [...sess.items].reverse().find((it) => it.t === 'user');
    if (u) { u.react = emoji; u.seen = false; }
    liveReact = emoji; setMood(m); fx(emoji, 4); gesture('nod');
  }
  function renderMsgs(stick) {
    if (!state.model.ready) { msgs.innerHTML = setupHtml(); bindSetup(); drawn = []; heroOn = true; paintMood(); return; }
    const items = sess ? sess.items : [];
    const near = stick || atBottom();
    const live = stream.text ? liveText() : '';
    if (!items.length && !stream.text) {
      if (!heroOn || drawnFor !== cur) {
        const own = sess && !sess.main;
        // 메인: 평소 인사와 두루 쓰는 첫 마디. 다른 세션: 그 세션의 이름·인사·첫 마디 — 없으면 "시작하자" 하나로 에이전트가 먼저 묻게 한다.
        const chips = own
          ? (sess.starters.length ? sess.starters : [`${sess.title}, 시작하자 🚀`, '뭐부터 정하면 돼? 🤔'])
          : [...(state.memory.length || state.settings.about ? [] : ['나에 대해 알려 줄게 🙋']), '오늘 할 일 정리해 줘 ✅', '요즘 AI 소식 찾아 줘 🔎', '내가 뭘 맡길 수 있어? 🤔', ...(state.memory.length || state.settings.about ? ['심심해, 말 걸어 줘 😆'] : [])];
        msgs.innerHTML = `<div class="pa-hero">${tyri(132)}<h2>${esc(own ? sess.title : hello())}</h2>
          <p>${own ? esc(sess.greeting || '이 세션에서 함께할 일이에요. 아래에서 골라 시작하거나, 편하게 말해 주세요.') : `${esc(state.settings.agentName)}예요. 할 일이나 메모를 맡기거나, 파일을 붙이거나, 그냥 물어보세요.`}</p>
          ${own && sess.mission ? `<p class="pa-mission"><span>미션</span>${esc(sess.mission)}</p>` : ''}
          <div class="pa-chips">${chips.map((t, i) => `<button class="pa-chip" style="--i:${i}" data-go="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>`;
      }
      drawn = []; heroOn = true; drawnFor = cur; paintMood(); downBtn(); return;
    }
    const fresh = heroOn ? false : drawnFor !== cur;     // 세션을 바꿔 처음 그릴 때는 들어오는 움직임 없이
    if (heroOn || drawnFor !== cur) { msgs.innerHTML = ''; drawn = []; heroOn = false; drawnFor = cur; }
    let lastAgent = -1; items.forEach((it, i) => { if (it.t === 'agent') lastAgent = i; });
    const waiting = !!(sess && sess.busy && !live && !sess.pending);
    const want = items.map((it, i) => ({ key: `${it.t}:${i}`, html: itemHtml(it, i === lastAgent && !live && !waiting) }));
    // 쓰는 중인 답은 곧 올 답의 자리(key)를 미리 차지한다 — 다 써지면 같은 줄이 그대로 답이 된다.
    if (live) want.push({ key: `agent:${items.length}`, live: true, html: `<div class="pa-row">${tyri(88, 'pa-tyri-msg')}<div class="pa-bubble live"><div class="pa-meta"><b>${esc(state.settings.agentName)}</b></div><div class="md"></div></div></div>` });
    else if (waiting) want.push({ key: 'wait', html: `<div class="pa-row">${tyri(88, 'pa-tyri-msg')}<div class="pa-bubble"><div class="pa-meta"><b>${esc(state.settings.agentName)}</b></div><div class="pa-wait">알아보고 있어요<span class="pa-typing"><i></i><i></i><i></i></span></div></div></div>` });
    const make = (w, enter) => { const t = document.createElement('template'); t.innerHTML = w.html.trim(); const n = t.content.firstElementChild; if (enter) n.classList.add('in'); return n; };
    let added = 0;
    want.forEach((w, i) => {
      const d = drawn[i];
      if (d && d.key === w.key) {
        if (d.html !== w.html) { const n = make(w, false); d.node.replaceWith(n); d.node = n; d.html = w.html; }
      } else {
        // 쓰던 줄이 답으로 굳을 때(자리만 한 칸 밀린 경우 포함)는 다시 튀어나오지 않게
        const settle = d && d.live && w.key.startsWith('agent:');
        const n = make(w, !fresh && !settle);
        if (d) { d.node.replaceWith(n); } else msgs.appendChild(n);
        drawn[i] = { key: w.key, html: w.html, node: n, live: w.live }; added++;
      }
      if (w.live) { drawn[i].live = true; const box = drawn[i].node.querySelector('.md'); const h = md(live); if (box.dataset.h !== h) { box.innerHTML = h; box.dataset.h = h; } }
      else drawn[i].live = false;
    });
    while (drawn.length > want.length) drawn.pop().node.remove();
    paintMood();
    if (near) toBottom(added > 0 && !fresh && !stick); else if (added) missed += 1;
    downBtn();
  }
  function renderApproval() {
    const box = el('approval'), p = sess && sess.pending;
    box.hidden = !p;
    if (p) box.innerHTML = `<div class="pa-appr-t">승인 필요 · ${esc(p.connector)}</div><pre>${esc(p.preview)}</pre>
      <div class="pa-appr-b"><button class="pa-btn" data-appr="0">취소</button><button class="pa-btn pri" data-appr="1">승인</button></div>`;
  }
  function renderComposer() {
    const busy = !!(sess && sess.busy), ready = state.model.ready;
    input.disabled = !ready; el('send').disabled = !ready; root.querySelector('.pa-clip').disabled = !ready;
    el('sendT').textContent = busy ? '중단' : '보내기';
    el('send').classList.toggle('stop', busy);
  }
  function renderAll(stick) { renderSide(); renderHead(); renderMsgs(stick); renderApproval(); renderComposer(); if (!moodTimer) setMood(restMood()); }

  /* ---------- 처음 설정(모델 키) ---------- */
  const setupHtml = () => (state.model.provider && state.model.provider !== 'anthropic' ? `<div class="pa-hero">${tyri(132)}<h2>Azure 연결을 마쳐 주세요</h2><p>${state.model.needs === 'azure' ? 'System › Settings 의 “모델 — Azure”에서 리소스와 API 키를 등록해 주세요.' : '왼쪽 아래 설정에서 Azure 배포 이름을 넣어 주세요.'}</p></div>` : setupClaude());
  const setupClaude = () => `<div class="pa-hero">${tyri(132)}<h2>먼저 모델을 연결해 주세요</h2>
    <p>개인 에이전트는 Claude API 로 답합니다. 키는 이 머신의 데이터 폴더에만 저장되고, 다시 화면에 나오지 않습니다.</p>
    <form class="pa-setup" data-el="setup">
      <input type="password" autocomplete="off" spellcheck="false" placeholder="Claude API 키 (sk-ant-…)" aria-label="Claude API 키">
      <button class="pa-btn pri" type="submit">연결</button>
    </form>
    <button class="pa-link" data-act="machine">이 머신에 이미 있는 자격 쓰기 (ant auth login · ANTHROPIC_API_KEY)</button>
    <p class="pa-err" data-el="setupErr" hidden></p></div>`;
  function bindSetup() {
    const form = el('setup'); if (!form) return;
    form.onsubmit = (e) => { e.preventDefault(); connect({ mode: 'key', apiKey: form.querySelector('input').value }); };
  }
  async function connect(body) {
    const err = el('setupErr'); if (err) err.hidden = true;
    try { await call('POST', '/setup', body); await loadState(); setMood('happy', 2500); input.focus(); }
    catch (e) { if (err) { err.textContent = e.message; err.hidden = false; } else say(e.message); setMood('sad', 2500); }
  }

  /* ---------- 불러오기 ---------- */
  async function loadState() {
    state = await call('GET', '/state');
    if (!state.sessions.some((s) => s.id === cur)) cur = 'main';
    await loadSession(true);
  }
  async function loadSession(stick) {
    try { sess = (await call('GET', `/sessions/${cur}`)).session; }
    catch { cur = 'main'; sess = (await call('GET', '/sessions/main')).session; }
    localStorage.setItem('pa-session', cur);
    if (stream.done) stream = { mid: '', text: '' };
    // 답을 기다리는 동안에는 내 마지막 말에 '봤어요'(또는 방금 온 반응)를 계속 붙여 둔다.
    const u = [...sess.items].reverse().find((it) => it.t === 'user');
    if (u && !u.react && sess.busy && sess.items[sess.items.length - 1] === u) { u.react = liveReact || '👀'; u.seen = !liveReact; }
    if (!sess.busy) liveReact = '';
    renderAll(stick); renderWork();
  }
  let reloadT = 0;
  const reloadSoon = () => { clearTimeout(reloadT); reloadT = setTimeout(() => loadSession(false), 60); };
  async function refreshSessions() { state.sessions = (await call('GET', '/sessions')).sessions; renderSide(); }

  function listen() {
    const es = new EventSource(API + '/stream');
    es.onmessage = (m) => {
      let ev; try { ev = JSON.parse(m.data); } catch { return; }
      if (ev.type === 'watch') { window.dispatchEvent(new Event('pa-watch')); return; }
      if (ev.type === 'delta' && ev.id === cur) { if (stream.mid !== ev.mid) stream = { mid: ev.mid, text: '', reacted: false }; stream.text += ev.text; renderMsgs(false); }
      else if (ev.type === 'delta-end' && ev.id === cur) { stream.done = true; }   // 굳은 답이 올 때까지 쓰던 줄을 그대로 둔다
      else if (ev.type === 'session' && ev.id === cur) {
        const wasBusy = sess && sess.busy;
        reloadSoon();
        if (wasBusy) setTimeout(() => { if (sess && !sess.busy && !sess.pending) {
          const last = sess.items[sess.items.length - 1], bad = last && last.t === 'notice' && last.kind === 'error';
          const m = bad ? 'sad' : (last && last.t === 'agent' && last.mood && last.mood !== 'thinking' && last.mood !== 'neutral' ? last.mood : 'happy');
          setMood(m, 3200); gesture(bad ? 'droop' : 'hop'); if (!bad) fx(['✨', '⭐'], 3);
        } }, 250);
      }
      else if (ev.type === 'sessions') refreshSessions().catch(() => {});
      else if (ev.type === 'connectors' || ev.type === 'memory' || ev.type === 'brief') call('GET', '/state').then((s) => { state = s; renderSide(); renderBrief(); }).catch(() => {});
    };
    es.onopen = () => { if (state) loadState().catch(() => {}); };   // 다시 붙으면 놓친 것을 따라잡는다
  }

  /* ---------- 보내기 ---------- */
  async function send() {
    if (sess && sess.busy) { call('POST', `/sessions/${cur}/stop`, {}).catch((e) => say(e.message)); return; }
    const text = input.value.trim();
    if ((!text && !pend.length) || sending) return;
    if (pend.some((x) => !x.id)) { say('파일을 올리는 중입니다. 잠시만요.'); return; }
    sending = true;
    try {
      const files = pend.map((x) => ({ id: x.id, name: x.name, kind: x.kind || 'text' }));
      // 보낸 말은 기다리지 않고 바로 보인다. 타이리는 먼저 '봤어요'(👀)를 붙이고, 곧 진짜 반응으로 바뀐다.
      const mine = { t: 'user', text, at: new Date().toISOString(), from: 'user', react: '👀', seen: true, ...(files.length ? { files } : {}) };
      if (sess) { sess.items.push(mine); sess.busy = true; }
      input.value = ''; pend = []; renderAtts(); grow(); closeEmo();
      el('send').classList.add('pop'); setTimeout(() => el('send').classList.remove('pop'), 420);
      setMood('thinking'); gesture('nod'); renderMsgs(true); renderComposer();
      try { await call('POST', `/sessions/${cur}/messages`, { text, attachments: files.map((f) => f.id) }); }
      catch (e) { if (sess) { sess.items = sess.items.filter((x) => x !== mine); sess.busy = false; } input.value = text; grow(); renderMsgs(true); renderComposer(); setMood('sad', 2000); throw e; }
    } catch (e) { say(e.message); }
    sending = false;
  }
  /* ---------- 첨부 ---------- */
  let pend = [];   // 보내기 전의 파일: { key, name, id?(올라가면 생김) }
  function renderAtts() {
    const box = el('atts'); box.hidden = !pend.length;
    box.innerHTML = pend.map((x) => `<span class="pa-att${x.id ? '' : ' up'}">${x.id ? '' : '<i class="pa-spin"></i>'}${esc(x.name)}<button type="button" data-rm="${x.key}" aria-label="${esc(x.name)} 빼기">×</button></span>`).join('');
  }
  const toBase64 = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('파일을 읽지 못했습니다.')); r.readAsDataURL(file); });
  async function attach(files) {
    for (const file of [...files]) {
      if (pend.length >= 4) { say('한 번에 4개까지 붙일 수 있습니다.'); break; }
      if (file.size > 8_000_000) { say(`${file.name}: 파일이 너무 큽니다(8MB 까지).`); continue; }
      const item = { key: Math.random().toString(36).slice(2), name: file.name || '붙여넣은 이미지' };
      pend.push(item); renderAtts();
      try { const a = (await call('POST', '/attachments', { name: item.name, mime: file.type || '', data: await toBase64(file) })).attachment; item.id = a.id; item.kind = a.kind; }
      catch (e) { say(`${item.name}: ${e.message}`); pend = pend.filter((x) => x !== item); }
      renderAtts();
    }
  }
  el('file').addEventListener('change', (e) => { attach(e.target.files); e.target.value = ''; });
  el('atts').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { pend = pend.filter((x) => x.key !== b.dataset.rm); renderAtts(); } });
  input.addEventListener('paste', (e) => { const f = [...((e.clipboardData || {}).files || [])]; if (f.length) { e.preventDefault(); attach(f); } });
  const main = root.querySelector('.pa-main') || root;
  main.addEventListener('dragover', (e) => { if ([...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault(); });
  main.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); attach(e.dataTransfer.files); } });

  /* ---------- ANA 에게 넘기기 ---------- */
  // 이 대화의 최근 내용을 ANA 코딩 채팅 입력칸에 옮겨 적는다. 보내는 것은 사람이 한다(고쳐 쓸 수 있게).
  function handoff() {
    const box = document.getElementById('input');
    if (!box || typeof openChat !== 'function') { say('ANA 채팅을 열 수 없습니다.'); return; }
    const recent = (sess ? sess.items : []).filter((it) => it.t === 'user' || it.t === 'agent').slice(-6)
      .map((it) => `${it.t === 'user' ? '나' : state.settings.agentName}: ${it.text.replace(/\s+/g, ' ').slice(0, 500)}`).join('\n');
    box.value = `개인 에이전트와 "${sess ? sess.title : ''}" 세션에서 나눈 대화를 넘깁니다. 이 내용을 보고 필요한 것을 만들거나 고쳐 주세요.\n\n[해 줄 일] \n\n[최근 대화]\n${recent || '(아직 대화 없음)'}`;
    touched = true; openChat();
    setTimeout(() => { if (typeof autoGrow === 'function') autoGrow(); box.focus(); const i = box.value.indexOf('[해 줄 일] ') + 8; box.setSelectionRange(i, i); }, 80);
  }

  const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 180) + 'px'; };
  el('form').addEventListener('submit', (e) => { e.preventDefault(); send(); });
  input.addEventListener('input', () => { grow(); wake(); el('send').classList.toggle('has', !!input.value.trim()); if (mood === 'neutral' && input.value.length % 12 === 1) gesture('peek'); });
  msgs.addEventListener('scroll', () => downBtn(), { passive: true });
  const closeEmo = () => { el('emo').hidden = true; };
  el('emo').addEventListener('click', (e) => {
    const b = e.target.closest('[data-emo]'); if (!b) return;
    const a = input.selectionStart ?? input.value.length, z = input.selectionEnd ?? a;
    input.value = input.value.slice(0, a) + b.dataset.emo + input.value.slice(z); const at = a + b.dataset.emo.length;
    input.focus(); input.setSelectionRange(at, at); grow(); el('send').classList.add('has');
  });
  addEventListener('pointerdown', (e) => { if (!el('emo').hidden && !e.target.closest('.pa-emo, .pa-emo-btn')) closeEmo(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); send(); } });

  /* ---------- 대화 상자 ---------- */
  function open(html, onSubmit) {
    dialog.innerHTML = `<form method="dialog" class="pa-dlg">${html}</form>`;
    dialog.querySelector('form').onsubmit = (e) => { if (e.submitter && e.submitter.value === 'ok' && onSubmit) { e.preventDefault(); onSubmit(new FormData(e.target)).then((keep) => { if (!keep) dialog.close(); }).catch((x) => say(x.message)); } };
    dialog.showModal();
  }
  const field = (label, name, value, multi) => `<label class="pa-field"><span>${label}</span>${multi ? `<textarea name="${name}" rows="${multi}">${esc(value)}</textarea>` : `<input name="${name}" value="${esc(value)}">`}</label>`;
  const buttons = (ok = '저장', extra = '') => `<div class="pa-dlg-b">${extra}<span style="flex:1"></span><button class="pa-btn" value="cancel">닫기</button>${ok ? `<button class="pa-btn pri" value="ok">${ok}</button>` : ''}</div>`;

  function newSession() {
    open(`<h3>새 세션</h3><p class="pa-sub">주제나 미션이 다른 대화를 따로 엽니다. 기억·도구·권한은 모든 세션이 함께 씁니다.</p>
      ${field('이름', 'title', '')}${field('미션 (선택)', 'mission', '', 3)}${buttons('만들기')}`, async (f) => {
      const r = await call('POST', '/sessions', { title: f.get('title'), mission: f.get('mission') });
      cur = r.session.id; await loadState(); closeSide(); input.focus();
    });
  }
  function editSession() {
    if (!sess) return;
    open(`<h3>세션</h3>${field('이름', 'title', sess.title)}${field('미션', 'mission', sess.mission || '', 3)}
      ${sess.main ? '' : `<label class="pa-field"><span>날짜 (출발일·마감일 — 남은 날을 세어 줍니다)</span><input type="date" name="dueDate" value="${esc(sess.dueDate || '')}"></label>`}
      ${buttons('저장', sess.main ? '' : '<button class="pa-btn danger" value="delete">세션 지우기</button>')}`, async (f) => {
      await call('POST', `/sessions/${cur}`, { title: f.get('title'), mission: f.get('mission'), ...(sess.main ? {} : { dueDate: f.get('dueDate') || '' }) }); await loadSession(false);
    });
    const del = dialog.querySelector('[value="delete"]');
    if (del) del.onclick = async (e) => { e.preventDefault(); if (!confirm(`"${sess.title}" 세션과 그 대화를 지울까요?`)) return; await call('DELETE', `/sessions/${cur}`, {}); cur = 'main'; dialog.close(); await loadState(); };
  }
  /* ---------- 작업 패널: 이 세션의 계획과 가상 파일 ---------- */
  let workOpen = localStorage.getItem('pa-work') === '1';
  const kb = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
  function renderWork() {
    const w = (sess && sess.work) || { todos: [], files: [] }, btn = el('workBtn'), box = el('work');
    const done = w.todos.filter((t) => t.status === 'completed').length, any = w.todos.length || w.files.length;
    btn.hidden = !any;
    btn.textContent = [w.todos.length ? `계획 ${done}/${w.todos.length}` : '', w.files.length ? `파일 ${w.files.length}` : ''].filter(Boolean).join(' · ');
    btn.classList.toggle('on', workOpen && !!any);
    const show = workOpen && !!any;
    box.hidden = !show; root.querySelector('.pa-main').classList.toggle('work-open', show);
    if (!show) return;
    const mark = { completed: '✓', in_progress: '▸', pending: '' }, word = { completed: '완료', in_progress: '진행 중', pending: '대기' };
    box.innerHTML = `<div class="pa-work-h"><b>작업</b><button class="pa-icon" data-act="work" aria-label="닫기">✕</button></div>
      <h4>계획 ${w.todos.length ? `<small>${done}/${w.todos.length}</small>` : ''}</h4>
      ${w.todos.length ? `<div class="pa-work-bar"><i style="width:${Math.round(done / w.todos.length * 100)}%"></i></div><ol class="pa-todos">${w.todos.map((t) => `<li class="${t.status}"><span class="pa-todo-m" title="${word[t.status]}">${mark[t.status]}</span><span>${esc(t.text)}</span></li>`).join('')}</ol>` : '<p class="pa-work-none">아직 계획이 없습니다.</p>'}
      <h4>작업 파일 ${w.files.length ? `<small>${w.files.length}</small>` : ''}</h4>
      ${w.files.length ? `<ul class="pa-files">${w.files.map((f) => `<li><button type="button" data-act="workFile" data-path="${esc(f.path)}"><b>${esc(f.path)}</b><small>${kb(f.size)}${f.modifiedAt ? ` · ${new Date(f.modifiedAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : ''}</small></button></li>`).join('')}</ul>` : '<p class="pa-work-none">아직 파일이 없습니다.</p>'}
      <p class="pa-work-note">세션 안에만 있는 파일입니다. 내 컴퓨터의 파일이 아닙니다.${w.summarized ? ' · 긴 대화의 앞부분은 요약되어 있습니다.' : ''}</p>`;
  }
  async function openWorkFile(p) {
    let f; try { f = await call('GET', `/sessions/${cur}/files?path=${encodeURIComponent(p)}`); } catch (e) { return say(e.message); }
    const isMd = /\.(md|markdown)$/i.test(p) && typeof mdHtml === 'function';
    open(`<h3>${esc(p)}</h3><div class="pa-filebody${isMd ? ' md' : ''}">${isMd ? mdHtml(f.content) : `<pre>${esc(f.content)}</pre>`}</div>${f.truncated ? '<p class="pa-sub">길어서 앞부분만 보여 줍니다. 전체는 내려받아 보세요.</p>' : ''}
      ${buttons('', `<a class="pa-btn" href="${API}/sessions/${cur}/files?path=${encodeURIComponent(p)}&download=1">내려받기</a><button type="button" class="pa-btn" data-copyfile>복사</button>`)}`);
    dialog.classList.add('wide'); dialog.addEventListener('close', () => dialog.classList.remove('wide'), { once: true });
    const cp = dialog.querySelector('[data-copyfile]'); if (cp) cp.onclick = () => navigator.clipboard && navigator.clipboard.writeText(f.content).then(() => { cp.textContent = '복사됨'; }).catch(() => say('복사하지 못했습니다.'));
  }

  function connectorsDialog() {
    open(`<h3>연결</h3><p class="pa-sub">에이전트가 쓰는 도구입니다. 모든 세션이 같은 연결과 권한을 씁니다.</p>
      <div class="pa-conns">${state.connectors.map((c) => `<div class="pa-conn"><div><b>${esc(c.name)}${c.planned ? ' <em class="pa-tag">준비 중</em>' : ''}</b><span>${esc(c.description)}</span>
        <small>${[...c.tools.map((t) => `${esc(t.name)}${t.access === 'write' ? ' ✎' : ''}`), ...(c.server || []).map((n) => `${esc(n)} (모델 쪽에서 실행)`)].join(' · ')}</small>
        ${(c.config || []).map((f) => `<label class="pa-conn-cfg"><span>${esc(f.label)}</span><textarea rows="2" data-cfg="${esc(c.id)}" data-key="${esc(f.key)}" spellcheck="false">${esc(f.value)}</textarea></label>`).join('')}
        ${c.oauth ? `<div class="pa-oauth">${c.oauth.connected ? `<span class="pa-ok">● ${esc(c.oauth.account || 'Google 계정')} 연결됨</span>${c.oauth.owner === c.id ? `<button type="button" class="pa-btn" data-oauth-off="${esc(c.id)}">연결 끊기</button>` : ''}`
          : !c.oauth.hasClient ? '<span>먼저 System › Settings 의 키 · 토큰에 Gmail OAuth 클라이언트 ID 와 보안 비밀을 등록해 주세요.</span>'
          : `<a class="pa-btn pri" href="${API}/oauth/${esc(c.oauth.owner)}/start?origin=${encodeURIComponent(location.origin)}">Google 로그인</a><span>${c.oauth.owner === c.id ? 'Gmail 과 Calendar 를 한 번에 연결합니다.' : 'Gmail 과 같은 로그인을 씁니다.'}</span>`}</div>` : ''}</div>
        <div class="pa-conn-sw">${c.planned ? '<small>키·토큰은 System › Settings</small>' : `<label><input type="checkbox" data-conn="${esc(c.id)}" data-k="enabled"${c.enabled ? ' checked' : ''}> 켜기</label>`}
        ${c.tools.some((t) => t.access === 'write') ? `<label title="끄면 바꾸는 일(✎)마다 승인을 묻습니다"><input type="checkbox" data-conn="${esc(c.id)}" data-k="autoApprove"${c.autoApprove ? ' checked' : ''}> 묻지 않고 실행</label>` : ''}</div></div>`).join('')}</div>
      <p class="pa-sub">필요한 연결이 없나요? 오른쪽 아래 채팅 버튼으로 ANA 를 열어 "○○ 연결을 추가해 줘"라고 하면 만들어 붙일 수 있습니다.</p>${buttons('')}`);
    dialog.querySelectorAll('[data-cfg]').forEach((ta) => { ta.onchange = async () => {
      try { state.connectors = (await call('POST', `/connectors/${ta.dataset.cfg}`, { config: { [ta.dataset.key]: ta.value } })).connectors; say('저장했습니다.'); } catch (e) { say(e.message); }
    }; });
    dialog.querySelectorAll('[data-oauth-off]').forEach((b) => { b.onclick = async () => { try { state.connectors = (await call('POST', `/oauth/${b.dataset.oauthOff}/disconnect`, {})).connectors; connectorsDialog(); renderSide(); } catch (e) { say(e.message); } }; });
    dialog.querySelectorAll('[data-conn]').forEach((cb) => { cb.onchange = async () => {
      try { state.connectors = (await call('POST', `/connectors/${cb.dataset.conn}`, { [cb.dataset.k]: cb.checked })).connectors; renderSide(); } catch (e) { say(e.message); cb.checked = !cb.checked; }
    }; });
  }
  function settingsDialog() {
    const s = state.settings, m = state.model;
    const known = state.models.some((x) => x.id === s.model);
    open(`<h3>설정</h3>
      ${field('에이전트 이름', 'agentName', s.agentName)}
      ${field('나에 대해 (에이전트가 참고합니다)', 'about', s.about, 3)}
      <label class="pa-field"><span>모델 공급자</span><select name="provider">${(state.providers || []).map((x) => `<option value="${x.id}"${x.id === (s.provider || 'anthropic') ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>
      <label class="pa-field" data-for="azure"><span>Azure 배포 이름 <em>(Foundry 포털의 배포 보기에 나오는 이름)</em></span><input name="azureModel" autocomplete="off" spellcheck="false" placeholder="예: claude-opus-5-5 또는 gpt 배포 이름" value="${esc(s.azureModel || '')}"><small class="pa-sub">${m.azure ? `리소스 ${esc(m.azure.resource)} · 키 ${esc(m.azure.hint)}` : 'Azure 리소스와 키는 System › Settings 에서 먼저 등록'}</small></label>
      <label class="pa-field" data-for="anthropic"><span>모델</span><select name="model">${state.models.map((x) => `<option value="${x.id}"${x.id === s.model ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}${known ? '' : `<option selected>${esc(s.model)}</option>`}</select></label>
      <label class="pa-field" data-for="effort"><span>생각의 깊이 <em>(Claude 에만 적용)</em></span><select name="effort">${state.efforts.map((x) => `<option${x === s.effort ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
      <div class="pa-field" data-for="anthropic"><span>모델 연결</span><div class="pa-keyrow">${m.needs === 'workspace' ? '워크스페이스 ID 필요 — System › Settings' : m.mode === 'key' ? `API 키 ${esc(m.hint)}` : m.mode === 'machine' ? '이 머신의 자격' : m.mode === 'mock' ? '연습 모드' : '연결 안 됨'}
        ${m.mode === 'key' || m.mode === 'machine' ? '<button class="pa-btn" value="unlink">연결 끊기</button>' : ''}</div></div>
      <label class="pa-check"><input type="checkbox" name="memoryConfirm"${s.memoryConfirm ? ' checked' : ''}> 기억하기 전에 "기억해 둘까요?"라고 묻기</label>
      <label class="pa-check"><input type="checkbox" name="brief"${state.brief.enabled ? ' checked' : ''}> 아침마다 오늘 챙길 것을 카드로 먼저 알려 주기 — <select name="briefHour">${Array.from({ length: 24 }, (_, h) => `<option value="${h}"${h === state.brief.hour ? ' selected' : ''}>${h}시</option>`).join('')}</select> 이후</label>
      <div class="pa-field"><span>기억 (모든 세션 공유)</span><div class="pa-mem">${state.memory.length ? state.memory.map((x) => `<div><span>${esc(x.text)}</span><button class="pa-icon" data-mem="${esc(x.id)}" aria-label="지우기">✕</button></div>`).join('') : '<em>아직 기억한 것이 없습니다.</em>'}</div></div>
      <p class="pa-sub">캐릭터: 타이리 (Tyri) — Tyri Pixel Avatar by Taeyoung Kim (tykimos), 개인·비상업 용도 라이선스.</p>${buttons('저장')}`, async (f) => {
      await call('POST', '/settings', { agentName: f.get('agentName'), about: f.get('about'), provider: f.get('provider'), azureModel: f.get('azureModel') || '', model: f.get('model'), effort: f.get('effort'), memoryConfirm: f.get('memoryConfirm') === 'on' });
      await call('POST', '/brief/settings', { enabled: f.get('brief') === 'on', hour: Number(f.get('briefHour')) });
      await loadState();
    });
    const pv = dialog.querySelector('[name=provider]'), show = () => { const az = pv.value !== 'anthropic'; dialog.querySelectorAll('[data-for]').forEach((x) => { x.hidden = x.dataset.for === 'azure' ? !az : x.dataset.for === 'anthropic' ? az : pv.value === 'azure-openai'; }); };
    pv.onchange = show; show();
    const un = dialog.querySelector('[value="unlink"]');
    if (un) un.onclick = async (e) => { e.preventDefault(); if (!confirm('저장된 모델 연결을 지울까요?')) return; await call('DELETE', '/setup', {}); dialog.close(); await loadState(); };
    dialog.querySelectorAll('[data-mem]').forEach((b) => { b.onclick = async (e) => { e.preventDefault(); state.memory = (await call('DELETE', `/memory/${b.dataset.mem}`, {})).memory; b.parentElement.remove(); }; });
  }

  /* ---------- 화면 테마(자동·라이트·다크) — 대시보드의 테마 설정을 그대로 쓴다 ---------- */
  const THEME_LABEL = { auto: '자동', light: '라이트', dark: '다크' }, THEME_ICON = { auto: '◐', light: '☀', dark: '☾' };
  const themeNow = () => (typeof currentTheme === 'function' ? currentTheme() : 'auto');
  const paintTheme = () => { const b = el('theme'); if (b) b.textContent = `${THEME_ICON[themeNow()]} ${THEME_LABEL[themeNow()]}`; };
  paintTheme(); addEventListener('pa-theme', paintTheme); addEventListener('storage', (e) => { if (e.key === 'ana-theme') paintTheme(); });

  /* ---------- 누르기 ---------- */
  const closeSide = () => root.classList.remove('side-open');
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act],[data-id],[data-fill],[data-go],[data-appr],[data-react],[data-copy],[data-brief],[data-card],.pa-tyri');
    if (!t || dialog.contains(t)) return;
    wake();
    if (t.dataset.brief || t.dataset.card) { briefClick(t).catch((x) => say(x.message)); return; }
    if (t.dataset.id) { cur = t.dataset.id; stream = { mid: '', text: '' }; closeSide(); loadSession(true).then(renderSide); return; }
    if (t.dataset.go !== undefined) { input.value = t.dataset.go; send(); return; }   // 첫 마디 칩: 누르면 바로 보낸다
    if (t.dataset.fill !== undefined) { input.value = t.dataset.fill; input.focus(); grow(); return; }
    if (t.dataset.appr !== undefined) { call('POST', `/sessions/${cur}/approve`, { toolUseId: sess.pending.toolUseId, ok: t.dataset.appr === '1' }).catch((x) => say(x.message)); return; }
    if (t.dataset.react) {
      const love = t.dataset.react === '❤️', on = !t.classList.contains('mine');
      call('POST', `/sessions/${cur}/react`, { mi: Number(t.dataset.mi), emoji: t.dataset.react }).catch((x) => say(x.message));
      if (on) { setMood(love ? 'love' : t.dataset.react === '🤔' ? 'thinking' : t.dataset.react === '😮' ? 'surprised' : 'happy', 2200); gesture('hop'); fx(t.dataset.react, 5); }
      return;
    }
    if (t.dataset.copy) {
      const it = sess.items.find((x) => x.t === 'agent' && String(x.mi) === t.dataset.copy);
      if (it && navigator.clipboard) navigator.clipboard.writeText(it.text).then(() => { t.textContent = '✓'; setTimeout(() => { t.textContent = '⧉'; }, 1200); }).catch(() => say('복사하지 못했습니다.'));
      return;
    }
    if (t.classList.contains('pa-tyri')) { const next = { wink_right: 'love', love: 'happy', happy: 'surprised' }[mood] || 'wink_right'; setMood(next, 1800); gesture(next === 'surprised' ? 'pop' : 'hop'); fx(next === 'love' ? ['💕', '❤️'] : next === 'surprised' ? '❗' : ['✨', '💫'], 4); return; }
    const act = t.dataset.act;
    if (act === 'new') newSession();
    else if (act === 'work') { workOpen = !workOpen; localStorage.setItem('pa-work', workOpen ? '1' : '0'); renderWork(); }
    else if (act === 'workFile') openWorkFile(t.dataset.path);
    else if (act === 'edit') editSession();
    else if (act === 'connectors') connectorsDialog();
    else if (act === 'theme') { const now = themeNow(), next = { auto: 'light', light: 'dark', dark: 'auto' }[now] || 'auto'; if (typeof setTheme === 'function') setTheme(next); paintTheme(); say(`화면 테마: ${THEME_LABEL[next]}`); }
    else if (act === 'attach') el('file').click();
    else if (act === 'emoji') { el('emo').hidden = !el('emo').hidden; }
    else if (act === 'down') { missed = 0; toBottom(true); }
    else if (act === 'handoff') handoff();
    else if (act === 'settings') settingsDialog();
    else if (act === 'openSide') root.classList.add('side-open');
    else if (act === 'closeSide') closeSide();
    else if (act === 'machine') connect({ mode: 'machine' });
  });

  // ANA 코딩 채팅은 버튼(오른쪽 아래) 뒤에 둔다: 코딩 에이전트가 없을 때 대시보드가 안내를 띄우며 스스로 여는 것을,
  // 사람이 직접 연 것이 아니라면 처음 한 번 닫아 둔다.
  let touched = false;
  addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true });
  setTimeout(() => { if (!touched && !/[?&]chat=/.test(location.search) && document.body.classList.contains('chatting') && typeof closeChat === 'function') closeChat(); }, 1800);

  loadState().then(() => { listen(); wake(); }).catch((e) => {
    msgs.innerHTML = `<div class="pa-hero"><h2>개인 에이전트를 열 수 없습니다</h2><p>${esc(e.message)}</p></div>`;
    input.disabled = true; el('send').disabled = true;
  });
})();
