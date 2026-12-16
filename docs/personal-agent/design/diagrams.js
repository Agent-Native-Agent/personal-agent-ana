// personal-agent-ana 구조 그림 — Design 탭과 docs/personal-agent/DESIGN.md 가 쓴다.
// 그리는 키트: https://github.com/Agent-Native-Agent/skills/tree/main/diagram-svg (이 저장소에는 넣지 않는다).
// 다시 만들기: scripts/design-render.sh  →  docs/personal-agent/design/<이름>.svg, <이름>.dark.svg
const K = globalThis.DiagramKit || require(process.env.DIAGRAM_KIT || './diagram-kit.js');
const { T, B, BB, P, C, F, N, D, DB, W, bx, bc, chipsC, R } = K;

// 1. 전체 구조 — 사용자는 화면 하나에서 두 에이전트와 말한다
function overview() {
  K.setId('pa-ov'); let s = '', w = '';
  const me = bc(82, 270, 46); s += C(82, 270, 46, '사용자', '소유자 1명', 'o');
  s += F(160, 64, 300, 406, '브라우저 — dashboard.html', 'c');
  const work = bx(180, 110, 260, 64), sys = bx(180, 190, 260, 64), tabs = bx(180, 348, 260, 44), btn = bx(180, 398, 260, 52);
  s += BB(work, { tone: 's', title: 'Work 탭 — 개인 에이전트 채팅', sub: '세션 목록 · 타이리 · 리액션' });
  s += BB(sys, { tone: 's', title: 'System › Settings · Usage', sub: '키 · 토큰 등록 · 사용량 · 예산' });
  s += BB(tabs, { tone: 'm', title: 'PRD · Design · 기타 탭', fs: 14, bold: false });
  s += BB(btn, { tone: 'o', title: 'ANA 채팅 버튼', fs: 15 });
  s += F(520, 64, 330, 406, '서버 — server.js (Node 단일 프로세스)', 'o');
  const pa = bx(540, 110, 290, 130), con = bx(540, 280, 290, 44), rt = bx(540, 348, 290, 102);
  s += BB(pa, { tone: 'n', title: 'personal/ — 개인 에이전트', sub: 'DeepAgents 루프 · 세션 · 메모리\n아침 브리핑 · 변경 감시 · 예산', fs: 16 });
  s += BB(con, { tone: 's', title: 'connectors/ — 커넥터' });
  s += BB(rt, { tone: 's', title: 'ANA 런타임', sub: 'channel-core.js · dashboard-api.js\n탭 · tmux 채널' });
  const api = bc(1050, 128, 40); s += C(1050, 128, 40, 'Claude API', '상용 API', 'a');
  const data = bx(930, 178, 240, 96); s += DB(930, 178, 240, 96, '데이터 폴더', '대화 · 키 · 사용량', 'm');
  const ext = bx(930, 286, 240, 32); s += P(930, 286, 240, 32, '웹 · 파일 · 메일 · 메신저', 'm');
  const cc = bc(1050, 400, 44); s += C(1050, 400, 44, '코딩 에이전트', 'tmux · 구독', 'o');
  w += W(me, 'r', work, 'l', { k: 'c', ka: 0.3 });
  w += W(me, 'r', btn, 'l', { k: 'o', ka: 0.7 });
  w += W(work, 'r', pa, 'l', { k: 'c', both: true, kb: 32 / 130, t: '대화 · SSE' });
  w += W(sys, 'r', pa, 'l', { k: 'c', kb: 112 / 130 });
  w += W(tabs, 'r', rt, 'l', { k: 'n', kb: 22 / 102 });
  w += W(btn, 'r', rt, 'l', { k: 'o', kb: 76 / 102 });
  w += W(pa, 'r', api, 'l', { k: 'a', ka: 18 / 130, t: '모델 호출', tx: -30 });
  w += W(pa, 'r', data, 'l', { k: 'n', both: true, ka: 116 / 130, t: '읽기 · 쓰기', tx: 12 });
  w += W(pa, 'b', con, 't', { k: 'c', t: '도구 실행', tx: 12, ty: 0, ta: 'start' });
  w += W(con, 'r', ext, 'l', { k: 'c' });
  w += W(rt, 'r', cc, 'l', { k: 'o', both: true, ka: 52 / 102, t: 'tmux 입력', tx: -30 });
  return R('pa-ov', s + w, '사용자는 한 화면에서 개인 에이전트(Claude API)와 ANA 코딩 에이전트(tmux) 둘과 대화한다.');
}

// 2. 한 턴 — 말 한 마디가 답이 되기까지
function turn() {
  K.setId('pa-turn'); let s = '', w = '';
  const b1 = bx(20, 120, 200, 72), b2 = bx(280, 120, 200, 72), b3 = bx(540, 120, 220, 72), b5 = bx(960, 120, 220, 72);
  const st = bx(280, 320, 200, 72), b4 = bx(540, 320, 220, 72), ap = bx(820, 320, 200, 72), fl = bx(960, 416, 220, 64);
  s += BB(b1, { tone: 's', title: '메시지 수신', sub: '텍스트 · 첨부(이미지 · PDF)' });
  s += BB(b2, { tone: 's', title: '준비', sub: '상태 복원 · 에이전트 생성' });
  s += BB(b3, { tone: 'n', title: '모델 호출', sub: '모델 어댑터 → Claude API', fs: 16 });
  s += BB(b5, { tone: 'g', title: '응답 저장', sub: '세션 기록 · 사용량 기록' });
  s += BB(st, { tone: 'c', title: '화면 스트리밍', sub: '텍스트 · 리액션 · 표정' });
  s += BB(b4, { tone: 's', title: '도구 실행', sub: '자체 도구 · 계획 · 파일 · task' });
  s += BB(ap, { tone: 'o', title: '승인 카드', sub: '쓰기 도구 · 메모리 저장' });
  s += D(960, 240, 220, 64, 'sessions/<id>.json', 'usage.jsonl', 's');
  [b1, b2, b3, b4, b5].forEach((b, i) => { s += N(b.x + 18, b.y + 18, String(i + 1), i === 4 ? 'g' : 'a'); });
  const file = bx(960, 240, 220, 64);
  w += W(b1, 'r', b2, 'l', { k: 'c' });
  w += W(b2, 'r', b3, 'l', { k: 'c' });
  w += W(b3, 'r', b5, 'l', { k: 'g', t: '도구 요청 없음' });
  w += W(b3, 'b', b4, 't', { k: 'c', ka: 0.7, kb: 0.7, t: '도구 요청', tx: 12, ty: 0, ta: 'start' });
  w += W(b4, 't', b3, 'b', { k: 'c', ka: 0.3, kb: 0.3, t: '결과', tx: -12, ty: 0, ta: 'end' });
  w += W(b3, 'b', st, 't', { k: 'c', ka: 0.08, dash: true, t: '스트리밍', tx: -34 });
  w += W(b4, 'r', ap, 'l', { k: 'o', both: true });
  w += W(b5, 'b', file, 't', { k: 'g' });
  return R('pa-turn', s + w, '한 턴: 말을 받으면 예산을 확인하고 모델을 부르며, 도구 요청이 있으면 실행(쓰기는 승인)해 결과를 넣고 다시 부른 뒤 답을 저장한다.');
}

// 3. 연결 — 폴더 하나가 연결 하나
function connectors() {
  K.setId('pa-con'); let s = '', w = '';
  const fr = bx(20, 50, 330, 344);
  s += F(fr.x, fr.y, fr.w, fr.h, '커넥터 폴더 — connectors/<id>/connector.js', 'o');
  [['tools', '읽기/쓰기 도구 · 입력 스키마'], ['serverTools', '서버 측 실행 도구(웹 검색)'], ['config', '설정 항목 · 시크릿 선언'], ['status', '연결 상태 점검'], ['local · autoApprove', '로컬 커넥터 — 승인 생략 가능']]
    .forEach(([t, sub], i) => { s += B(40, 94 + i * 58, 290, 48, { tone: 's', title: t, sub, fs: 14, sfs: 13 }); });
  const ld = bx(430, 96, 240, 104), reg = bx(430, 270, 240, 64), en = bx(760, 96, 200, 104), ap = bx(760, 270, 200, 64);
  s += BB(ld, { tone: 'n', title: '로더', sub: 'personal/connectors.js\n검사 · 이름 <id>__<도구>', fs: 16 });
  s += BB(reg, { tone: 'a', title: '키 · 토큰 저장소', sub: '값 비노출 · 권한 600' });
  s += BB(en, { tone: 's', title: '엔진', sub: '활성 커넥터 도구만\nDeepAgents 에 등록' });
  s += BB(ap, { tone: 'o', title: '승인 카드', sub: '쓰기 도구' });
  const api = bc(1090, 148, 50), ext = bc(1090, 302, 50);
  s += C(1090, 148, 50, 'Claude API', '도구 선택', 'a') + C(1090, 302, 50, '외부 서비스', '웹 · 메일 …', 'n');
  w += W(fr, 'r', ld, 'l', { k: 'c', ka: 98 / 344, t: '로드' });
  w += W(ld, 'r', en, 'l', { k: 'c', t: '도구 정의' });
  w += W(en, 'r', api, 'l', { k: 'a', both: true });
  w += W(reg, 't', ld, 'b', { k: 'a', dash: true, t: '해당 커넥터 키만', tx: 12, ty: 0, ta: 'start' });
  w += W(en, 'b', ap, 't', { k: 'o', t: '쓰기 도구', tx: 12, ty: 0, ta: 'start' });
  w += W(ap, 'r', ext, 'l', { k: 'o', t: '승인 뒤' });
  s += T(600, 424, '활성 커넥터', { fs: 13, c: 'ts' });
  s += chipsC(600, 440, ['notes', 'search', 'web', 'files'], 'a', { fs: 14, h: 30, g: 8 });
  return R('pa-con', s + w, '연결은 폴더 하나이며, 로더가 선언된 도구를 읽어 엔진에 넘기고, 쓰기 도구는 승인을 거쳐 외부 서비스에 닿는다.');
}

// 4. 데이터 경계 — 코드는 저장소에, 사용자의 것은 데이터 폴더에
function data() {
  K.setId('pa-data'); let s = '', w = '';
  const L = bx(20, 50, 540, 400), Rg = bx(640, 50, 540, 400);
  s += F(L.x, L.y, L.w, L.h, '공개 저장소 — 코드와 문서만', 'a');
  s += F(Rg.x, Rg.y, Rg.w, Rg.h, '데이터 폴더 — 로컬 전용 · 소유자만 접근', 'o');
  const left = [['server.js', '연동 지점'], ['dashboard.html', 'ANA 런타임 화면'], ['personal/', '엔진 · API · 화면'], ['connectors/', '커넥터 폴더'], ['docs/personal-agent/', 'PRD · DESIGN'], ['personal/tyri/', '이미지 — 별도 라이선스']];
  const right = [['secrets.json', '모델 키 · 커넥터 키/토큰'], ['sessions/<id>.json', '대화 기록'], ['memory.json', '메모리'], ['usage.jsonl', '토큰 수만 기록'], ['attachments/', '첨부 파일'], ['settings.json · owner.json', '설정 · 소유자']];
  left.forEach(([t, sub], i) => { s += D(40 + (i % 2) * 256, 96 + Math.floor(i / 2) * 80, 244, 64, t, sub, 's'); });
  right.forEach(([t, sub], i) => { s += D(660 + (i % 2) * 256, 96 + Math.floor(i / 2) * 80, 244, 64, t, sub, i === 0 ? 'o' : 's'); });
  s += chipsC(290, 356, ['커밋 전 secret-scan', '예시는 더미 값'], 'a', { fs: 14, h: 32, g: 10 });
  s += chipsC(910, 356, ['파일 권한 600', '화면 마스킹(끝 4자)'], 'o', { fs: 14, h: 32, g: 10 });
  s += T(290, 420, '공개', { fs: 13, c: 'ts' }) + T(910, 420, '저장소 미포함', { fs: 13, c: 'ts' });
  w += W(L, 'r', Rg, 'l', { k: 'c', both: true, t: '읽기 · 쓰기' });
  return R('pa-data', s + w, '코드와 문서는 공개 저장소에, 대화 · 키 · 사용량 · 첨부는 이 머신의 데이터 폴더에만 둔다.');
}

// 2. 에이전트 구성 — DeepAgents 가 루프를 돌리고, 모델 호출은 우리 관문(ClaudeChatModel)을 지난다
function agent() {
  K.setId('pa-agent'); let s = '', w = '';
  const me = bc(82, 270, 46); s += C(82, 270, 46, '사용자', '소유자 1명', 'o');
  const fr = bx(230, 50, 600, 420);
  s += F(fr.x, fr.y, fr.w, fr.h, 'DeepAgents 런타임 — 턴마다 생성 (createDeepAgent · LangGraph)', 'o');
  const loop = bx(250, 96, 560, 64);
  s += BB(loop, { tone: 'n', title: '에이전트 루프', sub: '모델 호출 ↔ 도구 실행 · 턴당 모델 호출 최대 24회', fs: 16 });
  const pil = [['시스템 프롬프트', '고정부 + 가변부'], ['자체 도구', '내장 4 · 연결'], ['계획 · 가상 파일', 'write_todos · 파일 7종'], ['서브에이전트', 'task · 범용 1종']]
    .map(([t, sub], i) => { const b = bx(250 + i * 144, 232, 128, 72); s += BB(b, { tone: i ? 's' : 'a', title: t, sub, fs: 14, sfs: 12 }); return b; });
  const low = [['사용자 승인', '쓰기 도구 · 메모리 저장', 'o'], ['대화 요약', '약 17만 토큰 초과 시', 's'], ['모델 어댑터', 'ClaudeChatModel\n예산 · 호출 수 · 사용량', 'a']]
    .map(([t, sub, tone], i) => { const b = bx(250 + i * 192, 372, 176, 76); s += BB(b, { tone, title: t, sub, fs: 14, sfs: 12 }); return b; });
  const sub = bx(930, 76, 240, 72); s += BB(sub, { tone: 's', title: '새 세션', sub: '동일 구성 · 메모리 공유 · 대화 분리' });
  const data = bx(930, 210, 240, 96); s += DB(930, 210, 240, 96, '데이터 폴더', '세션(대화 · 계획 · 가상 파일)', 'm');
  const api = bc(1050, 410, 46); s += C(1050, 410, 46, 'Claude API', '공식 SDK', 'a');
  w += W(me, 'r', fr, 'l', { k: 'o', both: true, kb: 220 / 420, t: '대화 · SSE' });
  pil.forEach((b, i) => { w += i ? W(loop, 'b', b, 't', { k: 'c', both: true, ka: (64 + i * 144) / 560 }) : W(b, 't', loop, 'b', { k: 'a', kb: 64 / 560 }); });
  w += W(fr, 'r', sub, 'l', { k: 'c', ka: 62 / 420, t: '생성' });
  w += W(fr, 'r', data, 'l', { k: 'n', both: true, ka: 208 / 420, t: '읽기 · 쓰기' });
  w += W(low[2], 'r', api, 'l', { k: 'a', both: true, t: '모델 호출', tx: 10 });
  return R('pa-agent', s + w, '에이전트 루프는 DeepAgents 가 돌린다. 시스템 프롬프트, 자체 도구, 계획과 가상 파일, 서브에이전트를 쓰며, 모든 모델 호출은 모델 어댑터를 지나 Claude API 로 간다. 쓰기는 사용자 승인을 거치고 긴 대화는 요약된다.');
}

module.exports = { overview, agent, turn, connectors, data };
