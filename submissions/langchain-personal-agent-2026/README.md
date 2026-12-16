# 타이리 변경 감시

**한국어** · [English](README.en.md)

합의가 바뀔 때만 말하는 개인 에이전트

> **대회 제출작.** 본 산출물은 LangChain KR(랭체인코리아)이 주최하고 AIFactory(인공지능팩토리)가 주관하는 “2026 LangChain Personal Agent Hackathon”에 제출하기 위해 작성했습니다.

| | |
|---|---|
| 대회 | [2026 LangChain Personal Agent Hackathon](https://aifactory.space/ko/competitions/9326) — LangChain Community 공식 행사 |
| 주최 · 주관 · 후원 | LangChain KR(랭체인코리아) · AIFactory(인공지능팩토리) · 한빛앤, Braincrew |
| 과제 | 랭체인 Deep Agents 로 한 사람의 업무 · 학습 · 생활을 돕는 개인 에이전트 구현 |
| 대회 주제 | “내가 매번 묻지 않아도 무엇을 해야 하는지 알아차리고, 실제로 도움이 되는 다음 단계까지 준비할 수 있는가?” |
| 본 출품의 답 | 도착한 이벤트를 합의 대장과 비교해 바뀐 값만 알아차리고, 변경표와 보낼 글을 준비한 뒤 승인을 기다림 |

- 설명서(10쪽): [한국어](description.pdf) · [English](description.en.pdf)
- 영상(자막): [한국어](demo.mp4) · [English](demo.en.mp4)
- 실행 기록 10건: [records/](records)
- 예제 데이터: [example/scenario.json](example/scenario.json) — 모두 지어낸 인물 · 업체 · 금액
- 코드: [personal/watch.js](../../personal/watch.js) · 화면 [personal/ui/watch.js](../../personal/ui/watch.js) · 테스트 [personal/personal.test.cjs](../../personal/personal.test.cjs)

## 동작

1. 이벤트 도착: inbox 폴더의 파일, 직접 입력, 예제 재생, Gmail(선택)
2. 원문이 이미 받은 것과 같으면 모델 호출 없이 침묵
3. Deep Agents 가 원문 · 합의 대장 · 지난 결정을 조회해 비교하고 결과물 작성
4. 서버가 근거 인용 · 현재 값 · 중복 · 결재 한도를 검증. 틀리면 반려, 세 번 반려되면 보류
5. 바뀐 값이 있을 때만 변경표와 보낼 글을 승인 카드로 표시
6. 승인하면 outbox 폴더에 저장하고, 변경 수락이면 합의 대장을 수정. 거절하면 같은 변경은 다시 알리지 않음

## 실행

Node.js 24.13.1 이상.

```sh
git clone https://github.com/Agent-Native-Agent/personal-agent-ana
cd personal-agent-ana
npm ci

# 키 없이 재현. 모델 응답만 기록된 것을 쓰고 도구 · 검증 · 승인은 실제 코드가 실행됨
node submissions/langchain-personal-agent-2026/replay.cjs

# 실제 Claude API 로 실행(10건에 약 $0.4)
ANTHROPIC_API_KEY=... node submissions/langchain-personal-agent-2026/replay.cjs --live

# 화면에서 보기: http://127.0.0.1:8809 → Submissions → 예제 재생
PERSONAL_PROVIDER=mock npm start
```

내 일에 쓰기: `npm start` → 모델 키 등록 → Work › 변경 감시 › 내 데이터에서 "내 기준"과 "합의 추가" 입력 → "이벤트 넣기" 또는 화면에 표시된 inbox 폴더에 파일 저장.

## 실행 기록

| 기록 | 이벤트 | 판단 |
|---|---|---|
| 01-act | 한도를 넘는 수정 견적 | 결재 요청 준비 |
| 02-silent | 같은 메일 재수신 | 침묵, 모델 호출 0회 |
| 03-silent | 메신저로 온 같은 사실 | 침묵 |
| 04-silent | 진행 상황 공유 | 침묵 |
| 05-act | 강연 시작 시각 변경 | 수락 회신 → 사용자 승인 → 대장 수정 |
| 06-withdraw | 수정 견적 취소 | 01 의 제안 철회 |
| 07-act | 행사 뒤로 밀린 납품일 | 대안 요청 회신 → 사용자 거절 |
| 08-silent | 거절한 건의 재안내 | 침묵 |
| 09-silent | 지시문이 든 광고 메일 | 침묵 |
| b1-act | 01 과 같은 메일, 한도 500만 원 | 수락 회신 준비 |

각 파일에 입력 원문, 도구 호출과 응답, 근거 인용, 서버 검증, 최종 행동, 사용자 결정, 토큰 수와 비용이 들어 있습니다.

## 기존 자산과 새로 구현한 범위

- 기존: [ANA v0.29.0](https://github.com/tykimos/agent-native-agent) 런타임, 타이리 캐릭터 이미지
- 대회 기간 구현: `personal/` 의 개인 에이전트와 `connectors/`
- 출품의 핵심: `personal/watch.js`, `personal/submissions.js`, `personal/ui/watch.js`, `personal/ui/submissions.js`, 이 폴더

## 알려진 한계

- 승인한 글은 파일로 저장하며 실제 메일 발송은 하지 않음
- 기대 판단은 직접 정한 10건. 실제 업무 메일에서의 정확도는 측정하지 않음
- 합의 대장은 직접 등록
- 금액은 원화 정수만 비교
- Gmail 확인은 가짜 커넥터로만 시험

## 다시 만들기

- 팀명: `submission.json` 의 `team` 수정 → `node build/description.cjs` 로 PDF 재생성(Chrome 필요)
- 실행 기록: `replay.cjs --live --save`

라이선스: 코드 AGPL-3.0. 타이리 캐릭터는 [별도 라이선스](../../personal/tyri/ATTRIBUTION.md).
