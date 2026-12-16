#!/usr/bin/env node
'use strict';
// 10쪽 설명서: submission.json · records/ · build/shots/ → description.pdf.  팀명을 바꾼 뒤 다시 실행한다. Chrome 필요(CHROME=/path/to/chrome).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawnSync } = require('node:child_process');
const here = path.resolve(__dirname, '..'), s = JSON.parse(fs.readFileSync(path.join(here, 'submission.json'), 'utf8'));
const recs = fs.readdirSync(path.join(here, 'records')).sort().map((f) => ({ f, ...JSON.parse(fs.readFileSync(path.join(here, 'records', f), 'utf8')) }));
const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const V = { act: '행동', silent: '침묵', hold: '보류', withdraw: '철회' }, ST = { pending: '결정 대기', approved: '승인', rejected: '거절', withdrawn: '철회됨' };
const shot = (n, h) => `<img style="max-height:${h}mm" src="data:image/png;base64,${fs.readFileSync(path.join(here, 'build/shots', `${n}.png`)).toString('base64')}">`;
const ul = (...a) => `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const table = (head, rows) => `<table><thead><tr>${head.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const sum = (k) => recs.reduce((a, r) => a + k(r.run), 0), model = recs.filter((r) => r.run.calls), count = (v) => recs.filter((r) => r.run.verdict === v).length;
const b = recs.find((r) => r.scenario === 'b'), a1 = recs[0];
const pages = [
  `<div class="cover"><small>${esc(s.competition.name)}</small><h1>타이리 변경 감시</h1><p class="lead">합의가 바뀔 때만 말하는 개인 에이전트</p>
   <dl><dt>팀명</dt><dd>${s.team ? esc(s.team) : '(미정)'}</dd><dt>대상</dt><dd>${esc(s.user)}</dd><dt>해결하는 문제</dt><dd>메일 · 일정 · 메신저로 흩어져 오는 변경 중 실제로 합의가 바뀐 것만 찾아내고, 다음 단계까지 준비</dd><dt>기반</dt><dd>LangChain Deep Agents · Claude · ANA (Agent-Native Agent)</dd><dt>저장소</dt><dd>github.com/Agent-Native-Agent/personal-agent-ana</dd></dl></div>`,
  `<h2>문제와 사용 전후</h2><h3>문제</h3>${ul('합의한 뒤에도 금액 · 날짜 · 장소는 계속 바뀜', '변경은 긴 메일 중간, 메신저 한 줄, 일정 알림에 섞여 도착', '같은 사실이 여러 번 와서 이미 처리한 일인지 매번 다시 확인', '알림을 모두 보내는 도구는 확인할 양을 줄이지 못함')}
   <h3>사용 전후</h3>${table(['상황', '사용 전', '사용 후'], [['수정 견적 도착', '지난 메일에서 이전 금액을 찾아 비교', '기존 · 변경 · 차이 표를 바로 확인'], ['한도 초과', '초과 여부를 직접 계산하고 결재 요청 작성', '결재자에게 보낼 요청문이 준비됨'], ['일정 변경', '다른 약속과 겹치는지 하나씩 확인', '영향받는 합의와 권하는 조치를 함께 확인'], ['같은 내용 재안내', '다시 읽고 이미 처리했는지 확인', '알림 없음. 이유는 기록에 남음'], ['정정 · 취소', '보낸 결재 요청을 기억해 되돌림', '대기 중인 제안이 자동으로 철회됨']])}
   <h3>핵심 원칙</h3>${ul('합의한 값이 바뀌지 않았으면 말하지 않음', '말할 때는 바로 쓸 수 있는 결과물을 함께 제공', '외부로 나가는 행동과 대장 수정은 승인 뒤에만 실행')}`,
  `<h2>사용자와 입력 · 결과</h2><h3>예제 사용자</h3>${table(['항목', '내용'], [['사용자', 'Alice — 직원 5명 회사의 운영 담당, 고객 워크숍을 혼자 준비'], ['목표', '1월 15일 워크숍을 예산 안에서 예정대로 여는 것'], ['결재 한도', '3,000,000원. 초과 시 Carol 의 승인 필요'], ['선호', '짧고 정중한 존댓말, 이모지 없이'], ['합의 대장', '대관 · 교재 인쇄 · 기조 강연 3건']])}
   <h3>입력</h3>${table(['경로', '동작'], [['파일 도착', 'inbox 폴더를 5초마다 확인. .txt · .md · .json'], ['직접 입력', '화면의 “이벤트 넣기” 또는 HTTP API'], ['이벤트 재생', '예제 시나리오 10건'], ['Gmail (선택)', '합의 상대가 보낸 새 메일만 5분마다 확인. 실제 계정 시험 전']])}
   <h3>결과</h3>${ul('변경표: 항목 · 기존 · 변경 · 차이', '영향: 다른 합의와의 충돌, 회신 기한', '제안: 권하는 다음 단계 하나와 이유', '보낼 글: 변경 수락 · 대안 요청 · 결재 요청 중 하나')}`,
  `<h2>핵심 장면 1 — 한도를 넘는 수정 견적</h2>${ul('입력: 대관 업체 메일. 녹화 장비가 추가되어 2,400,000원 → 3,300,000원', '판단: 한도 3,000,000원 초과이므로 수락 회신이 아닌 결재 요청', '결과: 변경표, 영향, 회신 기한, 결재 요청문')}<div class="two">${shot('act', 175)}${shot('result', 175)}</div>`,
  `<h2>핵심 장면 2 — 침묵 · 정정 · 거절</h2>${table(['이벤트', '판단', '이유', '사용자 결정'], recs.filter((r) => r.scenario === 'a').map((r) => [esc(r.label), `<b class="${r.run.verdict}">${V[r.run.verdict]}</b>`, esc(r.run.reason), r.run.action ? ST[r.run.action.status] : '—']))}
   ${ul('재수신: 원문이 같으면 모델을 호출하지 않음', '거절: 같은 값으로 바꾸자는 제안을 다시 알리지 않음', '지시문이 든 메일: 이벤트 본문은 자료로만 취급')}`,
  `<h2>Deep Agents 가 수행한 단계</h2><div class="flow">${['이벤트 도착|파일 · 메일 · 일정', '사전 차단|원문 중복', 'Deep Agents|조회 · 비교 · 작성', '서버 검증|인용 · 값 · 중복 · 한도', '사용자 결정|승인 · 거절'].map((x) => { const [p, q] = x.split('|'); return `<div><b>${p}</b><span>${q}</span></div>`; }).join('<i>→</i>')}</div>
   ${table(['단계', '도구', '하는 일'], [['원문 확인', 'events__read', '이벤트 전문 읽기'], ['현재 값 확인', 'agreements__list · agreements__get', '합의 대장과 변경 이력 조회'], ['이전 상태 확인', 'decisions__list · events__search', '이미 알린 변경, 승인 · 거절 이력, 앞선 메일 조회'], ['결과물 작성', 'write_file', 'Deep Agents 가상 파일 /result.md 에 변경표 · 영향 · 제안 작성'], ['판단 제출', 'report__submit', '판단 · 이유 · 근거 인용 · 변경 값 · 보낼 글 제출']])}
   <h3>실제 실행 순서 — ${esc(a1.label)}</h3><p class="mono">${a1.run.steps.map((x) => esc(x.tool)).join(' → ')}</p>
   <h3>구성</h3>${ul('createDeepAgent 로 이벤트마다 에이전트 한 번 실행', '읽기 도구 5개와 제출 도구 1개만 추가. 발송 도구는 제공하지 않음', `모델 ${esc(a1.run.model)}, 실행당 최대 14회 호출`, `모델을 부른 ${model.length}건 평균: 호출 ${(sum((r) => r.calls) / model.length).toFixed(1)}회, ${(sum((r) => r.ms || 0) / model.length / 1000).toFixed(1)}초, 약 $${(sum((r) => r.usage.cost) / model.length).toFixed(3)}`)}`,
  `<h2>통제와 추적</h2>${table(['서버 검증', '통과 조건', '걸렸을 때'], [['근거 인용', '인용문이 원문 또는 대장에 그대로 있음', '이유를 돌려주고 다시 제출'], ['대장 대조', '항목이 존재하고 현재 값과 다름', '다시 제출'], ['중복 알림', '같은 변경을 알린 적 없음', '침묵으로 제출하도록 반려'], ['결재 한도', '초과면 결재 요청, 이내면 회신', '다시 제출'], ['결과물', '/result.md 작성됨', '다시 제출']])}
   ${ul('세 번 반려되면 행동 없이 보류', '승인 시점에 대장 값이 달라졌으면 승인 거부', '승인한 글은 outbox 폴더에 저장', '대장은 변경 수락을 승인했을 때만 수정하고 이력을 남김')}<h3>실행 기록 화면 — 서버가 한 번 반려한 사례</h3>${shot('trace', 118)}`,
  `<h2>개인화 — 결재 한도만 바꾼 비교</h2>${ul('메일 내용과 합의 대장은 동일', '바꾼 값: 결재 한도 하나')}${table(['', '한도 3,000,000원', '한도 5,000,000원'], [['행동', esc(a1.run.action.label), esc(b.run.action.label)], ['받는 사람', esc(a1.run.action.to), esc(b.run.action.to)], ['제목', esc(a1.run.action.subject), esc(b.run.action.subject)], ['이유', esc(a1.run.reason), esc(b.run.reason)]])}${shot('variant', 118)}<h3>이력 반영</h3>${ul('거절한 변경은 이후 이벤트의 판단 근거로 사용', '승인으로 바뀐 값은 다음 이벤트부터 현재 값으로 비교')}`,
  `<h2>실행 기록과 재현</h2>${table(['기록', '이벤트', '판단', '호출', '비용'], recs.map((r) => [`<span class="mono">${r.f}</span>`, esc(r.label), V[r.run.verdict], `${r.run.calls}회`, `$${r.run.usage.cost.toFixed(3)}`]))}
   ${ul(`총 ${recs.length}건: 행동 ${count('act')} · 침묵 ${count('silent')} · 철회 ${count('withdraw')}. 모두 미리 정한 기대 판단과 같음`, `실제 Claude API 로 실행, 총 약 $${sum((r) => r.usage.cost).toFixed(2)}`, '기록 내용: 입력 원문, 도구 호출과 응답, 근거 인용, 서버 검증, 최종 행동, 사용자 결정')}
   <h3>실행 방법</h3><pre>git clone https://github.com/Agent-Native-Agent/personal-agent-ana
cd personal-agent-ana && npm ci

# 키 없이 재현: 기록된 모델 응답 + 실제 도구 · 검증 · 승인 코드
node submissions/langchain-personal-agent-2026/replay.cjs

# 실제 모델로 실행
ANTHROPIC_API_KEY=... node submissions/langchain-personal-agent-2026/replay.cjs --live

# 화면: Submissions → 예제 재생
PERSONAL_PROVIDER=mock npm start    # http://127.0.0.1:8809</pre><p>Node.js 24.13.1 이상 필요</p>`,
  `<h2>기존 자산 · 새로 구현한 범위 · 한계</h2>${table(['구분', '내용'], [['기존 자산', 'ANA v0.29.0 런타임(대시보드, 서버, 코딩 에이전트 채팅) · 타이리 캐릭터 이미지'], ['공개 패키지', 'deepagents · langchain · @langchain/langgraph · @anthropic-ai/sdk'], ['대회 기간 구현 (12-11 ~)', '개인 에이전트 채팅 · 세션, Deep Agents 연결부, 커넥터, 사용량 · 예산'], ['본 출품의 핵심 (12-16)', '변경 감시 엔진, 합의 대장, 서버 검증, 승인 · 철회, 실행 기록, 예제 재생, Submissions 화면, 테스트 8건']])}
   <p>구현에는 코딩 에이전트(Claude Code)를 사용</p><h3>알려진 한계</h3>${ul(...s.limits.map(esc))}<h3>다음 단계</h3>${ul('실제 Gmail 계정으로 검증하고 초안 저장까지 연결', '계약서 · 견적서에서 합의 후보를 뽑아 확인받기', '사용자가 잘못된 침묵을 표시하면 판단 기준에 반영')}`,
];
if (pages.length !== 10) throw new Error('10쪽이어야 합니다');
const html = `<!doctype html><meta charset="utf-8"><title>${esc(s.title)}</title><style>
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font:10.5pt/1.6 "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#1D2939;word-break:keep-all}
.p{width:210mm;height:297mm;padding:19mm 18mm 16mm;page-break-after:always;position:relative;overflow:hidden}.p:last-child{page-break-after:auto}.p>footer{position:absolute;bottom:9mm;left:18mm;right:18mm;display:flex;justify-content:space-between;font-size:8pt;color:#98A2B3}
h2{font-size:19pt;line-height:1.35;margin:0 0 7mm}h3{font-size:12pt;margin:6mm 0 2mm}ul{margin:2mm 0 4mm;padding-left:5mm}li{margin:.8mm 0}
table{width:100%;border-collapse:collapse;font-size:9.3pt;line-height:1.5;margin:2mm 0 4mm}th{text-align:left;color:#667085;font-size:8.6pt}th,td{padding:1.7mm 3mm 1.7mm 0;border-bottom:.2mm solid #E4E7EC;vertical-align:top}td:first-child{font-weight:600}
img{display:block;max-width:100%;margin:3mm auto;border:.2mm solid #E4E7EC;border-radius:1.5mm}.two{display:grid;grid-template-columns:1fr;gap:2mm}.two img{max-height:98mm!important}
.mono,pre{font-family:Menlo,monospace;font-size:8.2pt}pre{background:#F2F4F7;padding:3.5mm;border-radius:1.5mm;white-space:pre-wrap;line-height:1.55}b.act{color:#1F3F8F}b.silent{color:#667085}
.flow{display:flex;align-items:center;gap:2mm;margin:0 0 6mm}.flow div{flex:1;background:#F2F4F7;border-radius:1.5mm;padding:3mm 2mm;text-align:center}.flow b{display:block;font-size:9.5pt}.flow span{font-size:7.8pt;color:#667085}.flow i{font-style:normal;color:#98A2B3}
.cover{padding-top:52mm}.cover small{color:#667085;font-size:10.5pt}.cover h1{font-size:36pt;line-height:1.25;margin:4mm 0 2mm}.lead{font-size:15pt;margin:0 0 24mm;color:#475467}.cover dl{display:grid;grid-template-columns:32mm 1fr;gap:3.5mm 0;margin:0;border-top:.3mm solid #1D2939;padding-top:7mm}.cover dt{color:#667085}.cover dd{margin:0;font-weight:600}
</style>${pages.map((p, i) => `<section class="p">${p}<footer><span>타이리 변경 감시</span><span>${i + 1} / 10</span></footer></section>`).join('')}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'desc-')), f = path.join(tmp, 'd.html'); fs.writeFileSync(f, html);
const chrome = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
const r = spawnSync(chrome, ['--headless=new', '--disable-gpu', `--user-data-dir=${tmp}/p`, '--no-pdf-header-footer', `--print-to-pdf=${path.join(here, 'description.pdf')}`, `file://${f}`], { encoding: 'utf8', timeout: 90000 });
fs.rmSync(tmp, { recursive: true, force: true });
console.log(r.status === 0 ? 'description.pdf' : r.stderr || r.error); process.exit(r.status === 0 ? 0 : 1);
