'use strict';
// 설명서 본문(한국어)
module.exports = ({ s, recs, esc, V, ST, shot, ul, table, sum, model, count, a1, b }) => [
  `<div class="cover"><small>${esc(s.competition.name)} 제출작</small><h1>타이리 변경 감시</h1><p class="lead">합의가 바뀔 때만 말하는 개인 에이전트</p><p class="state">${esc(s.statement)}</p>
   <dl><dt>팀명</dt><dd>${s.team ? esc(s.team) : '(미정)'}</dd><dt>대상</dt><dd>${esc(s.user)}</dd><dt>해결하는 문제</dt><dd>메일 · 일정 · 메신저로 흩어져 오는 변경 중 실제로 합의가 바뀐 것만 찾아내고, 다음 단계까지 준비</dd><dt>기반</dt><dd>LangChain Deep Agents · Claude · ANA (Agent-Native Agent)</dd><dt>저장소</dt><dd>github.com/Agent-Native-Agent/personal-agent-ana</dd></dl></div>`,
  `<h2>대회 제출 개요</h2><p>${esc(s.statement)}</p>${table(['항목', '내용'], [['대회', '2026 LangChain Personal Agent Hackathon — LangChain Community 공식 행사'], ['주최 · 주관', 'LangChain KR(랭체인코리아) · AIFactory(인공지능팩토리)'], ['후원', '한빛앤 · Braincrew'], ['기간', '2026-12-07 20:00 ~ 12-21 20:00'], ['과제', '랭체인 Deep Agents 로 한 사람의 업무 · 학습 · 생활을 돕는 개인 에이전트 구현'], ['대회 페이지', 'aifactory.space/ko/competitions/9326']])}
   <h3>대회 주제</h3><blockquote>내가 매번 묻지 않아도 무엇을 해야 하는지 알아차리고, 실제로 도움이 되는 다음 단계까지 준비할 수 있는가?</blockquote>${ul('알아차림: 도착한 이벤트를 합의 대장 · 지난 결정과 비교해 바뀐 값만 감지', '다음 단계: 변경표와 바로 보낼 글을 준비하고 승인 대기')}
   <h3>최소 구현 범위 대응</h3>${table(['요구', '구현', '쪽'], [['사용자', '소규모 회사 운영 담당자. 목표 · 결재 한도 · 말투 설정', '3'], ['입력', '파일 도착(inbox 폴더) · 직접 입력 · 이벤트 재생 · Gmail(선택, 실제 계정 시험 전)', '9'], ['판단', 'Deep Agents 가 읽기 도구 5개로 원문과 이전 상태 확인', '6'], ['결과', '변경표 · 영향 · 제안과 회신문 또는 결재 요청문', '4'], ['통제', '바뀐 값이 없으면 침묵. 발신과 대장 수정은 승인 뒤에만', '5 · 7'], ['기록', '입력 · 근거 인용 · 도구 호출 · 서버 검증 · 결정을 실행마다 JSON 으로 저장', '7 · 9']])}`,
  `<h2>사용자와 문제 · 사용 전후</h2><h3>문제</h3>${ul('합의한 뒤에도 금액 · 날짜 · 장소는 계속 바뀜', '변경은 긴 메일 중간, 메신저 한 줄, 일정 알림에 섞여 도착', '같은 사실이 여러 번 와서 이미 처리한 일인지 매번 다시 확인')}
   <h3>사용 전후</h3>${table(['상황', '사용 전', '사용 후'], [['수정 견적 도착', '지난 메일에서 이전 금액을 찾아 비교', '기존 · 변경 · 차이 표를 바로 확인'], ['한도 초과', '초과 여부를 직접 계산하고 결재 요청 작성', '결재자에게 보낼 요청문이 준비됨'], ['일정 변경', '다른 약속과 겹치는지 하나씩 확인', '영향받는 합의와 권하는 조치를 함께 확인'], ['같은 내용 재안내', '다시 읽고 이미 처리했는지 확인', '알림 없음. 이유는 기록에 남음'], ['정정 · 취소', '보낸 결재 요청을 기억해 되돌림', '대기 중인 제안이 자동으로 철회됨']])}
   <h3>예제 사용자</h3>${table(['항목', '내용'], [['사용자', 'Alice — 직원 5명 회사의 운영 담당, 고객 워크숍을 혼자 준비'], ['목표', '1월 15일 워크숍을 예산 안에서 예정대로 여는 것'], ['결재 한도', '3,000,000원. 초과 시 Carol 의 승인 필요'], ['선호', '짧고 정중한 존댓말, 이모지 없이'], ['합의 대장', '대관 · 교재 인쇄 · 기조 강연 3건']])}`,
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
