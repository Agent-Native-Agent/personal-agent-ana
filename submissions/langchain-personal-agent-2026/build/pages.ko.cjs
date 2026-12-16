'use strict';
// 설명서 본문(한국어)
module.exports = ({ s, recs, esc, V, ST, shot, svg, ul, table, sum, model, count, a1, b, c1, a5, ev, rc, tp, mail }) => [
  `<div class="cover"><small>${esc(s.competition.name)} 제출작</small><h1>타이리 퍼스널 에이전트</h1><p class="lead">합의가 바뀌면 먼저 알아차리고, 보낼 글까지 준비하는 개인 에이전트</p>${shot('app-watch', 96)}
   <dl><dt>팀명</dt><dd>${esc(s.team)}</dd><dt>대상</dt><dd>${esc(s.user)}</dd><dt>핵심 기능</dt><dd>변경 감시 · 아침 브리핑 · 세션별 작업 대화</dd><dt>기반</dt><dd>LangChain Deep Agents · Claude · ANA (Agent-Native Agent)</dd><dt>저장소</dt><dd>github.com/Agent-Native-Agent/personal-agent-ana</dd></dl><p class="state">${esc(s.statement)}</p></div>`,
  `<h2>대회 제출 개요</h2>${table(['항목', '내용'], [['대회', '2026 LangChain Personal Agent Hackathon — LangChain Community 공식 행사'], ['주최 · 주관 · 후원', 'LangChain KR(랭체인코리아) · AIFactory(인공지능팩토리) · 한빛앤, Braincrew'], ['과제', '랭체인 Deep Agents 로 한 사람의 업무 · 학습 · 생활을 돕는 개인 에이전트 구현'], ['대회 페이지', 'aifactory.space/ko/competitions/9326']])}
   <h3>대회 주제</h3><blockquote>내가 매번 묻지 않아도 무엇을 해야 하는지 알아차리고, 실제로 도움이 되는 다음 단계까지 준비할 수 있는가?</blockquote>${ul('알아차림: 도착한 이벤트를 합의 대장(합의한 금액 · 날짜 · 장소 목록) · 지난 결정과 비교해 바뀐 값만 감지', '다음 단계: 변경표와 바로 보낼 글을 준비하고 승인 대기')}
   <h3>최소 구현 범위 대응</h3>${table(['요구', '구현', '쪽'], [['사용자', '여러 약속을 혼자 챙기는 사람. 목표 · 결재 한도 · 말투 · 판단 기준 설정', '3'], ['입력', 'inbox 폴더의 파일 · 직접 입력 · 예제 재생 · Gmail(선택, 실제 계정 시험 전)', '5'], ['판단', 'Deep Agents 가 읽기 도구 5개로 원문과 이전 상태 확인', '6'], ['결과', '변경표 · 영향 · 제안과 회신문 또는 결재 요청문', '4 · 7'], ['통제', '바뀐 값이 없으면 침묵. 발신과 대장 수정은 승인 뒤에만', '8'], ['기록', '입력 · 근거 인용 · 도구 호출 · 서버 검증 · 결정을 실행마다 저장', '8 · 10']])}
   <h3>결과 요약</h3>${table(['항목', '측정값'], [['별도 검증 세트', `${ev.n}건 × 2회 실행, 기대 판단과 ${ev.right} / ${ev.n * 2} 일치(강화 전 구성). 자체 작성 자료, ${ev.multi}건은 두 판단을 정답으로 인정`], ['구성 강화 뒤 확인', `저장된 제출문 ${rc.pass} / ${rc.total} 통과(검토 순서 검사는 제외). 망가뜨린 제출문 ${tp.n}건 중 차단 ${tp.held} · 경고 ${tp.warned} · 그냥 통과 ${tp.n - tp.held - tp.warned}`], ['실행 기록', `${recs.length}건 공개: 행동 ${count('act')} · 침묵 ${count('silent')} · 철회 ${count('withdraw')}`], ['이벤트 1건 처리', `평균 ${ev.sec}초 · 약 $${ev.cost}. 행동 판단만 보면 ${ev.actSec}초 · $${ev.actCost} (강화 전 구성)`]])}`,
  `<h2>사용자와 문제 · 사용 전후</h2><h3>문제</h3>${ul('합의한 뒤에도 금액 · 날짜 · 장소는 계속 바뀜', '변경은 긴 메일 중간, 메신저 한 줄, 일정 알림에 섞여 도착', '같은 사실이 여러 번 와서 이미 처리한 일인지 매번 다시 확인')}
   <h3>사용 전후</h3>${table(['상황', '사용 전', '사용 후'], [['수정 견적 도착', '지난 메일에서 이전 금액을 찾아 비교', '기존 · 변경 · 차이 표를 바로 확인'], ['한도 초과', '초과 여부를 계산하고 결재 요청 작성', '결재자에게 보낼 요청문이 준비됨'], ['일정 변경', '다른 약속과 겹치는지 하나씩 확인', '영향받는 합의와 권하는 조치를 함께 확인'], ['같은 내용 재안내', '다시 읽고 이미 처리했는지 확인', '알림 없음. 이유는 기록에 남음'], ['정정 · 취소', '보내려던 결재 요청을 기억해 되돌림', '대기 중인 제안은 자동 철회. 이미 보낸 요청이면 정정 글 준비(규칙 시험으로 확인)']])}
   <h3>적용 영역 — 검증 세트의 세 사용자</h3>${table(['영역', '사용자', '지키는 합의', '잡아낸 변경 예'], [['업무', 'Dana, 프리랜서 번역가', '번역 마감 · 번역료 · 납품일', '원고 마감 2월 26일 → 12일, 자막 납품 이틀 뒤로 붙어 대안 요청'], ['생활', 'Evan, 이사 준비 중인 직장인', '이사 시작 · 청소 방문 · 설치 비용', '이사 금액 130만 → 165만 원, 한도를 넘어 배우자에게 승인 요청'], ['학습', 'Grace, 석사 논문 학기', '심사 일시 · 초고 제출 · 영문 교정', '초고 제출 4월 23일 → 16일, 교정 완료일보다 앞서 대안 요청']])}
   <h3>본 설명서의 예제 사용자</h3>${table(['항목', '내용'], [['사용자', 'Alice — 직원 5명 회사의 운영 담당, 1월 15일 고객 워크숍을 혼자 준비'], ['결재 한도 · 말투', '3,000,000원, 초과 시 Carol 의 승인 필요 · 짧고 정중한 존댓말'], ['합의 대장', '대관 · 교재 인쇄 · 기조 강연 3건']])}<p class="note">등장인물 · 업체 · 금액은 모두 지어낸 자료</p>`,
  `<h2>서비스 화면 — 하루의 흐름</h2><div class="shotrow">${shot('app-ask', 68)}<div><b>아침 브리핑과 대화</b>${ul('위쪽 카드: 오늘 챙길 것. 결정 대기 건이 먼저', '“오늘 내가 결정할 게 있어?”에 변경 감시의 결과로 답변')}</div></div><div class="shotrow">${shot('app-session', 68)}<div><b>세션</b>${ul('워크숍 준비를 별도 대화로 분리', '12단계 계획과 작업 파일 2개를 만들고 이어서 작업')}</div></div><div class="grid" style="margin-top:3mm"><figure>${shot('app-open', 56)}<figcaption><b>미해결 변경</b> 거절했거나 답을 기다리는 변경. 전화로 결재를 받으면 “결재 받음”을 눌러 이어서 진행</figcaption></figure><figure>${shot('app-approved', 56)}<figcaption><b>승인 뒤</b> 복사하거나 메일 앱으로 열기</figcaption></figure></div>
   ${ul('합의 등록: 대화로 요청하면 승인 카드 확인 뒤 대장에 저장', '연결: 대화 · 브리핑 · 변경 감시가 같은 대장과 판단 기록을 사용', '화면은 실제 서비스를 별도 데이터 폴더에서 실행해 캡처. 대화 · 브리핑은 실제 Claude 호출, 변경 감시는 실제 호출 기록의 재생')}`,
  `<h2>시스템 구성도</h2>${svg('system', 128)}<h3>이벤트 처리 흐름</h3>${svg('flow', 84)}`,
  `<h2>Deep Agents 활용</h2>${svg('deep', 72)}${table(['기능', '적용', '적용 이유'], [
    ['memory', '/memory/AGENTS.md 에 목표 · 한도 · 말투 · 사용자가 쓴 판단 기준', '사용자가 바뀌어도 코드와 프롬프트는 그대로'],
    ['skills', '수락 · 대안 요청 · 결재 요청 작성 규칙 3종', '목록만 먼저 보고, 행동을 정한 뒤 해당 규칙 하나만 읽음'],
    ['subagents', 'impact-checker — 합의 대장과 가상 파일 읽기만 가능, 쓰기 전면 금지', '메일 본문 없이 충돌만 계산. 위임 내용은 합의 · 항목 · 새 값뿐이며 서버가 대장 값으로 다시 작성'],
    ['permissions', '쓰기는 /result.md 만 허용, 나머지 거부', '메일 속 지시문이 메모리 · 스킬을 바꾸지 못함'],
    ['harness profile', '기본 서브에이전트(general-purpose)와 쓰지 않는 파일 도구 제거', '맡길 수 있는 일과 권한을 최소로 제한'],
    ['middleware', '위임 글 재작성, 검토한 값 · 규칙을 읽은 순서 · 서브에이전트 호출 기록', '검토한 값과 제출한 값이 다르거나, 검토 → 규칙 → 제출 순서가 아니면 서버가 반려. 이전 구성의 기록을 재생할 때는 순서 검사 제외'],
    ['가상 파일', 'write_file 로 변경표 · 영향 · 제안 작성', '서버가 파일을 검사한 뒤 화면에 표시'],
    ['계획 · 요약', '대화 에이전트의 todos · 문맥 요약, 8만 자가 넘는 도구 결과는 가상 파일로 이동', '세션 안에서 여러 단계 작업 지속']])}
   <h3>기록된 실행 순서 — ${esc(a1.label)} (강화 전 구성)</h3><p class="mono">${a1.run.steps.map((x) => esc(`${x.by ? `[${x.by}] ` : ''}${x.tool}${x.ok === false ? ' ✗ 서버 반려' : ''}`)).join(' → ')}</p>
   <h3>검증 세트에서 측정한 사용 양상</h3>${ul(`서브에이전트: 행동 판단 ${ev.actRuns}회 중 ${ev.actTask}회 호출, 침묵 · 보류 ${ev.quietRuns}회 중 ${ev.quietTask}회`, `스킬 적용 전 구성(run1)과 비교: 판정은 ${ev.before} / ${ev.n} 로 같고 비용은 건당 $${ev.costBefore} → $${ev.cost}. 정확도가 아니라 권한 분리와 개인 기준 반영을 위한 적용`, `첫 제출 반려: 행동 판단 ${ev.actRuns}회 중 ${ev.refused}회. 결과물 작성과 제출을 한 응답에서 부른 것이 원인이며, 이후 같은 응답의 결과물도 검사하도록 수정`, '위 기록은 검토 결과를 보기 전에 작성 규칙을 읽음. 지금은 이런 순서를 반려', 'interruptOn 미사용: 승인은 몇 시간 뒤, 서버 재시작 뒤에도 가능해야 하므로 체크포인터 대신 서버의 승인 기록으로 처리')}`,
  `<h2>핵심 장면 — 한도를 넘는 수정 견적</h2>${ul('입력: 대관 업체 메일. 녹화 장비가 추가되어 2,400,000원 → 3,300,000원', '판단: 한도 3,000,000원 초과이므로 수락 회신이 아닌 결재 요청', '결과: 변경표, 영향, 회신 기한, 결재자에게 보낼 글')}<div class="scene"><div><h3 style="margin-top:0">받은 메일 — 표시한 부분이 근거로 인용됨</h3>${mail}<h3>결과물</h3>${shot('result', 90)}</div><div>${shot('act', 165)}</div></div>
   <h3>다음 단계</h3>${ul('승인 전에 글 수정 가능. 승인하면 받는 사람 · 제목 · 본문이 채워진 메일 작성 창 열기', 'Carol 의 답이 오거나 “결재 받음”을 누르면 업체 확정 회신을 준비하고, 사용자가 승인하면 대장 수정 (규칙 시험으로 확인, 실제 모델 실행 전)', '대관 업체가 다음 날 견적을 취소하자 대기 중이던 요청을 스스로 철회 (기록 06)')}`,
  `<h2>침묵 · 정정 · 통제</h2>${table(['이벤트', '판단', '이유', '사용자 결정'], recs.filter((r) => r.scenario === 'a').slice(1).map((r) => [esc(r.label), `<b class="${r.run.verdict}">${V[r.run.verdict]}</b>`, esc(r.run.reason), r.run.action ? ST[r.run.action.status] : '—']))}
   <h3>서버 검증</h3>${table(['검증', '통과 조건'], [['근거 인용', '인용문이 원문 또는 대장에 그대로 있음'], ['대장 대조 · 중복', '현재 값과 다르고, 이미 알린 변경이 아님'], ['원문 값 · 보낼 글', '원문에 없는 값이면 한 번 되묻고, 다시 제출하면 경고 표시. 상대에게 요청하는 값은 따로 표시. 결재 한도 금액은 상대에게 보낼 글에 쓰지 않음'], ['결재 한도', '금액이 한도를 넘으면 결재 요청만 가능. 결재자의 답이 온 뒤의 확정 회신에는 그 문장을 표시하고 사용자가 승인 여부 확인'], ['받는 사람', '회신은 등록된 합의 상대, 결재 요청은 결재자 한 명에게만. 보낸 사람 칸에 주소가 둘 이상이면 보류'], ['침묵 · 철회', '합의 상대의 연락에 처음 보는 금액 · 날짜 · 시각 · 호수가 있으면 한 번 되물음. 철회는 주소가 확인된 합의 상대만 가능'], ['영향 검토', '검토 담당이 대장을 읽었고, 제출한 값이 검토한 값과 같으며, 그 뒤 작성 규칙을 읽음']])}
   <div class="side"><div>${ul('세 번 반려되면 행동 없이 보류. 되묻기는 횟수에서 제외', '보류는 “확인 필요”에 표시, “다시 판단” 가능', '거절했거나 답을 기다리는 변경은 “미해결 변경”에 표시', '변경 감시 에이전트에 발송 도구 없음', '대장은 사용자의 승인과 직접 수정으로만 바뀌고 이력 보존', '승인 시점에 대장 값이나 한도가 달라졌으면 승인 거부')}</div>${shot('trace', 60)}</div>`,
  `<h2>개인화와 판단 정확성</h2><h3>같은 메일, 다른 기준</h3>${table(['바꾼 값', '이전 판단', '바꾼 뒤 판단'], [['결재 한도<br>300만 → 500만 원', `${esc(a1.run.action.label)} → ${esc(a1.run.action.to)}`, `${esc(b.run.action.label)} → ${esc(b.run.action.to)}`], [`사용자가 쓴 기준 한 줄<br>“${esc(c1.profile.criteria[0])}”`, `${esc(a5.run.action.label)}`, `${esc(c1.run.action.label)} (기록 c1, 스킬 적용 전 구성)<br>${esc(c1.run.reason)}`]])}<div class="pair">${shot('variant', 37)}${shot('variant-c', 37)}</div>
   ${ul('판단 기록 화면에서 “기준 저장” → 다음 실행의 메모리에 포함. 실행마다 당시 기준을 함께 기록')}
   <h3>별도 검증 세트 — eval/cases.json</h3>${table(['영역', '건수', '행동', '침묵 · 보류', '1회차', '2회차'], ev.rows.map((r) => [{ dana: '업무', evan: '생활', grace: '학습' }[r.p], r.n, r.act, r.quiet, `${r.r2} / ${r.n}`, `${r.r3} / ${r.n}`]))}
   ${ul('기대 판단을 먼저 커밋(53394fd)한 뒤 첫 실행. 스킬 적용 전 구성의 결과도 공개', '위 실행 뒤 프롬프트 · 도구 · 서버 검증을 강화. 강화 구성은 실제 모델로 다시 실행하지 못했고 저장된 제출문으로 확인. 제출문에 검토 단계가 없어 순서 검사는 제외', `결과가 하나로 정해지지 않는 ${ev.multi}건은 두 판단을 모두 정답으로 인정`, '자료와 정답을 개발자가 직접 작성. 실제 업무 메일에서의 정확도는 미측정')}
   <h3>망가뜨린 제출문 시험 — eval/recheck.cjs, 모델 호출 없음</h3>${table(['바꾼 곳', '건수', '차단', '경고 표시', '그냥 통과'], Object.entries(rc.tampered).map(([k, x]) => [k, x.n, x.held, x.warned, x.n - x.held - x.warned]))}`,
  `<h2>재현 · 구현 범위 · 한계</h2>${table(['실행 기록', '판단', '호출', '비용', '실행 기록', '판단', '호출', '비용'], Array.from({ length: Math.ceil(recs.length / 2) }, (_, i) => [recs[i], recs[i + Math.ceil(recs.length / 2)]].flatMap((r) => r ? [`<span class="mono">${r.f}</span>`, V[r.run.verdict], `${r.run.calls}회`, `$${r.run.usage.cost.toFixed(3)}`] : ['', '', '', ''])))}
   <pre>git clone https://github.com/Agent-Native-Agent/personal-agent-ana && cd personal-agent-ana && npm ci   # Node.js 24.13.1+
# 키 없이 재현: 기록된 모델 응답 + 실제 Deep Agents · 도구 · 검증 · 승인 코드
node submissions/langchain-personal-agent-2026/replay.cjs
node submissions/langchain-personal-agent-2026/eval/recheck.cjs   # 서버 검증만 시험
# 실제 모델: 예제 ${recs.length}건, 검증 세트 24건
ANTHROPIC_API_KEY=... node submissions/langchain-personal-agent-2026/replay.cjs --live
ANTHROPIC_API_KEY=... node submissions/langchain-personal-agent-2026/eval/run.cjs --save mine
# 화면: Submissions → 예제 재생
PERSONAL_PROVIDER=mock npm start    # http://127.0.0.1:8809</pre>
   ${table(['구분', '내용'], [['기존 자산', 'ANA v0.29.0 런타임(대시보드, 서버, 코딩 에이전트 채팅) · 타이리 캐릭터 이미지'], ['공개 패키지', 'deepagents · langchain · @langchain/langgraph · @anthropic-ai/sdk'], ['대회 기간 구현', '개인 에이전트 대화 · 세션 · 브리핑 · 커넥터 · 사용량, 변경 감시 엔진 · 합의 대장 · 서버 검증 · 실행 기록 · 검증 세트. 코딩 에이전트(Claude Code) 사용']])}<h3>알려진 한계</h3>${ul(...s.limits.map(esc))}`,
];
