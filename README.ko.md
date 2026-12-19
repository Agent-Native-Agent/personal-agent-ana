# 타이리 퍼스널 에이전트 (personal-agent-ana)

[English](README.md) · **한국어**

내 컴퓨터에서 실행하는 개인 비서 에이전트입니다. 평소에는 대화로 일을 맡기고, 확정해 둔 금액이나 날짜가 바뀌면 에이전트가 먼저 알려 줍니다.

![메인 화면](submissions/langchain-personal-agent-2026/build/shots/app-main.jpg)

## 주요 기능

| 기능 | 내용 |
|---|---|
| 대화와 세션 | 기본 화면이 대화창입니다. 업무마다 세션을 따로 만들 수 있고, 세션별로 계획과 작업 파일이 유지됩니다. 기억, 도구, 권한은 모든 세션이 함께 씁니다. |
| 아침 브리핑 | 일정, 안 읽은 메일, 결정을 기다리는 변경을 모아 오늘 확인할 일을 카드로 보여 줍니다. |
| 커넥터 | 메모와 할 일, 파일, 웹 검색, 웹 페이지 읽기, Gmail, Google Calendar를 연결합니다. 메일 발송, 일정 변경, 파일 생성처럼 바깥을 바꾸는 일은 승인 카드에서 승인해야 실행됩니다. |
| 변경 감시 | 계약, 예약, 구독, 마감처럼 확정한 금액·날짜·장소를 등록하면, 새로 온 메일이나 파일을 등록 값과 비교해 실제로 바뀐 경우에만 알리고 회신 초안을 준비합니다. |
| 모델 커넥터 | 설정에서 Claude API, Azure OpenAI, Microsoft Foundry의 Claude 중 하나를 고릅니다. |
| 사용량 관리 | 사용량을 확인하고 월 예산 한도를 정할 수 있습니다. |

## 구성

브라우저 화면과 Node 서버 하나로 동작합니다. 대화 에이전트와 변경 감시 에이전트는 [LangChain Deep Agents](https://github.com/langchain-ai/deepagentsjs)로 만들었고(계획, 작업 파일, 하위 에이전트, 요약), 모델은 선택한 모델 커넥터를 거쳐 호출합니다.

![시스템 구성도](submissions/langchain-personal-agent-2026/build/svg/system.svg)

## 시작하기

Node 24 이상이 필요합니다.

```sh
git clone https://github.com/Agent-Native-Agent/personal-agent-ana ~/ana/personal-agent-ana
cd ~/ana/personal-agent-ana
npm ci
npm start        # http://127.0.0.1:8809 의 Work 탭
```

처음 열면 Claude API 키를 입력합니다. 이미 컴퓨터에 있는 자격(`ant auth login`, `ANTHROPIC_API_KEY`)도 쓸 수 있습니다. 키는 확인한 뒤 데이터 폴더(`ANA_DATA_DIR`, 기본 `.ana/`, 권한 600)에만 저장하고 화면에 다시 보여 주지 않습니다.

- 키 없이 화면만 살펴보려면 `PERSONAL_PROVIDER=mock npm start` 로 실행합니다. 바깥으로 아무것도 보내지 않습니다.
- 키 없이 변경 감시 예제를 재생하려면 `node submissions/langchain-personal-agent-2026/replay.cjs` 를 실행합니다.

## 모델 커넥터

| 커넥터 | 설정 | 확인 상태 |
|---|---|---|
| Claude API | API 키 | 실제 서비스로 실행해 확인 |
| Azure OpenAI | System › Settings 에 리소스와 키 등록, 설정에서 배포명 선택 | 실제 서비스로 실행해 확인 |
| Microsoft Foundry의 Claude | System › Settings 에 리소스와 키 등록 | 모의 응답 시험만 수행 |

모델 사용료는 사용자의 계정으로 청구됩니다.

## 커넥터

커넥터는 `connectors/` 아래 폴더 하나가 하나씩이며, 자기 도구를 선언합니다.

| 커넥터 | 상태 |
|---|---|
| 메모와 할 일, 파일, 웹 검색, 웹 페이지 읽기 | 사용 가능. 파일은 허용한 폴더 안에서만 읽습니다. |
| Gmail, Google Calendar | 사용 가능. 사용자의 Google OAuth 클라이언트로 연결합니다([설정 방법](docs/personal-agent/google-setup.md)). |
| Slack, Telegram, 카카오톡 알림, 기기 알림, 지도, MCP 서버, 다른 에이전트(A2A) | 준비 중 |

## 변경 감시

1. 확정한 값을 감시 대상으로 등록합니다. 확정 메일을 붙여 넣으면 항목이 채워집니다.
2. 메일이나 파일이 수신되면 에이전트가 원문과 등록 값을 비교합니다.
3. 값이 바뀌었으면 변경표, 원문 근거, 회신 초안을 카드로 보여 줍니다. 금액 한도를 넘으면 승인 요청문을 준비합니다.
4. 같은 내용이 다시 오거나 진행 상황만 알리는 메일은 알리지 않고 사유만 기록합니다.
5. 사용자가 승인하면 회신을 메일 창이나 Gmail 초안으로 넘기고 등록 값을 고칩니다. 발송은 사용자가 합니다.

이 기능은 2026 LangChain Personal Agent Hackathon(랭체인코리아 주최)에 팀 타이리매니저로 제출했습니다. 설명서, 시연 영상, 실행 기록은 [출품 자료](submissions/langchain-personal-agent-2026/README.md)에 있습니다.

## 앱 고치기

화면 오른쪽 아래 버튼으로 코딩 에이전트 채팅을 열 수 있습니다. 개인 에이전트에 없는 커넥터나 기능이 필요하면 여기서 요청해 앱 자체를 고칩니다. 이 채팅은 tmux 와 코딩 에이전트 CLI(예: Claude Code)가 있을 때만 동작하며, 개인 에이전트는 이것 없이도 쓸 수 있습니다.

## 저장소 구성

| 경로 | 내용 |
|---|---|
| `personal/` | 개인 에이전트: 대화 엔진, Deep Agents 구성, 변경 감시, 브리핑, 화면 |
| `connectors/` | 커넥터 |
| `submissions/` | 대회 출품 자료 |
| `skills/submission-kit/` | 출품용 시연 영상과 설명서를 만드는 스킬 |
| `docs/personal-agent/` | [PRD](docs/personal-agent/PRD.md), [설계](docs/personal-agent/DESIGN.md), [Google 설정](docs/personal-agent/google-setup.md) |
| 그 밖의 파일 | 기반 런타임(대시보드, 서버, 코딩 에이전트 채팅) |

## 기반과 라이선스

- 이 앱은 [ANA (Agent-Native Agent)](https://github.com/tykimos/agent-native-agent) v0.29.0 런타임 위에 만들었습니다. 런타임의 사용법은 해당 저장소의 문서를 참고하십시오.
- 코드는 ANA 와 같은 [AGPL-3.0](LICENSE) 입니다. 상용 이용은 [COMMERCIAL.ko.md](COMMERCIAL.ko.md)를 참고하십시오.
- `personal/tyri/` 의 캐릭터 타이리(Tyri Pixel Avatar by Taeyoung Kim (tykimos))는 별도의 개인·비상업 라이선스를 따릅니다([ATTRIBUTION](personal/tyri/ATTRIBUTION.md)). 조건이 맞지 않으면 해당 폴더를 삭제하면 됩니다.
