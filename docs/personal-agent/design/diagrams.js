// personal-agent-ana 구조 그림 — Design 탭과 docs/personal-agent/DESIGN.md 가 쓴다.
// 그리는 키트: https://github.com/Agent-Native-Agent/skills/tree/main/diagram-svg (이 저장소에는 넣지 않는다).
// 다시 만들기: scripts/design-render.sh  →  docs/personal-agent/design/<이름>.svg, <이름>.dark.svg
const K = globalThis.DiagramKit || require(process.env.DIAGRAM_KIT || './diagram-kit.js');
const { T, B, BB, P, C, F, N, D, DB, W, bx, bc, chipsC, R } = K;

// 1. 전체 구조 — 사람은 화면 하나에서 두 에이전트와 말한다
function overview() {
  K.setId('pa-ov'); let s = '', w = '';
  const me = bc(82, 270, 46); s += C(82, 270, 46, '사람', '주인 한 명', 'o');
  s += F(160, 64, 300, 406, '브라우저 — dashboard.html', 'c');
  const work = bx(180, 110, 260, 64), sys = bx(180, 190, 260, 64), tabs = bx(180, 348, 260, 44), btn = bx(180, 398, 260, 52);
  s += BB(work, { tone: 's', title: 'Work 탭 — 개인 에이전트 채팅', sub: '세션 목록 · 타이리 · 반응' });
  s += BB(sys, { tone: 's', title: 'System › Settings · Usage', sub: '키 · 토큰 등록 · 사용량 · 예산' });
  s += BB(tabs, { tone: 'm', title: 'PRD · Design · 그 밖의 탭', fs: 14, bold: false });
  s += BB(btn, { tone: 'o', title: 'ANA 채팅 버튼', fs: 15 });
  s += F(520, 64, 330, 406, '서버 — server.js (Node 한 프로세스)', 'o');
  const pa = bx(540, 110, 290, 130), con = bx(540, 280, 290, 44), rt = bx(540, 348, 290, 102);
  s += BB(pa, { tone: 'n', title: 'personal/ — 개인 에이전트', sub: '엔진 · 세션 · 기억\n사용량 · 예산', fs: 16 });
  s += BB(con, { tone: 's', title: 'connectors/ — 연결(도구)' });
  s += BB(rt, { tone: 's', title: 'ANA 런타임', sub: 'channel-core.js · dashboard-api.js\n탭 · tmux 채널' });
  const api = bc(1050, 128, 40); s += C(1050, 128, 40, 'Claude API', '상용 API', 'a');
  const data = bx(930, 196, 240, 60); s += DB(930, 196, 240, 60, '데이터 폴더', '대화 · 키 · 사용량', 'm');
  const ext = bx(930, 286, 240, 32); s += P(930, 286, 240, 32, '웹 · 파일 · 메일 · 메신저', 'm');
  const cc = bc(1050, 400, 44); s += C(1050, 400, 44, '코딩 에이전트', 'tmux · 구독', 'o');
  w += W(me, 'r', work, 'l', { k: 'c', ka: 0.3 });
  w += W(me, 'r', btn, 'l', { k: 'o', ka: 0.7 });
  w += W(work, 'r', pa, 'l', { k: 'c', both: true, kb: 32 / 130, t: '대화 · SSE' });
  w += W(sys, 'r', pa, 'l', { k: 'c', kb: 112 / 130 });
  w += W(tabs, 'r', rt, 'l', { k: 'n', kb: 22 / 102 });
  w += W(btn, 'r', rt, 'l', { k: 'o', kb: 76 / 102 });
  w += W(pa, 'r', api, 'l', { k: 'a', ka: 18 / 130, t: '모델 호출', tx: -30 });
  w += W(pa, 'r', data, 'l', { k: 'n', both: true, ka: 116 / 130, t: '읽고 씀', tx: 6 });
  w += W(pa, 'b', con, 't', { k: 'c', t: '도구 실행', tx: 12, ty: 0, ta: 'start' });
  w += W(con, 'r', ext, 'l', { k: 'c' });
  w += W(rt, 'r', cc, 'l', { k: 'o', both: true, ka: 52 / 102, t: 'tmux 입력', tx: -30 });
  s += T(600, 508, '메인은 개인 에이전트 채팅, ANA 코딩 채팅은 버튼 하나 뒤', { fs: 16, b: true, c: 'ta' });
  return R('pa-ov', s + w, '사람은 한 화면에서 개인 에이전트(Claude API)와 ANA 코딩 에이전트(tmux) 둘과 대화한다.');
}

// 2. 한 턴 — 말 한 마디가 답이 되기까지
function turn() {
  K.setId('pa-turn'); let s = '', w = '';
  const b1 = bx(20, 120, 200, 72), b2 = bx(280, 120, 200, 72), b3 = bx(540, 120, 220, 72), b5 = bx(960, 120, 220, 72);
  const st = bx(280, 320, 200, 72), b4 = bx(540, 320, 220, 72), ap = bx(820, 320, 200, 72), fl = bx(960, 416, 220, 64);
  s += BB(b1, { tone: 's', title: '말 보내기', sub: '글 · 첨부(이미지 · PDF)' });
  s += BB(b2, { tone: 's', title: '예산 · 준비', sub: '월 한도 확인 · 지시문 조립' });
  s += BB(b3, { tone: 'n', title: '모델 호출', sub: 'Claude API 스트리밍', fs: 16 });
  s += BB(b5, { tone: 'g', title: '답 저장', sub: '세션에 기록 · 사용량 한 줄' });
  s += BB(st, { tone: 'c', title: '화면으로 흘려보내기', sub: '글자 · 반응 이모지 · 표정' });
  s += BB(b4, { tone: 's', title: '도구 실행', sub: '내장 도구 · 연결 도구' });
  s += BB(ap, { tone: 'o', title: '승인 카드', sub: '쓰기 도구는 사람이 승인' });
  s += D(960, 240, 220, 64, 'sessions/<id>.json', 'usage.jsonl', 's');
  [b1, b2, b3, b4, b5].forEach((b, i) => { s += N(b.x + 18, b.y + 18, String(i + 1), i === 4 ? 'g' : 'a'); });
  const file = bx(960, 240, 220, 64);
  w += W(b1, 'r', b2, 'l', { k: 'c' });
  w += W(b2, 'r', b3, 'l', { k: 'c' });
  w += W(b3, 'r', b5, 'l', { k: 'g', t: '도구 요청 없이 끝남' });
  w += W(b3, 'b', b4, 't', { k: 'c', ka: 0.7, kb: 0.7, t: '도구 요청', tx: 12, ty: 0, ta: 'start' });
  w += W(b4, 't', b3, 'b', { k: 'c', ka: 0.3, kb: 0.3, t: '결과', tx: -12, ty: 0, ta: 'end' });
  w += W(b3, 'b', st, 't', { k: 'c', ka: 0.08, dash: true, t: '쓰는 대로', tx: -34 });
  w += W(b4, 'r', ap, 'l', { k: 'o', both: true });
  w += W(b5, 'b', file, 't', { k: 'g' });
  s += T(600, 508, '모델이 도구를 그만 부를 때까지 돌고, 바깥을 바꾸는 일은 사람 승인을 거친다', { fs: 16, b: true, c: 'ta' });
  return R('pa-turn', s + w, '한 턴: 말을 받으면 예산을 확인하고 모델을 부르며, 도구 요청이 있으면 실행(쓰기는 승인)해 결과를 넣고 다시 부른 뒤 답을 저장한다.');
}

// 3. 연결 — 폴더 하나가 연결 하나
function connectors() {
  K.setId('pa-con'); let s = '', w = '';
  const fr = bx(20, 50, 330, 344);
  s += F(fr.x, fr.y, fr.w, fr.h, '연결 폴더 — connectors/<id>/connector.js', 'o');
  [['tools', '읽기 · 쓰기 도구와 입력 형식'], ['serverTools', '모델 쪽에서 도는 도구(웹 검색)'], ['config', '설정 칸 · 비밀 항목 선언'], ['status', '연결 상태 확인'], ['local · autoApprove', '로컬이면 묻지 않고 실행']]
    .forEach(([t, sub], i) => { s += B(40, 94 + i * 58, 290, 48, { tone: 's', title: t, sub, fs: 14, sfs: 13 }); });
  const ld = bx(430, 96, 240, 104), reg = bx(430, 270, 240, 64), en = bx(760, 96, 200, 104), ap = bx(760, 270, 200, 64);
  s += BB(ld, { tone: 'n', title: '로더', sub: 'personal/connectors.js\n검사 · 이름 <id>__<도구>', fs: 16 });
  s += BB(reg, { tone: 'a', title: '키 · 토큰 등록부', sub: '값은 다시 보여 주지 않음' });
  s += BB(en, { tone: 's', title: '엔진', sub: '켜진 연결의 도구만\n모델에 넘김' });
  s += BB(ap, { tone: 'o', title: '승인 카드', sub: '쓰기 도구' });
  const api = bc(1090, 148, 50), ext = bc(1090, 302, 50);
  s += C(1090, 148, 50, 'Claude API', '도구 고름', 'a') + C(1090, 302, 50, '바깥 서비스', '웹 · 메일 …', 'n');
  w += W(fr, 'r', ld, 'l', { k: 'c', ka: 98 / 344, t: '읽어 들임' });
  w += W(ld, 'r', en, 'l', { k: 'c', t: '도구 정의' });
  w += W(en, 'r', api, 'l', { k: 'a', both: true });
  w += W(reg, 't', ld, 'b', { k: 'a', dash: true, t: '자기 것만 읽음', tx: 12, ty: 0, ta: 'start' });
  w += W(en, 'b', ap, 't', { k: 'o', t: '쓰기일 때', tx: 12, ty: 0, ta: 'start' });
  w += W(ap, 'r', ext, 'l', { k: 'o', t: '승인 뒤' });
  s += T(600, 424, '지금 들어 있는 연결', { fs: 13, c: 'ts' });
  s += chipsC(600, 440, ['notes', 'search', 'web', 'files'], 'a', { fs: 14, h: 30, g: 8 });
  s += T(600, 508, '연결을 더하는 일은 폴더 하나를 더하는 일', { fs: 16, b: true, c: 'ta' });
  return R('pa-con', s + w, '연결은 폴더 하나이며, 로더가 선언된 도구를 읽어 엔진에 넘기고, 쓰기 도구는 승인을 거쳐 바깥 서비스에 닿는다.');
}

// 4. 데이터 경계 — 코드는 저장소에, 사람의 것은 데이터 폴더에
function data() {
  K.setId('pa-data'); let s = '', w = '';
  const L = bx(20, 50, 540, 400), Rg = bx(640, 50, 540, 400);
  s += F(L.x, L.y, L.w, L.h, '공개 저장소 — 코드와 문서만', 'a');
  s += F(Rg.x, Rg.y, Rg.w, Rg.h, '데이터 폴더 — 이 머신에만, 주인만 읽음', 'o');
  const left = [['server.js', '얇은 연결 지점'], ['dashboard.html', 'ANA 런타임 화면'], ['personal/', '엔진 · API · 화면'], ['connectors/', '연결 폴더들'], ['docs/personal-agent/', 'PRD · DESIGN'], ['personal/tyri/', '그림 — 별도 라이선스']];
  const right = [['secrets.json', '모델 키 · 키/토큰 등록부'], ['sessions/<id>.json', '대화 기록'], ['memory.json', '기억'], ['usage.jsonl', '토큰 수만'], ['attachments/', '붙인 파일'], ['settings.json · owner.json', '설정 · 주인']];
  left.forEach(([t, sub], i) => { s += D(40 + (i % 2) * 256, 96 + Math.floor(i / 2) * 80, 244, 64, t, sub, 's'); });
  right.forEach(([t, sub], i) => { s += D(660 + (i % 2) * 256, 96 + Math.floor(i / 2) * 80, 244, 64, t, sub, i === 0 ? 'o' : 's'); });
  s += chipsC(290, 356, ['커밋 전 secret-scan', '예시는 가짜 값만'], 'a', { fs: 14, h: 32, g: 10 });
  s += chipsC(910, 356, ['파일 권한 600', '화면에는 끝 4자만'], 'o', { fs: 14, h: 32, g: 10 });
  s += T(290, 420, '누구나 내려받는다', { fs: 13, c: 'ts' }) + T(910, 420, '저장소에 들어가지 않는다', { fs: 13, c: 'ts' });
  w += W(L, 'r', Rg, 'l', { k: 'c', both: true, t: '읽고 씀' });
  s += T(600, 508, '저장소에는 코드만, 사람의 것은 데이터 폴더에만', { fs: 16, b: true, c: 'ta' });
  return R('pa-data', s + w, '코드와 문서는 공개 저장소에, 대화 · 키 · 사용량 · 첨부는 이 머신의 데이터 폴더에만 둔다.');
}

module.exports = { overview, turn, connectors, data };
