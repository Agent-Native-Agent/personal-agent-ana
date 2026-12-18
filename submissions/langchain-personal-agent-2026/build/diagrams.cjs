// 설명서의 구성도(한국어 · 영어). 다시 만들기: scripts/design-render.sh submissions/langchain-personal-agent-2026/build/diagrams.cjs submissions/langchain-personal-agent-2026/build/svg
const K = globalThis.DiagramKit || require(process.env.DIAGRAM_KIT);
const { BB, F, DB, W, bx, S, T } = K;
const FS = { fs: 16, sfs: 13 };
function system(id, t) {
  K.setId(id); let s = '', w = '';
  const me = bx(240, 12, 200, 50), web = bx(20, 100, 640, 120), srv = bx(20, 268, 860, 330);
  s += BB(me, { tone: 'o', title: t.user, sub: t.userSub, ...FS });
  s += F(web.x, web.y, web.w, web.h, t.web, 'c') + F(srv.x, srv.y, srv.w, srv.h, '', 'o') + T(466, 292, t.srv, { fs: 13, c: 'ts', w: 700 });
  const cards = bx(40, 142, 180, 62), chat = bx(240, 142, 200, 62), pane = bx(460, 142, 180, 62), ev = bx(700, 100, 180, 120);
  s += BB(cards, { tone: 's', title: t.cards, sub: t.cardsSub, ...FS }) + BB(chat, { tone: 's', title: t.chat, sub: t.chatSub, ...FS }) + BB(pane, { tone: 's', title: t.pane, sub: t.paneSub, ...FS }) + BB(ev, { tone: 'a', title: t.ev, sub: t.evSub, ...FS });
  const brief = bx(40, 312, 180, 88), talk = bx(240, 312, 200, 88), watch = bx(540, 312, 320, 88);
  s += BB(brief, { tone: 's', title: t.brief, sub: t.briefSub, ...FS }) + BB(talk, { tone: 'n', title: t.talk, sub: t.talkSub, ...FS }) + BB(watch, { tone: 'n', title: t.watch, sub: t.watchSub, ...FS });
  const con = bx(40, 486, 260, 88), ad = bx(320, 486, 250, 88), ver = bx(590, 486, 270, 88);
  s += BB(con, { tone: 's', title: t.con, sub: t.conSub, ...FS }) + BB(ad, { tone: 'a', title: t.ad, sub: t.adSub, ...FS }) + BB(ver, { tone: 'o', title: t.ver, sub: t.verSub, ...FS });
  const ext = bx(40, 650, 260, 70), api = bx(320, 650, 250, 70), data = bx(590, 644, 270, 82);
  s += BB(ext, { tone: 'm', title: t.ext, sub: t.extSub, ...FS }) + BB(api, { tone: 'a', title: t.api, sub: t.apiSub, ...FS }) + DB(data.x, data.y, data.w, data.h, t.data, t.dataSub, 'm');
  const at = (b, x) => (x - b.x) / b.w;
  const down = (a, b, x, o) => W(a, 'b', b, 't', { ka: at(a, x), kb: at(b, x), ...o });
  w += down(me, web, 340, { k: 'o', both: true });
  w += down(cards, brief, 130, { k: 'c', both: true }) + down(chat, talk, 340, { k: 'c', both: true }) + down(pane, watch, 590, { k: 'o', both: true }) + down(ev, watch, 790, { k: 'a' });
  w += W(talk, 'r', watch, 'l', { k: 'c', t: t.read });
  w += down(brief, con, 130, { k: 'c' }) + down(talk, con, 270, { k: 'c', both: true }) + down(talk, ad, 380, { k: 'a', both: true }) + down(watch, ad, 555, { k: 'a', both: true }) + down(watch, ver, 725, { k: 'o', both: true, t: t.refuse, tx: 12, ty: 0, ta: 'start' });
  w += down(con, ext, 170, { k: 'o', t: t.after, tx: 12, ty: 0, ta: 'start' }) + down(ad, api, 445, { k: 'a', both: true }) + down(ver, data, 725, { k: 'n', t: t.save, tx: 12, ty: 0, ta: 'start' });
  return S(id, 900, 738, t.aria, s + w);
}
function flow(id, t) {
  K.setId(id); let s = '', w = '';
  const X = [10, 246, 482, 718], box = (i, y, h, tone, k) => { const b = bx(X[i], y, 172, h); s += BB(b, { tone, title: t[k], sub: t[`${k}Sub`], ...FS }); return b; };
  const a = box(0, 20, 88, 'a', 'ev'), b = box(1, 20, 88, 's', 'gate'), c = box(2, 20, 88, 'n', 'judge'), d = box(3, 20, 88, 'o', 'ver');
  const si = box(1, 168, 76, 'm', 'same'), tl = box(2, 168, 76, 's', 'tools'), vd = box(3, 168, 76, 's', 'kinds');
  const me = box(3, 304, 128, 'o', 'user'), yes = box(2, 304, 58, 'g', 'yes'), no = box(2, 374, 58, 'm', 'no'), log = bx(X[0], 304, 408, 128);
  s += DB(log.x, log.y, log.w - 40, log.h, t.log, t.logSub, 'm');
  const lg = bx(log.x, log.y, log.w - 40, log.h);
  w += W(a, 'r', b, 'l', { k: 'c' }) + W(b, 'r', c, 'l', { k: 'c' }) + W(c, 'r', d, 'l', { k: 'c', ka: 0.3, kb: 0.3 }) + W(d, 'l', c, 'r', { k: 'o', ka: 0.72, kb: 0.72 });
  w += W(b, 'b', si, 't', { k: 'n', t: t.dup, tx: 12, ty: 0, ta: 'start' }) + W(c, 'b', tl, 't', { k: 'c', both: true }) + W(d, 'b', vd, 't', { k: 'c', t: t.pass, tx: 12, ty: 0, ta: 'start' });
  w += W(vd, 'b', me, 't', { k: 'o', t: t.act, tx: 12, ty: 0, ta: 'start' });
  w += W(me, 'l', yes, 'r', { k: 'g', ka: 29 / 128 }) + W(me, 'l', no, 'r', { k: 'n', ka: 99 / 128 }) + W(yes, 'l', lg, 'r', { k: 'n', kb: 29 / 128 }) + W(no, 'l', lg, 'r', { k: 'n', kb: 99 / 128 });
  return S(id, 900, 446, t.aria, s + w);
}
const KO = { user: '사용자', userSub: '소유자 1명', web: '브라우저 — Work 화면', srv: '서버 — Node 단일 프로세스', cards: '브리핑 카드', cardsSub: '오늘 확인할 일 3~5건', chat: '채팅 · 세션', chatSub: '계획 · 작업 파일 · 승인', pane: '변경 감시', paneSub: '제안 승인 · 거절', ev: '이벤트', evSub: 'inbox 폴더\n직접 입력\nGmail (선택)',
  brief: '아침 브리핑', briefSub: '할 일 · 일정\n결정 대기 건', talk: '대화 에이전트', talkSub: 'Deep Agents\n계획 · 파일 · 서브에이전트', watch: '변경 감시 에이전트', watchSub: 'Deep Agents\n원문 · 감시 대상 · 지난 결정 비교', read: '조회 · 등록', con: '커넥터', conSub: '메모 · 파일 · 웹 · Gmail · Calendar\n쓰기 도구는 승인 카드', ad: '모델 어댑터', adSub: '예산 · 호출 수 상한\n사용량 기록', ver: '서버 검증', verSub: '근거 인용 · 값 · 중복\n금액 한도 · 받는 사람', refuse: '제출 · 반려', after: '승인 뒤 쓰기', save: '저장', ext: '외부 서비스', extSub: '메일 · 일정 · 웹', api: '모델 커넥터', apiSub: 'Claude API · Azure OpenAI\nFoundry 의 Claude', data: '데이터 폴더', dataSub: '등록 값 · 판단 기록 · 세션', aria: '타이리 퍼스널 에이전트 시스템 구성도' };
const EN = { user: 'User', userSub: 'one owner', web: 'Browser: Work screen', srv: 'Server: one Node process', cards: 'Brief cards', cardsSub: '3 to 5 for today', chat: 'Chat, sessions', chatSub: 'plan, files, approval', pane: 'Change watch', paneSub: 'approve or decline', ev: 'Events', evSub: 'inbox folder\nmanual entry\nGmail (optional)',
  brief: 'Morning brief', briefSub: 'to-dos, calendar\npending decisions', talk: 'Chat agent', talkSub: 'Deep Agents: plan,\nfiles, sub-agent', watch: 'Change-watch agent', watchSub: 'Deep Agents: compares original,\nwatched items and past decisions', read: 'read, add', con: 'Connectors', conSub: 'notes, files, web, Gmail, Calendar\nwrites need approval', ad: 'Model adapter', adSub: 'budget, call limit\nusage log', ver: 'Server checks', verSub: 'quotes, values, duplicates\namount limit, recipient', refuse: 'submit, refuse', after: 'after approval', save: 'save', ext: 'Outside services', extSub: 'mail, calendar, web', api: 'Model connectors', apiSub: 'Claude API, Azure OpenAI,\nClaude in Foundry', data: 'Data folder', dataSub: 'watched items, runs, sessions', aria: 'System diagram of Tyri Personal Agent' };
const FKO = { ev: '이벤트', evSub: '메일 · 메신저 · 일정\n문서', gate: '사전 차단', gateSub: '원문 해시 비교\n모델 호출 없음', judge: 'Deep Agents', judgeSub: '조회 · 비교 · 작성\n최대 20회 호출', ver: '서버 검증', verSub: '인용 · 값 · 중복\n한도 · 받는 사람', same: '미알림', sameSub: '이유만 기록', tools: '읽기 도구 5종', toolsSub: '원문 · 등록 값 · 이력\n발송 도구 없음', kinds: '판단 4종', kindsSub: '미알림 · 보류 · 철회\n제안', user: '사용자 결정', userSub: '변경표 확인\n메시지 수정\n승인 · 거절', yes: '승인', yesSub: '메시지 저장 · 등록 값 반영', no: '거절', noSub: '미해결 변경으로 유지', log: '감시 대상 · 판단 기록 · 판단 기준', logSub: '다음 이벤트를 판단할 때 다시 조회', dup: '같은 원문', pass: '통과', act: '제안', aria: '이벤트 하나가 판단되고 결정되기까지의 흐름' };
const FEN = { ev: 'Event', evSub: 'mail, messenger,\ncalendar, document', gate: 'Pre-check', gateSub: 'compares originals\nno model call', judge: 'Deep Agents', judgeSub: 'look up, compare,\nwrite (max 20 calls)', ver: 'Server checks', verSub: 'quotes, values, limit\nduplicates, recipient', same: 'Silent', sameSub: 'reason logged', tools: '5 read tools', toolsSub: 'original, watched items,\nhistory. No sending', kinds: '4 verdicts', kindsSub: 'silent, hold,\nwithdraw, act', user: 'User decides', userSub: 'change table\nedit the message\napprove or decline', yes: 'Approve', yesSub: 'save, update value', no: 'Decline', noSub: 'stays as unresolved', log: 'Watched items, run log, criteria', logSub: 'looked up again for the next event', dup: 'identical', pass: 'accepted', act: 'act', aria: 'How one event is judged and decided' };
// Deep Agents 구성 — 변경 감시 에이전트
function deep(id, t) {
  K.setId(id); let s = '', w = '';
  const G = { fs: 19, sfs: 15.5 }, ev = bx(10, 8, 346, 76), main = bx(10, 120, 880, 66), ver = bx(544, 8, 346, 76), at = (b, x) => (x - b.x) / b.w;
  s += BB(ev, { tone: 'a', title: t.ev, sub: t.evSub, ...G }) + BB(main, { tone: 'n', title: t.main, sub: t.mainSub, fs: 20, sfs: 15.5 }) + BB(ver, { tone: 'o', title: t.ver, sub: t.verSub, ...G });
  w += W(ev, 'b', main, 't', { k: 'c', ka: at(ev, 183), kb: at(main, 183) }) + W(main, 't', ver, 'b', { k: 'c', ka: at(main, 660), kb: at(ver, 660) }) + W(ver, 'b', main, 't', { k: 'o', ka: at(ver, 774), kb: at(main, 774) });
  const perm = bx(10, 374, 346, 60), ck = bx(544, 374, 346, 60);
  s += BB(perm, { tone: 'o', title: t.perm, sub: t.permSub, ...G }) + BB(ck, { tone: 's', title: t.ck, sub: t.ckSub, ...G });
  t.parts.forEach(([title, sub, tone], i) => {
    const b = bx(10 + i * 178, 222, 168, 116), x = b.x + 84; s += BB(b, { tone, title, sub, ...G });
    w += W(main, 'b', b, 't', { k: 'c', both: i > 1, ka: at(main, x) });
    if (i < 2) w += W(b, 'b', perm, 't', { k: 'o', kb: at(perm, x) });
    if (i === 3) w += W(b, 'b', ck, 't', { k: 'c', both: true, kb: at(ck, x) });
  });
  return S(id, 900, 442, t.aria, s + w);
}
const DKO = { ev: '이벤트', evSub: '바뀐 값이 있는지\n판단 요청', main: 'createDeepAgent', mainSub: 'harness profile · middleware · 이벤트마다 1회 실행 · 최대 20회 호출', ver: '서버 검증', verSub: '값 · 한도 · 검토 순서\n반려 시 이유 전달', parts: [['메모리', 'AGENTS.md\n목표 · 한도 · 말투\n사용자의 판단 기준', 's'], ['스킬 3종', '수락 · 대안 · 승인\n검토 뒤 하나만 읽음', 's'], ['자체 도구', '원문 · 등록 값 · 결정\n읽기 도구 5종', 's'], ['서브에이전트', 'impact-checker\n다른 감시 대상과 충돌', 's'], ['가상 파일', '/result.md\n변경표 · 영향 · 제안', 's']], ck: '별도 컨텍스트', ckSub: '감시 대상 · 항목 · 새 값만 서버가 전달', perm: 'permissions', permSub: '메모리 · 스킬은 읽기, /result.md 만 쓰기', aria: '변경 감시 에이전트의 Deep Agents 구성' };
const DEN = { ev: 'Event', evSub: 'did an agreed\nvalue change?', main: 'createDeepAgent', mainSub: 'harness profile, middleware, one run per event, at most 20 calls', ver: 'Server checks', verSub: 'values, limit, order\nreturns the reason', parts: [['Memory', 'AGENTS.md: goal, limit,\ntone, user’s criteria', 's'], ['3 skills', 'accept, alternative,\napproval. Reads one', 's'], ['Own tools', 'original, watched items,\ndecisions. Read only', 's'], ['Sub-agent', 'impact-checker\nconflicts with others', 's'], ['Virtual file', '/result.md: changes,\nimpact, suggestion', 's']], ck: 'Separate context', ckSub: 'server sends item, field, value', perm: 'permissions', permSub: 'memory, skills read-only; writes /result.md', aria: 'Deep Agents composition of the change-watch agent' };
module.exports = { deep: () => deep('ty-deep', DKO), deepEn: () => deep('ty-deepen', DEN), system: () => system('ty-sys', KO), systemEn: () => system('ty-sysen', EN), flow: () => flow('ty-flow', FKO), flowEn: () => flow('ty-flowen', FEN) };
