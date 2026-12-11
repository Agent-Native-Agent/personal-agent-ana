# personal-agent-ana — Design (구조 설계)

> 버전 0.3 · 2026-12-12 · 대상: 현재 코드에 적용된 구조만 · 요구사항은 PRD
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
- 모델 호출: `ClaudeChatModel` (`personal/deep.js`) — LangChain 채팅 모델 어댑터 → `provider.js` → Claude API 공식 SDK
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
| 서브에이전트 `task` | DeepAgents SubAgentMiddleware | 적용 | 범용 1종 · 동일 도구 · `task` 재호출 불가 |
| 대화 요약 | DeepAgents SummarizationMiddleware | 적용 | 약 17만 토큰 초과 시 앞부분 요약 · 최근 6개 유지 |
| 미완료 도구 호출 정리 | DeepAgents patchToolCalls | 적용 | + 재시작 시 화면 기록 보정(`repair`) |
| 대용량 입력 · 도구 결과 오프로드 | DeepAgents | 적용 | 매우 긴 메시지는 가상 파일로 옮기고 미리보기만 전달 |
| 시스템 프롬프트 | 자체 | 적용 | `instructions.js` — 고정부(캐시) + 가변부(메인 에이전트만) |
| 자체 도구 | 자체 | 적용 | 내장 4 + 커넥터 도구 — LangChain `tool()` 로 등록, 순차 실행 |
| 사용자 승인 | 자체 | 적용 | 도구 함수 안에서 승인 카드 대기 (DeepAgents `interruptOn` 미사용) |
| 프롬프트 캐시 | 자체 | 적용 | 모델 어댑터에서 `cache_control` |
| 모델 통제(예산 · 호출 수 · 사용량) | 자체 | 적용 | 모델 어댑터 |
| `ChatAnthropic` (LangChain 기본 Claude 모델) | LangChain | 미사용 | 자체 어댑터로 대체 — Claude 전용 기능 · 테스트 경로 일치 목적 |
| 체크포인터 · 스킬 · 메모리 파일(AGENTS.md) | DeepAgents | 미사용 | — |
| 아침 브리핑 | 자체 | 적용 | 에이전트 아님 — 모델 1회 호출 (`brief.js`) |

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
  - 저장 전 승인 카드("메모리해 둘까요?") — 설정 `memoryConfirm` 으로 해제 가능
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
| Gmail · Calendar · Slack · Telegram · 푸시 · 지도 · MCP · A2A · KakaoTalk | 설정 항목만 | 도구 미구현 (3단계) |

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
| `usage.jsonl` | 호출별 토큰 수 (본문 미기록) |
| `attachments/` | 첨부 파일 |
| `brief.json` · `brief-feedback.json` | 아침 브리핑 카드 · 반응 |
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

## 8. 화면 구성

| 화면 | 파일 | 방식 |
|---|---|---|
| Work (채팅 · 세션 · 타이리 · 브리핑 카드) | `personal/ui/personal.js` | `#personalRoot` 에 렌더 · 변경분만 갱신 |
| System › Settings · Usage | `personal/ui/system.js` | 기존 내용을 Status 로 감싸고 하위 탭 2개 추가 |
| Design | `personal/ui/design.js` | 실행 중 탭 삽입 · 테마별 SVG 교체 |

- 테마 · 색 · 글꼴: 대시보드 토큰 그대로

## 9. 코드 구조

| 파일 | 역할 |
|---|---|
| `server.js` | 연동 지점 — 개인 에이전트 API 를 런타임 앞에 배치 |
| `personal/index.js` | `/api/personal/*` 경로 · 소유자 확인 · 화면용 변환 · SSE |
| `personal/engine.js` | DeepAgents 실행 · 도구 등록과 승인 대기 · 모델 통제 · 상태 저장 · 중단 복구 |
| `personal/deep.js` | 모델 어댑터 `ClaudeChatModel` · LangChain ⇄ Claude API 메시지 변환 |
| `personal/provider.js` | Claude API 호출 · 오류 문구 · 단가표 · 테스트용 모의 모델 |
| `personal/instructions.js` | 시스템 프롬프트 (고정부 + 가변부) |
| `personal/connectors.js` | 커넥터 로더 · 도구 목록 · 활성화 관리 · 시크릿 전달 |
| `personal/brief.js` | 아침 브리핑 |
| `personal/store.js` | 데이터 폴더 읽기 · 쓰기 |
| `connectors/<id>/connector.js` | 커넥터 선언 |
| `personal/personal.test.cjs` | 테스트 |

## 10. 미적용 · 예정

- 영어 화면 (2단계)
- Google 로그인 공통부 · Gmail · Calendar 커넥터 (3단계)
- 감시 · 알림 · 조용한 시간 (4단계)
- 전용 서브에이전트(조사 · 글쓰기 등 역할별) · 계획/가상 파일의 화면 표시: 미정
