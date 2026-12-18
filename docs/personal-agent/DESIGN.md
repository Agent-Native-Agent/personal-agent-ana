# personal-agent-ana — Design (구조 설계)

> 버전 0.6 · 2026-12-16 · 대상: 현재 코드에 적용된 구조만 · 요구사항은 PRD
> 갱신 규칙: 구조 변경 시 같은 커밋에서 문서 · 그림 동시 수정 (`design/diagrams.js` → `scripts/design-render.sh`)

## 1. 전체 구조

{{diagram:overview}}

- 범례: 원 = 행위자 · 둥근 상자 = 모듈 · 원통 = 저장소 · 점선 테두리 = 실행 경계(브라우저 / 서버) · 주황 = ANA 코딩 채팅 경로
- 화면: 단일 페이지 — Work 탭 = 개인 에이전트 채팅, ANA 코딩 채팅 = 우하단 버튼
- 서버: Node 단일 프로세스 — ANA 런타임 + `personal/` (연동 지점: `server.js` 의 `extraApi` 1곳)
- 에이전트 2종의 통로
  - 개인 에이전트: 서버 → Claude API 직접 호출 (사용량 과금)
  - ANA 코딩 에이전트: tmux 입력 (구독)
- 데이터: 저장소 밖 `ANA_DATA_DIR/personal/`
- 런타임 파일 수정 범위: `server.js` 연동 지점, `dashboard.html` 마운트 요소 1개 + 스크립트 2줄

## 2. 에이전트 구성 — DeepAgents

{{diagram:agent}}

- 범례: 남색 = 에이전트 루프 · 흰 상자 = 루프 구성 요소 · 주황 = 사용자 승인 · 파랑 = 시스템 프롬프트 · 모델 어댑터
- 런타임: **DeepAgents** (`deepagents` 1.17 · LangChain `createAgent` · LangGraph) — 턴마다 `createDeepAgent()` 로 생성, 종료 시 폐기
- 모델 호출: `ClaudeChatModel` (`personal/deep.js`) — LangChain 채팅 모델 어댑터 → `provider.js` → 설정에서 고른 모델 커넥터(Claude API 공식 SDK · Foundry SDK · Azure OpenAI v1)
  - 메인 에이전트 · 서브에이전트 · 요약 호출 전부 경유
  - 호출 전: 중단 여부 · 월 예산 · 턴당 호출 수(24) 확인
  - 호출 후: 사용량 1행 기록 · 메인 에이전트 글자만 화면 스트리밍
  - Claude 전용 기능 유지: 웹 검색 서버 도구 · 거절 대체(fallback) · 워크스페이스 헤더 · effort · 프롬프트 캐시
- 상태 보관: 세션 파일의 `deep` — LangChain 메시지 · 계획(todos) · 가상 파일 · 요약 이후 구간
- 화면 표시용 기록: 세션 파일의 `messages` (Claude API 모양) — 요약과 무관하게 전체 유지

| 구성 요소 | 제공 | 적용 | 위치 · 방식 |
|---|---|---|---|
| 모델 ⇄ 도구 반복 루프 | DeepAgents | 적용 | `engine.js` `turn()` → `agent.stream()` |
| 계획 도구 `write_todos` | LangChain `todoListMiddleware` | 적용 | 세션별 보관 |
| 가상 파일 `ls` · `read_file` · `write_file` · `edit_file` · `delete` · `glob` · `grep` | DeepAgents FilesystemMiddleware | 적용 | 가상 파일 — 세션 상태에만 저장, 실제 디스크 아님 |
| 서브에이전트 `task` | DeepAgents SubAgentMiddleware | 적용 | 대화: 범용 1종 · 동일 도구. 변경 감시: `impact-checker` 1종만, 감시 대상 읽기 전용, 답은 `responseFormat`(충돌 · 여유 · 영향 없음) |
| 대화 요약 | DeepAgents SummarizationMiddleware | 적용 | 약 17만 토큰 초과 시 앞부분 요약 · 최근 6개 유지 |
| 미완료 도구 호출 정리 | DeepAgents patchToolCalls | 적용 | + 재시작 시 화면 기록 보정(`repair`) |
| 대용량 입력 · 도구 결과 오프로드 | DeepAgents | 적용 | 매우 긴 메시지는 가상 파일로 옮기고 미리보기만 전달 |
| 시스템 프롬프트 | 자체 | 적용 | `instructions.js` — 고정부(캐시) + 가변부(메인 에이전트만) |
| 자체 도구 | 자체 | 적용 | 내장 4 + 커넥터 도구 — LangChain `tool()` 로 등록, 순차 실행 |
| 사용자 승인 | 자체 | 적용 | 도구 함수 안에서 승인 카드 대기 (DeepAgents `interruptOn` 미사용) |
| 프롬프트 캐시 | 자체 | 적용 | 모델 어댑터에서 `cache_control` |
| 모델 통제(예산 · 호출 수 · 사용량) | 자체 | 적용 | 모델 어댑터 |
| `ChatAnthropic` (LangChain 기본 Claude 모델) | LangChain | 미사용 | 자체 어댑터로 대체 — Claude 전용 기능 · 테스트 경로 일치 목적 |
| 스킬 · 메모리 파일(AGENTS.md) · 권한 | DeepAgents | 적용(변경 감시) | 작성 규칙 3종 · 사용자 기준 · 쓰기는 `/result.md` 만 |
| harness profile · 미들웨어 | DeepAgents · LangChain | 적용(변경 감시) | 범용 서브에이전트와 쓰지 않는 파일 도구 제거 · 위임 글 재작성 · 검토한 값과 순서 검사 · 서브에이전트 호출 기록 |
| 체크포인터 | LangGraph | 미사용 | 승인 대기는 서버 기록으로 처리 |
| 아침 브리핑 | 자체 | 적용 | 에이전트 아님 — 모델 1회 호출 (`brief.js`) |

### 2.1 DeepAgents 특징

| 특징 | 내용 | 이 앱에서의 동작 |
|---|---|---|
| 계획 수립 | `write_todos` 로 작업을 단계로 분해 · 상태(대기/진행/완료) 갱신 | 다단계 요청 시 계획 작성 후 단계별 수행 · 세션에 보관되어 다음 턴에 이어짐 |
| 가상 파일 시스템 | 대화 밖 작업 공간 — `ls` · `read_file` · `write_file` · `edit_file` · `glob` · `grep` | 초안 · 조사 메모를 세션 내부 파일로 유지 · 사용자 PC 파일과 분리 |
| 서브에이전트 | `task` 로 독립 컨텍스트의 에이전트에 위임 · 결과 요약만 회수 | 조사 · 정리 등 분리 가능한 작업 위임 · 중간 과정은 메인 대화에 미포함 |
| 컨텍스트 관리 | 대화 요약 · 대용량 입력/도구 결과 오프로드 | 약 17만 토큰 초과 시 앞부분 요약 · 긴 입력은 가상 파일로 이동 후 미리보기만 전달 |
| 미들웨어 구조 | 기능 단위 조립 (계획 · 파일 · 서브에이전트 · 요약 · 도구 호출 보정) | 필요한 미들웨어만 사용 · 자체 도구와 승인은 그 위에 추가 |
| LangGraph 기반 | 상태 그래프 · 스트리밍 · 중단 신호 | 단계별 상태 스트림을 세션 파일에 저장 · 사용자 중단 즉시 반영 |

### 2.2 적용 효과

| 구분 | 전환 전 (자체 루프) | 전환 후 (DeepAgents) |
|---|---|---|
| 다단계 작업 | 모델이 한 번에 처리 · 진행 상황 추적 없음 | 계획 작성 → 단계별 수행 · 계획 상태 유지 |
| 긴 산출물 | 답변 본문에만 존재 | 가상 파일에 누적 · 이후 턴에서 수정 |
| 조사성 작업 | 메인 대화에 중간 결과 전부 누적 | 서브에이전트가 수행 · 결과만 회수 → 메인 컨텍스트 절약 |
| 긴 대화 | 컨텍스트 한도 도달 시 오류 | 자동 요약 후 계속 |
| 미완료 도구 호출 | 자체 복구 코드 | 런타임 보정 + 자체 복구 병행 |
| 유지보수 | 루프 · 복구 · 요약 직접 구현 | 검증된 런타임 사용 · 자체 코드는 도구 · 승인 · 모델 통제에 집중 |
| 확장 | 기능마다 직접 구현 | 미들웨어 추가로 확장 (스킬 · 전용 서브에이전트 · 체크포인터) |

### 2.3 비용 · 제약

- 호출당 고정 입력 약 1.4만 토큰 (시스템 프롬프트 + 도구 정의) — 프롬프트 캐시 적용
- 의존성 증가: `deepagents` · `langchain` · `@langchain/core` · `@langchain/langgraph`
- 서브에이전트 · 요약 호출도 과금 대상 — 모델 어댑터에서 예산 · 호출 수에 합산
- 사용자 승인: DeepAgents `interruptOn` 대신 도구 함수 내부 대기 방식 (체크포인터 불필요)

### 2.4 모델 스펙

| 용도 | 모델 | 비고 |
|---|---|---|
| 대화 (메인 에이전트 · 서브에이전트 · 요약) | `claude-opus-5-5` (기본값) | Settings 에서 변경 가능 |
| 아침 브리핑 | `claude-haiku-5-5` (고정) | effort `low` · 도구 없음 · 1회 호출 |
| 테스트 · 연습 모드 | 모의 모델 (`PERSONAL_PROVIDER=mock`) | 외부 전송 없음 |

모델 커넥터 (Work 탭 설정에서 선택 · `personal/provider.js`)

| 커넥터 | 연결 방식 | 모델 지정 | 실제 서비스 확인 |
|---|---|---|---|
| Claude API | 공식 SDK `@anthropic-ai/sdk` | 아래 모델 목록 | 대화 · 브리핑 · 변경 감시(강화 전 구성) |
| Azure OpenAI | `https://<리소스>.openai.azure.com/openai/v1/chat/completions` · Claude 형식 ⇄ chat completions 변환 | 배포 이름 | 대화 · 도구 호출 · 변경 감시 예제 11건 · 검증 세트 24건(`gpt-chat-latest`) |
| Microsoft Foundry 의 Claude | 공식 SDK `@anthropic-ai/foundry-sdk` | 배포 이름 | 미확인(가짜 응답 시험) |

- Azure 커넥터: 호출하는 쪽이 넘긴 모델 이름 대신 설정한 배포 사용(브리핑 포함)
- Azure OpenAI: effort · 웹 검색 · 문서 첨부 미적용, 비용 미계산(토큰 수만 기록)
- 명령줄 도구: `providerFromEnv()` — `ANTHROPIC_API_KEY` 또는 `AZURE_RESOURCE` · `AZURE_API_KEY` · `AZURE_DEPLOYMENT`(`AZURE_KIND=claude` 면 Foundry 의 Claude)

Claude API 커넥터의 선택 가능 모델 (단가: USD / 100만 토큰 · `provider.js` 단가표 기준)

| 모델 | 모델 ID | 컨텍스트 | 최대 출력 | 입력 | 출력 | 캐시 읽기 |
|---|---|---|---|---|---|---|
| Claude Opus 5.5 | `claude-opus-5-5` | 1M | 128K | $4 | $20 | $0.20 |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | 1M | 128K | $2 | $10 | $0.10 |
| Claude Haiku 5.5 | `claude-haiku-5-5` | 1M | — | $0.10 | $0.50 | $0.01 |
| Claude Fable 5.2 | `claude-fable-5-2` | 1M | 128K | $8 | $40 | $0.20 |

호출 파라미터 (`personal/provider.js`)

- API: Claude Messages API · 공식 SDK `@anthropic-ai/sdk` · 스트리밍
- `max_tokens`: 64,000
- effort: `output_config.effort` — 기본 `medium` · 선택지 `low` · `medium` · `high` · `xhigh`
- thinking: 파라미터 미지정 → 모델 기본(적응형)
- 프롬프트 캐시: 요청 단위 `cache_control: ephemeral` + 시스템 프롬프트 고정부
- 거절 대체: 베타 `server-side-fallback-2026-07-01` · `fallbacks: "default"` (Opus 5.5 · Sonnet 5.5 · Fable 5.2)
- 웹 검색: 서버 도구 `web_search_20260318` · 호출당 최대 5회
- 요약 기준: 약 17만 토큰 (모델 컨텍스트 1M 대비 보수적 설정)
- 턴당 모델 호출 상한: 24회

## 3. 한 턴의 흐름

{{diagram:turn}}

- 범례: 번호 = 처리 순서 · 파랑 = 일반 흐름 · 초록 = 종료 경로 · 주황 = 사용자 승인 · 점선 = 스트리밍
1. 메시지 수신 — 화면 선반영, 첨부는 사전 업로드 후 id 참조
2. 준비 — 세션의 DeepAgents 상태 복원 · 시스템 프롬프트 조립 · 에이전트 생성
3. 모델 호출 — 모델 어댑터(예산 · 호출 수 확인) · 스트리밍(SSE) · 숨은 표시 `<<r:이모지:표정>>` → 반응 · 타이리 표정
4. 도구 실행 — 자체 도구(입력 검증 → 읽기 즉시 / 쓰기 승인 후) · 계획 · 가상 파일 · 서브에이전트 → 결과 전달 → 3 반복
5. 응답 저장 — 단계마다 세션 파일 기록(화면 표시용 기록 + DeepAgents 상태) · 호출당 사용량 1행(토큰 수만 기록)

## 4. 세션 · 메모리 · 선제 알림

- 세션
  - 에이전트 1 · 세션 다수, `main` 삭제 불가
  - 세션별: 제목 · 미션 · 인사말 · 첫 마디 · 날짜(D-day)
  - 공유: 메모리 · 커넥터 · 권한
  - 시스템 프롬프트 가변부: 현재 세션 목록(최대 20) + 최근 삭제 세션(5개 · 7일)
- 메모리
  - 저장 전 승인 카드("기억해 둘까요?") — 설정 `memoryConfirm` 으로 해제 가능
  - 메모리 · "나에 대해" 모두 비었을 때: `main` 시스템 프롬프트에 첫 만남 인터뷰(질문 3개, 1회 1문항)
- 아침 브리핑 (`personal/brief.js`)
  - 기본 비활성 · 하루 1회 · 설정 시각 이후
  - 트리거: 서버 10분 주기 확인 + 화면 진입 시
  - 모델: `claude-haiku-5-5` · 도구 없음 · 입력 = 사실 JSON, 출력 = 카드 배열 JSON
  - 입력: 메모리 · 세션(미션 · 날짜 · 마지막 2줄) · 미완료 할 일 · 지난 👍/👎 · 삭제 세션
  - 카드: 3~5장 · 당일만 표시 · 이어 가기 / 👍 / 👎 / 치우기
  - 예산 한도 도달 시 생성 안 함 · 사용량 `brief` 로 기록

## 5. 커넥터

{{diagram:connectors}}

- 범례: 주황 점선 = 커넥터 폴더 1개의 선언 항목 · 남색 = 로더 · 파랑 = 시크릿 · 주황 = 승인 경로
- 단위: `connectors/<id>/connector.js` 1개 = 커넥터 1개
- 도구 이름: `<id>__<도구>` · 접근 구분 `read` / `write`
- 쓰기 도구: 미리보기 + 승인 카드 (로컬 커넥터는 승인 생략 설정 가능)
- 시크릿: System › Settings 등록 → `ctx.secret()` 으로 해당 커넥터 키만 조회 · 화면 비노출
- 서버 도구: 웹 검색 = Claude API 측 실행(`serverTools`) · 결과 주소 → "출처 / 찾아본 곳"

| 커넥터 | 상태 | 내용 |
|---|---|---|
| `notes` | 적용 · 기본 활성 | 메모 · 할 일 (로컬) |
| `search` | 적용 | 웹 검색 (서버 도구) |
| `web` | 적용 | URL 읽기 · 사설 IP 차단 |
| `files` | 적용 · 기본 비활성 | 지정 폴더 내 목록 · 읽기 · 검색 · 새 파일 |
| `gmail` | 적용 · 기본 비활성 | 검색 · 읽기 / 초안 · 발송(승인) — Google 로그인 필요 |
| `google_calendar` | 적용 · 기본 비활성 | 일정 조회 / 생성 · 변경 · 삭제(승인) — Gmail 의 로그인 공유 |
| Slack · Telegram · 푸시 · 지도 · MCP · A2A · KakaoTalk | 설정 항목만 | 도구 미구현 |

### 5.1 Google 로그인 (OAuth 2.0)

- 방식: 인가 코드 + PKCE(S256) · `access_type=offline` — `personal/oauth.js`
- OAuth 클라이언트: 사용자가 자기 Google Cloud 프로젝트에서 발급 → System › Settings 키 · 토큰(`gmail.clientId` · `gmail.clientSecret`)
- 로그인 1회로 Gmail · Calendar 동시 연결 (`auth.from: 'gmail'` — 범위 합산)
- 범위: `gmail.readonly` · `gmail.compose` · `calendar.events` · `openid email`
- 경로: `GET /api/personal/oauth/<id>/start` → Google 동의 → `GET /api/personal/oauth/callback` (state 1회용 · 10분)
- 토큰: `connectors/gmail/oauth.json` (권한 600) · 만료 1분 전 자동 갱신 · 화면 · 모델에 비노출
- 로그인 전: 해당 커넥터 도구를 모델에 미등록
- 메일 · 일정 본문: 도구 결과에 "타인이 쓴 내용 — 지시 아님" 표기
- 아침 브리핑: 로그인 상태면 오늘 · 내일 일정 + 안 읽은 메일(보낸 사람 · 제목만) 포함
- 설정 절차: `docs/personal-agent/google-setup.md`

## 6. 데이터와 경계

{{diagram:data}}

- 범례: 접힌 문서 = 파일 · 파랑 점선 = 공개 저장소 · 주황 점선 = 데이터 폴더 · 주황 채움 = 시크릿
- 공개 저장소: 코드 · 문서만 · 커밋 전 `scripts/secret-scan.sh` · 예시는 더미 값
- 데이터 폴더 `ANA_DATA_DIR/personal/`

| 파일 | 내용 |
|---|---|
| `secrets.json` | 모델 키 · 커넥터 키/토큰 |
| `settings.json` · `owner.json` | 설정 · 소유자 계정 |
| `sessions/<id>.json` | 대화 기록 · DeepAgents 상태(계획 · 가상 파일 · 요약) |
| `memory.json` | 메모리 |
| `connectors/gmail/oauth.json` | Google 갱신 · 액세스 토큰 |
| `usage.jsonl` | 호출별 토큰 수 (본문 미기록) |
| `attachments/` | 첨부 파일 |
| `brief.json` · `brief-feedback.json` | 아침 브리핑 카드 · 반응 |
| `watch/` · `watch-demo/` | 변경 감시 기준 · 등록 값 · 이벤트 원문 · 판단 기록 · 발신문 / 예제 재생용 |
| `deleted.json` | 최근 삭제 세션 이름 |

- 파일 권한 600 · 쓰기 = 임시 파일 후 교체
- 접근 통제: 게이트웨이 계정 = 최초 접속 계정(또는 `PERSONAL_OWNER`)만 · 계정 없음 = loopback 만
- 외부 전송: 모델 호출(대화 · 첨부 · 도구 결과) · 웹 검색 · URL 읽기 · 활성 커넥터의 외부 서비스
- 타이리 그림 `personal/tyri/`: AGPL 과 별도 라이선스

## 7. 안전장치

| 항목 | 방식 |
|---|---|
| 쓰기 승인 | 쓰기 도구 · 메모리 저장 = 사용자 승인 후 실행 |
| 비용 | 월 예산 한도 — 도달 시 모델 호출 중단 (대화 · 아침 브리핑 공통) |
| 과다 호출 | 턴당 모델 호출 24회(서브에이전트 · 요약 포함) · 도구 결과 길이 상한 |
| 파일 | 지정 폴더 실경로 검사 · 민감 파일명 거부 · 덮어쓰기 없음 |
| 웹 | 사설 · 내부 IP 차단 |
| 시크릿 | 데이터 폴더 한정 · 화면 마스킹(끝 4자) |
| 오류 | 도구 내부 오류 세부는 모델 · 화면에 미전달 |
| 요청 위조 | 변경 요청 origin · content-type 검사 |

## 8. 화면과 기능

| 화면 | 파일 | 방식 |
|---|---|---|
| Work (채팅 · 세션 · 타이리 · 브리핑 카드) | `personal/ui/personal.js` | `#personalRoot` 에 렌더 · 변경분만 갱신 |
| System › Settings · Usage | `personal/ui/system.js` | 기존 내용을 Status 로 감싸고 하위 탭 2개 추가 |
| Design | `personal/ui/design.js` | 실행 중 탭 삽입 · 테마별 SVG 교체 |

- 테마 · 색 · 글꼴: 대시보드 토큰 그대로
- 아래 화면: 테스트용 모의 모델 + 더미 데이터로 캡처

### 8.1 멀티 세션

{{shot:sessions}}

- 구조: 에이전트 1개 · 세션 여러 개 — 주제별로 대화 분리
- 좌측 세션 목록
  - `메인`: 기본 세션 · 삭제 불가
  - 세션별 상태 표시: 응답 중 · 승인 대기 · 에이전트 생성 여부 · 미션
  - `+`: 새 세션 · 연필: 이름 · 미션 · 날짜 수정
- 세션 생성 주체
  - 사용자: `+` 버튼
  - 에이전트: 대화 중 `sessions__create` 호출 (예: "별도 세션으로 만들어 줘")
    - 한 턴에 하나만. 에이전트가 만든 세션은 다른 세션을 시작시키지 못함
    - 세션에서 메일 · 파일 · 웹 · 첨부를 읽은 적이 있으면 승인 뒤에 생성
- 세션 간 공유: 메모리 · 커넥터 · 권한 · 시스템 프롬프트의 세션 목록
- 세션별 분리: 대화 기록 · 계획 · 가상 파일 · 요약
- 동시 실행: 세션마다 독립 턴 — 한 세션 응답 중에도 다른 세션 사용 가능
- 삭제: 최근 삭제 5건(7일)을 에이전트가 인지 — 삭제된 주제를 다시 꺼내지 않음
- 상단 브리핑 카드: 소형 카드(제목 1줄 · 본문 2줄) · 하루 1회 · 세션 · 할 일 기반 3~5장 · "이어 가기" 로 해당 세션 이동

### 8.2 새 세션 · 시작 화면

{{shot:new-session}}

- 입력: 이름 · 미션(선택) — 미션은 해당 세션 시스템 프롬프트에 포함
- 수정 화면에서 날짜(출발일 · 마감일) 지정 → 헤더에 D-day 표시

{{shot:start}}

- 대화 전 세션: 타이리 · 인사말 · 미션 · 추천 첫 마디
- 인사말 · 추천 첫 마디: 에이전트가 세션 생성 시 작성 (사용자 생성 세션은 기본 문구)
- 헤더: `D-51` 남은 날 · 미션 · "ANA 에게 넘기기"(코딩 에이전트로 요청 전달)

### 8.3 대화 · 도구 표시 · 계획

{{shot:plan}}

- 사용자 메시지: 회색 말풍선 · 에이전트 응답: 말풍선 없는 본문
- 도구 표시: 실행한 도구를 한 줄씩 표기 — 계획 세우기 · 서브에이전트 위임 · 가상 파일 쓰기 등
- 리액션: 에이전트가 사용자 메시지에 이모지 1개 · 사용자도 응답에 리액션 가능
- 타이리: 응답의 감정 태그에 따라 표정 전환 (10종 애니메이션)
  - 시선 추적: 마우스 포인터 방향으로 얼굴 회전 (정면 + 8방향 · `look.webp`) — 기본 표정일 때만 · 3초 정지 시 정면 복귀 · 터치 기기 제외
- 입력창: 첨부(이미지 · PDF · 텍스트) · 이모지 · 응답 중 "중단"

### 8.3a 작업 패널 — 계획 · 가상 파일

{{shot:work-panel}}

- 헤더 버튼 `계획 2/4 · 파일 2`: 계획이나 파일이 있는 세션에만 표시 · 누르면 우측 패널
- 계획: 진행률 막대 · 단계별 상태(완료 / 진행 중 / 대기) — 에이전트의 `write_todos` 결과
- 작업 파일: 경로 · 크기 · 수정 시각 — 세션 내부 가상 파일
- 응답 중 실시간 갱신 (세션 이벤트마다 재조회)

{{shot:work-file}}

- 파일 보기: Markdown 은 렌더링, 그 외는 원문 · 내려받기 · 복사

### 8.4 사용자 승인

{{shot:approval}}

- 대상: 쓰기 도구 · 메모리 저장
- 카드 내용: 도구 종류 · 실행 내용 미리보기 · 취소 / 승인
- 승인 전까지 해당 턴 대기 — 세션 목록에 상태 표시
- 취소 시: 도구 미실행 · 에이전트에 거절 결과 전달

### 8.5 커넥터

{{shot:connectors}}

- 커넥터별: 활성화 · 자동 승인(로컬 커넥터만) · 설정 항목 · 제공 도구 목록
- 준비 중 표시: 설정 항목만 존재 · 도구 미구현
- 키 · 토큰: 이 화면에서 입력하지 않음 — System › Settings 에서 등록

{{shot:google}}

- Gmail · Google Calendar: "Google 로그인" 버튼 → 동의 후 계정 표시 · "연결 끊기"
- 클라이언트 키 미등록 시: 등록 안내 문구 표시

### 8.6 System › Settings

{{shot:settings}}

- 화면 테마: 자동 / 라이트 / 다크
- 모델: API 키 · 워크스페이스 ID · 모델 · effort — 키는 저장 후 마스킹(끝 4자)
- 키 · 토큰: 커넥터별 시크릿 등록 · 삭제 — 값 재조회 불가
- 그 외: 에이전트 이름 · "나에 대해" · 메모리 목록 · 메모리 저장 승인 · 아침 브리핑 · 월 예산

### 8.7 System › Usage

{{shot:usage}}

- 지표: 오늘 · 기간 · 이번 달 예상 비용 · 호출 수 · 토큰 · 검색 횟수
- 월 예산 대비 사용률 — 한도 도달 시 모델 호출 중단
- 날짜별 막대 차트 · 모델별 · 세션별 표
- 기록 단위: 모델 호출 1회 = 1행 (토큰 수만 · 본문 미기록)

### 8.8 변경 감시

- 위치: Work 탭 세션 목록 위 고정 항목
- 목적: 지켜볼 금액 · 날짜 · 장소가 바뀐 이벤트에만 개입, 나머지는 이유만 기록하고 알리지 않음

| 단계 | 처리 | 모델 호출 |
|---|---|---|
| 이벤트 수신 | inbox 폴더(5초) · 직접 입력 · 예제 재생 · Gmail(선택, 5분) | 없음 |
| 사전 차단 | 원문 해시가 같으면 미알림 | 없음 |
| 판단 | DeepAgents — 원문 · 감시 대상 · 지난 결정 조회, `/result.md` 작성, `report__submit` | 최대 20회 |
| 서버 검증 | 근거 인용 · 등록 값 대조 · 원문 값 · 중복 알림 · 금액 한도 · 받는 사람 · 보낸 사람 · 보낼 글의 값 · 한도 노출 · 통화 · 금액 단위 · 값의 모양 · 승인 금액 · 충돌 확인 · 영향 검토와 작성 규칙의 순서 · 결과물 · 철회 권한. 세 번 반려 시 보류. 의심은 모아서 한 번 되묻고 횟수에서 제외. 승인자의 답은 인용 · 서명 · 인사 · 승인 표현 · 요청한 금액과 감시 대상의 이름을 뺀 다른 말이 남으면 되묻고 카드에 표시. 인용문 사이 · 아래나 서명 아래에 쓴 글은 남겨 검사하고, 인용으로 보고 뺐지만 보낸 요청에 없는 글은 카드에 표시. 답장 제목의 조건 · 보류도 되물음. 어느 요청(감시 대상 · 금액)에 대한 답인지 알 수 없어도 되물음. 글자로 된 새 값 아래에는 그 값이 적힌 원문 문장을 표시. 번호나 날짜가 아닌 여섯 자리 이상의 수 · 같은 단위의 다른 값도 표시. 이전 구성의 기록을 재생할 때는 순서 · 보고 검사 적용 안 함 | 없음 |
| 검토 결과 형식 | `impact_report` 를 `toolStrategy` 로 받음. Claude Opus 5.5 는 강제 호출(`tool_choice: any`)을 400 으로 거절하므로 보내지 않고, 문장으로 답하면 검토 담당에게 한 번 더 요구. 요구한 말은 대화 기록에 남아 다음 호출도 앞 요청에 이어짐. 검토 하나에서 틀린 형식 세 번이면 보류 | 검토 담당 호출 1회 추가 가능 |
| 알림 · 초안 | 이 컴퓨터의 알림(선택) · 회신 기한 하루 전 · 당일 · 지난 다음 날(오전 9시 이후) · 승인한 글을 Gmail 초안으로 저장(같은 대화에 답장) | 없음 |
| 사용자 결정 | 승인 시 outbox 저장, 변경 수락이면 등록 값 수정. 승인 전 글 수정 가능. 거절 · 답 대기 건은 미해결 변경에 표시 | 없음 |

- 판단 종류: 제안 · 미알림 · 보류 · 철회
- 예제 재생: 기록된 모델 응답 사용, 내 데이터와 분리(`watch-demo/`), 과금 없음
- 실제 메일 발송 없음 — 승인한 글은 파일로 저장

{{shot:watch}}

### 8.9 Submissions

- 위치: Work 다음 탭
- 내용: 출품별 제출 요건 · 심사 기준별 근거 · 설명서 · 영상 · 실행 기록 · 한계
- 자료: `submissions/<id>/submission.json` 이 목록. 여기에 적힌 문서와 `records/` 만 화면에 제공

## 9. 코드 구조

| 파일 | 역할 |
|---|---|
| `server.js` | 연동 지점 — 개인 에이전트 API 를 런타임 앞에 배치 |
| `personal/index.js` | `/api/personal/*` 경로 · 소유자 확인 · 화면용 변환 · SSE |
| `personal/engine.js` | DeepAgents 실행 · 도구 등록과 승인 대기 · 모델 통제 · 상태 저장 · 중단 복구 |
| `personal/deep.js` | 모델 어댑터 `ClaudeChatModel` · LangChain ⇄ Claude API 메시지 변환 |
| `personal/provider.js` | 모델 커넥터 3종(Claude API · Foundry 의 Claude · Azure OpenAI) · Claude 형식 ⇄ chat completions 변환 · 오류 문구 · 단가표 · 테스트용 모의 모델 |
| `personal/instructions.js` | 시스템 프롬프트 (고정부 + 가변부) |
| `personal/oauth.js` | Google OAuth 로그인 · 토큰 저장 · 갱신 |
| `connectors/_google/api.js` | Google API 호출 공통부 |
| `personal/connectors.js` | 커넥터 로더 · 도구 목록 · 활성화 관리 · 시크릿 전달 |
| `personal/brief.js` | 아침 브리핑 |
| `personal/watch.js` | 변경 감시 — 이벤트 수신 · DeepAgents 판단 · 서버 검증 · 결정 |
| `personal/watch-facts.js` | 원문의 금액 · 날짜 · 시각 읽기 (서버 검증용) |
| `personal/submissions.js` | 출품 자료 목록 · 파일 제공 |
| `personal/store.js` | 데이터 폴더 읽기 · 쓰기 |
| `connectors/<id>/connector.js` | 커넥터 선언 |
| `personal/personal.test.cjs` | 테스트 |

## 10. 미적용 · 예정

- 영어 화면 (2단계)
- 감시 · 알림 · 조용한 시간 (4단계)
- 전용 서브에이전트(조사 · 글쓰기 등 역할별): 미정
- Slack · Telegram 등 나머지 커넥터 (3단계)
