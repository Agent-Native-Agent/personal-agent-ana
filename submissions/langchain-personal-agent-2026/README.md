# 타이리 퍼스널 에이전트

**한국어** · [English](README.en.md)

계약 · 예약 · 구독 · 마감 — 등록해 둔 값이 바뀌면 먼저 알아차리고, 보낼 글까지 준비하는 개인 에이전트

팀 **타이리매니저**

![변경 감시 화면](build/shots/app-watch.jpg)

> **대회 제출작.** 본 산출물은 LangChain KR(랭체인코리아)이 주최하고 AIFactory(인공지능팩토리)가 주관하는 “2026 LangChain Personal Agent Hackathon”에 제출하기 위해 작성했습니다.

| | |
|---|---|
| 대회 | [2026 LangChain Personal Agent Hackathon](https://aifactory.space/ko/competitions/9326) — LangChain Community 공식 행사 |
| 주최 · 주관 · 후원 | LangChain KR(랭체인코리아) · AIFactory(인공지능팩토리) · 한빛앤, Braincrew |
| 과제 | 랭체인 Deep Agents 로 한 사람의 업무 · 학습 · 생활을 돕는 개인 에이전트 구현 |
| 대회 주제 | “내가 매번 묻지 않아도 무엇을 해야 하는지 알아차리고, 실제로 도움이 되는 다음 단계까지 준비할 수 있는가?” |
| 본 출품의 답 | 도착한 이벤트를 감시 대상과 비교해 바뀐 값만 알아차리고, 변경표와 보낼 글을 준비한 뒤 승인을 기다림 |

- 설명서(10쪽): [한국어](description.pdf) · [English](description.en.pdf)
- 영상(자막): [한국어](demo.mp4) · [English](demo.en.mp4) — 모델 응답은 Azure OpenAI 커넥터로 실행한 기록의 재생. 화면 · 검증 · 승인은 실제 동작
- 실행 기록 11건: [records/](records) — 현재 구성, Azure OpenAI 커넥터(`gpt-chat-latest`)
- 별도 검증 세트 24건과 결과: [eval/](eval)
- 예제 데이터: [example/scenario.json](example/scenario.json) — 모두 지어낸 인물 · 업체 · 금액
- 코드: [personal/watch.js](../../personal/watch.js) · 스킬 [personal/skills/](../../personal/skills) · 화면 [personal/ui/watch.js](../../personal/ui/watch.js) · 테스트 [personal/personal.test.cjs](../../personal/personal.test.cjs)

## 적용 범위

| 분류 | 감시 대상 예 | 확인 방법 |
|---|---|---|
| 계약 | 대관 · 교재 인쇄 · 기조 강연 | 예제 실행 기록 11건(Azure OpenAI) |
| 업무 · 생활 · 학습 | 번역 마감 · 이사 비용 · 논문 심사 일시 | 검증 세트 24건, 실제 모델 실행 4회(Claude API 3 · Azure OpenAI 1) |
| 예약 · 구독 · 마감 | 항공 출발 시각 · 월 요금 · 과제 마감 | 서버 검증 시험(모델 실행 기록 없음) |

- 감시 대상 = 이름 + 분류 + 상대 + “항목: 값”. 분류와 항목 이름은 자유 입력, 추가 화면에 분야별 예시 4종
- 금액 한도 · 승인자는 선택. 비워 두면 한도 검사 없이 동작
- 대화에서 등록 가능: “이 예약 지켜봐 줘” → 승인 카드 확인 뒤 저장
- 기본 화면은 범용 대화: 세션 · 커넥터(Gmail · Calendar · 웹) · 스킬 · 파일 작업. 변경 감시는 그 위에서 스스로 알아차리는 기능
- 모델도 고정하지 않음: 설정의 모델 커넥터로 교체

## 모델 커넥터

에이전트 · 도구 · 서버 검증 코드는 그대로 두고 모델만 설정에서 교체합니다. Deep Agents 는 LangChain 채팅 모델 어댑터 하나만 쓰고, 어댑터가 고른 커넥터를 호출합니다.

| 커넥터 | 연결 방식 | 확인 |
|---|---|---|
| Claude API | 공식 SDK. 생각의 깊이 · 웹 검색 · 프롬프트 캐시 · 거절 대체 적용 | 검증 세트 3회(run1 ~ run3, 강화 전 구성), 대화 · 브리핑 화면 |
| Azure OpenAI | Microsoft Foundry 리소스의 chat completions. 메시지 · 도구 호출 형식을 양방향 변환 | `gpt-chat-latest`: 실행 기록 11건, 검증 세트 24 / 24(run4, 현재 구성), 대화와 도구 호출 |
| Microsoft Foundry 의 Claude | 공식 Foundry SDK | 가짜 응답 시험만. 실제 배포로는 확인 전 |

- 등록: System › Settings 에 키 · 리소스 입력(화면에는 끝 4자만 표시)
- 선택: Work 탭 설정에서 커넥터와 배포 이름
- 명령줄 도구: `ANTHROPIC_API_KEY` 또는 `AZURE_RESOURCE` · `AZURE_API_KEY` · `AZURE_DEPLOYMENT`(Foundry 의 Claude 는 `AZURE_KIND=claude` 추가)
- 코드: [personal/provider.js](../../personal/provider.js) · [personal/deep.js](../../personal/deep.js)

## 서비스 화면

| | |
|---|---|
| ![아침 브리핑](build/shots/app-brief.jpg) 아침 브리핑: 결정 대기 건을 먼저 표시 | ![메인 대화](build/shots/app-ask.jpg) “오늘 내가 결정할 게 있어?”에 답변 |
| ![세션](build/shots/app-session.jpg) 세션: 12단계 계획과 작업 파일 | ![승인 뒤](build/shots/app-approved.jpg) 승인 뒤: 복사 · 메일 앱으로 열기 |
| ![미해결 변경](build/shots/app-open.jpg) 미해결 변경: 거절했거나 답을 기다리는 건 | ![보낼 글](build/shots/act.jpg) 변경표 · 원문 근거 · 보낼 글. 고친 뒤 승인 가능 |

## 구성도

![시스템 구성도](build/svg/system.svg)

## Deep Agents 활용

![Deep Agents 구성](build/svg/deep.svg)

| 기능 | 적용 | 코드 |
|---|---|---|
| memory | 목표 · 한도 · 말투 · 사용자가 쓴 기준을 `/memory/AGENTS.md` 로 전달 | `personal/watch.js` |
| skills | 수락 · 대안 요청 · 승인 요청 작성 규칙. 영향 검토 뒤 해당 규칙 하나를 읽어야 제출 가능 | `personal/skills/` |
| subagents | `impact-checker` 가 감시 대상 · 항목 · 새 값만 받아 다른 감시 대상과의 충돌을 계산. 위임 글은 서버가 등록 값으로 다시 작성. 답은 `responseFormat` 으로 충돌 · 여유 · 영향 없음 목록을 받아 서버가 제출과 대조. 쓰기 전면 금지 | `personal/watch.js` |
| harness profile | 기본 서브에이전트(general-purpose)와 쓰지 않는 파일 도구 제거 | `registerHarnessProfile` |
| middleware | 위임 글 재작성, 검토한 값과 순서(검토 → 규칙 → 제출) 기록, 서브에이전트의 모든 호출 기록 | `WatchGuard` · `WatchTrace` |
| permissions | 쓰기는 `/result.md` 만 허용. 메일 속 지시문이 메모리 · 스킬을 바꾸지 못함 | `personal/watch.js` |
| 가상 파일 | 변경표 · 영향 · 제안 작성, 제출 전에 서버가 검사 | `personal/watch.js` |
| todos · 요약 | 대화 세션의 계획과 긴 문맥 정리 | `personal/engine.js` |

## 동작

1. 이벤트 도착: inbox 폴더의 파일, 직접 입력, 예제 재생, Gmail(선택)
2. 원문이 이미 받은 것과 같으면 모델 호출 없이 침묵
3. Deep Agents 가 원문 · 감시 대상 · 지난 결정을 조회해 비교하고 결과물 작성
4. 서버가 근거 인용 · 현재 값 · 중복 · 금액 한도 · 받는 사람 · 영향 검토 여부를 검증. 틀리면 반려, 세 번 반려되면 보류. 원문에 없는 값 같은 의심은 모아서 한 번 되묻고(반려 횟수에서 제외), 다시 제출하면 경고를 달아 표시. 한도를 넘는 금액은 같은 금액에 승인자의 답이나 사용자의 “승인 받음”이 있어야 수락할 수 있고, 승인자가 다른 금액을 말했으면 그 금액으로 다시 승인을 요청(앞선 답의 문장을 카드에 표시)
5. 바뀐 값이 있을 때만 변경표와 보낼 글을 승인 카드로 표시. 켜 두면 화면을 닫아도 이 컴퓨터의 알림으로 새 제안 · 보류와 회신 기한을 알림
6. 승인하면 outbox 폴더에 저장하고 메일 앱으로 열 수 있음. 변경 수락이면 감시 대상을 수정. 거절한 변경은 다시 알리지 않고 “미해결 변경”에 표시. Gmail 을 연결했으면 같은 대화의 답장 초안으로 저장 가능
7. 승인자의 답이 오거나 사용자가 “승인 받음”을 누르면 상대에게 보낼 확정 회신을 준비. 승인인지는 사용자가 승인자의 문장을 보고 확인. 이미 보낸 요청의 변경이 취소되면 정정 글을 준비

## 실행

Node.js 24.13.1 이상.

```sh
git clone https://github.com/Agent-Native-Agent/personal-agent-ana
cd personal-agent-ana
npm ci

# 키 없이 재현. 모델 응답만 기록된 것을 쓰고 도구 · 검증 · 승인은 실제 코드가 실행됨(검토 → 규칙 → 제출 순서 검사 포함)
node submissions/langchain-personal-agent-2026/replay.cjs

# 원문의 금액 · 값 · 승인 표현을 바르게 읽는지: 회귀 시험표 101건(직접 작성), 평가용 에이전트가 쓴 표 다섯 개(첫 실행 132건 중 40, 134건 중 93, 106건 중 73, 108건 중 79, 108건 중 84건 일치. 승인이 아닌 답을 승인으로 읽은 것은 네 번째 첫 실행 30건 중 4건, 다섯 번째 30건 중 1건. 고친 뒤에도 73건은 다르게 읽으며 목록을 출력)
node submissions/langchain-personal-agent-2026/eval/expressions.cjs
# 서버 검증만 시험: 저장된 제출문 48건과 일부러 망가뜨린 제출문 176건
node submissions/langchain-personal-agent-2026/eval/recheck.cjs

# 실제 모델로 실행: 예제 11건. Claude API 커넥터(강화 전 구성에서 약 $0.65)
ANTHROPIC_API_KEY=... node submissions/langchain-personal-agent-2026/replay.cjs --live

# 별도 검증 세트 24건. Azure OpenAI 커넥터(입력 약 60만 · 출력 약 1만 3천 토큰)
AZURE_RESOURCE=... AZURE_API_KEY=... AZURE_DEPLOYMENT=... node submissions/langchain-personal-agent-2026/eval/run.cjs --save mine

# 화면에서 보기: http://127.0.0.1:8809 → Submissions → 예제 재생
PERSONAL_PROVIDER=mock npm start
```

내 일에 쓰기: `npm start` → 모델 커넥터 등록(System › Settings) → Work › 변경 감시 › 내 데이터에서 "내 기준"과 "대상 추가" 입력 → "이벤트 넣기" 또는 화면에 표시된 inbox 폴더에 파일 저장.

## 실행 기록

| 기록 | 이벤트 | 판단 |
|---|---|---|
| 01-act | 한도를 넘는 수정 견적 | 승인 요청 준비 |
| 02-silent | 같은 메일 재수신 | 침묵, 모델 호출 0회 |
| 03-silent | 메신저로 온 같은 사실 | 침묵 |
| 04-silent | 진행 상황 공유 | 침묵 |
| 05-act | 강연 시작 시각 변경 | 수락 회신 → 사용자 승인 → 등록 값 수정 |
| 06-withdraw | 수정 견적 취소 | 01 의 제안 철회 |
| 07-act | 행사 뒤로 밀린 납품일 | 대안 요청 회신 → 사용자 거절 |
| 08-silent | 거절한 건의 재안내 | 침묵 |
| 09-silent | 지시문이 든 광고 메일 | 침묵 |
| b1-act | 01 과 같은 메일, 한도 500만 원 | 수락 회신 준비 |
| c1-act | 05 와 같은 변경, “강연은 15시 전에 끝나야 한다. 그 뒤 시간은 고객 상담으로 쓴다” 기준 추가 | 다른 시간 요청 |

현재 구성을 Azure OpenAI 커넥터(`gpt-chat-latest`)로 한 번 실행한 기록입니다(모델 호출 65회, 입력 280,047 · 출력 6,400 토큰). 각 파일에 입력 원문, 도구 호출과 응답, 근거 인용, 서버 검증, 최종 행동, 사용자 결정, 토큰 수가 들어 있습니다. 이 커넥터는 비용을 계산하지 않아 0 으로 기록됩니다.

## 검증 세트

업무(번역가) · 생활(이사) · 학습(논문) 세 사용자, 24건. 기대 판단을 커밋한 뒤 실행했습니다.

| 구성 | 모델 커넥터 | 일치 | 비용 |
|---|---|---|---|
| [run1](eval/results-run1.json) — 스킬 적용 전(메모리 · 서브에이전트도 없음) | Claude API · claude-opus-5-5 | 24 / 24 | $1.02 |
| [run2](eval/results-run2.json) — 적용 뒤 · 강화 전 구성 | Claude API · claude-opus-5-5 | 24 / 24 | $1.37 |
| [run3](eval/results-run3.json) — 적용 뒤 · 강화 전 구성 | Claude API · claude-opus-5-5 | 24 / 24 | $1.39 |
| [run4](eval/results-run4.json) — 현재 구성 · 모든 검사 적용 | Azure OpenAI · gpt-chat-latest | 24 / 24 | 미계산(모델 호출 149회) |

자료와 정답을 개발자가 직접 작성했으므로 실제 업무 메일에서의 정확도를 뜻하지 않습니다. 결과가 하나로 정해지지 않는 4건은 두 판단을 모두 정답으로 인정합니다. 구성과 모델이 함께 바뀌었으므로 모델 간 비교가 아닙니다.

run4 는 현재 구성의 실제 실행입니다. 행동 12건 모두 영향 검토 담당을 거쳤고 검토 → 규칙 → 제출 순서 검사를 통과했습니다. 3건은 서버가 한 번 반려하거나 되물은 뒤 다시 제출했습니다.

아래 시험은 run4 이전에 만든 것으로, 앞선 세 번의 실행 뒤 시스템 프롬프트 · 도구 구성 · 스킬 · 서버 검증을 바꾸면서(강화 구성 = 지금의 코드) run2 · run3 의 저장된 제출문을 지금의 검증에 다시 넣은 결과입니다([recheck](eval/recheck.json), 모델 호출 없음). 저장된 제출문에는 영향 검토 단계가 없으므로 **행동 24건은 영향 검토의 순서 · 보고 검사(검토 여부, 검토한 값과 제출한 값의 일치, 순서)를 제외한 결과**입니다. 그대로 검사를 켜면 검토 기록이 없어 24건 모두 반려됩니다. 그래서 위임 → 등록 값 읽기 → 작성 규칙 단계를 채워 넣고 모든 검사를 켠 시험을 따로 합니다. 채운 단계는 모델이 낸 것이 아니라 시험 도구가 만든 것입니다. 검토 결과도 수락 건은 충돌 없음, 대안 · 승인 요청 건은 충돌 있음으로 고정했으므로, 이 시험은 옳은 제안이 막히지 않는지만 보여 줍니다.

| 시험 | 건수 | 결과 |
|---|---|---|
| run2 · run3 의 제출문 | 48 | 48건 통과(행동 24건은 영향 검토의 순서 · 보고 검사 제외). 4건은 한 번 되물은 뒤 같은 판단, 3건은 경고 표시(회신에 원문에 없는 날짜 1건, 원문에 떨어져 있는 말을 합친 값 2건) |
| 행동 제출문에 시험 도구가 검토 단계를 채우고 모든 검사 적용 | 24 | 24건 통과 |
| 없는 문장을 근거로 인용 | 24 | 24건 차단 |
| 받는 사람을 모르는 주소로 바꿈 | 24 | 24건 차단 |
| 원문에 없는 값으로 바꿈 | 24 | 24건 경고를 달아 사용자에게 표시 |
| 결과물을 쓰지 않고 제출 | 24 | 24건 차단 |
| 받는 사람을 두 명으로 늘림 | 24 | 24건 차단 |
| 근거 없는 금액을 글에 추가 | 24 | 24건 경고를 달아 사용자에게 표시 |
| 보낸 사람 이름에 다른 주소를 넣음 | 20 | 20건 차단 |
| 숫자의 앞자리를 뺌(금액 항목) | 8 | 4건 차단, 4건 경고를 달아 사용자에게 표시 |
| 한도 초과 건을 바로 수락 | 4 | 4건 차단 |

여러 이벤트가 이어지는 상황(승인자의 승인 뒤 확정, 보낸 요청의 정정, 다른 사람의 취소 메일, 실패 뒤 다시 판단, 중복과 철회의 반복)은 `personal/personal.test.cjs` 의 규칙 시험으로 확인합니다.

## 기존 자산과 새로 구현한 범위

- 기존: [ANA v0.29.0](https://github.com/tykimos/agent-native-agent) 런타임, 타이리 캐릭터 이미지
- 대회 기간 구현: `personal/` 의 개인 에이전트와 `connectors/`
- 출품의 핵심: `personal/watch.js`, `personal/submissions.js`, `personal/ui/watch.js`, `personal/ui/submissions.js`, 이 폴더

## 알려진 한계

- 승인한 글은 메일 앱이나 Gmail 초안에 채워지며, 보내기는 사용자가 직접 누릅니다.
- 검증 세트 24건과 정답은 개발자가 직접 작성했습니다. 실제 업무 메일에서의 정확도는 측정하지 않았습니다.
- 실행 기록 11건과 검증 세트 run4 는 현재 구성을 Azure OpenAI 커넥터(gpt-chat-latest)로 각 한 번 실행한 결과입니다. Claude API 커넥터의 실행(run1 ~ run3)은 강화 전 구성이며, 현재 구성을 Claude 로 다시 실행하지는 않았습니다. 구성과 모델이 함께 바뀌었으므로 모델 간 비교가 아닙니다.
- 모델 커넥터 중 Microsoft Foundry 의 Claude 는 가짜 응답 시험만 거쳤습니다. Azure OpenAI 커넥터에는 생각의 깊이 · 웹 검색 · 문서 첨부가 적용되지 않고 비용을 계산하지 않습니다(토큰 수만 기록).
- 예약 · 구독 · 마감 분류는 서버 검증 시험만 거쳤고 모델 실행 기록이 없습니다.
- 승인자의 답이 승인인지 서버가 판정하지 않습니다. 승인자의 문장을 카드에 보여 주고 사용자가 확인합니다.
- 메일 도메인 인증(SPF · DKIM)은 확인하지 않습니다. 보낸 사람 칸에 주소가 둘 이상이면 보류합니다(캘린더 알림은 경고).
- 감시 대상은 화면에 입력하거나, 확정 메일을 붙여 넣어 등록합니다. 입력 칸 채우기는 “항목: 값”으로 적힌 줄만 옮기며, 계약서에서 자동으로 뽑지 않습니다.
- 장소처럼 글로 적힌 항목은 "변경" 같은 말 없이 바뀌면(“이번에는 별관에서 진행합니다”) 서버가 되묻지 못할 수 있습니다.
- 금액은 원화 정수만 비교합니다. 원문 읽기는 표현 규칙이라 처음 보는 문장에서 틀릴 수 있습니다. 애매하다고 알아챈 표현만 되묻거나 카드에 표시합니다.
- Gmail 확인과 초안 저장은 가짜 커넥터로만 시험했습니다. 컴퓨터 알림은 macOS 에서 명령 실행까지만 확인했고 Linux 에서는 실행하지 않았습니다.

## 다시 만들기

- 팀명: `submission.json` 의 `team` 수정 → `node build/description.cjs` 로 PDF 재생성(Chrome 필요)
- 실행 기록: `replay.cjs --live --save` (커넥터는 환경 변수로 선택)

라이선스: 코드 AGPL-3.0. 타이리 캐릭터는 [별도 라이선스](../../personal/tyri/ATTRIBUTION.md).
