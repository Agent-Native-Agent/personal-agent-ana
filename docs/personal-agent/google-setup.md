# Google 연결 설정 (Gmail · Google Calendar)

개인 에이전트가 메일과 일정을 다루려면, 사용자가 자기 Google Cloud 프로젝트에서 OAuth 클라이언트를 만들어 등록해야 한다. 토큰은 이 머신의 데이터 폴더에만 저장된다.

## 1. Google Cloud Console

1. 프로젝트 선택 또는 생성 — https://console.cloud.google.com
2. API 및 서비스 → 라이브러리 → **Gmail API**, **Google Calendar API** 사용 설정
3. OAuth 동의 화면
   - Google Workspace 계정: 사용자 유형 **내부(Internal)** 권장
   - 개인 Gmail 계정: **외부** + 테스트 사용자에 본인 추가 — 이 경우 로그인이 7일마다 만료됨(앱을 "프로덕션"으로 게시하면 해소, 미인증 앱 경고 표시)
4. 사용자 인증 정보 → OAuth 클라이언트 ID → 유형 **웹 애플리케이션**
5. 승인된 리디렉션 URI: `<앱 주소>/api/personal/oauth/callback`
   - 예: `http://127.0.0.1:8787/api/personal/oauth/callback`, `https://agent.example.com/api/personal/oauth/callback`
   - 브라우저에서 앱을 여는 주소와 정확히 같아야 한다
6. 클라이언트 ID · 클라이언트 보안 비밀 복사

## 2. 앱에 등록

1. System › Settings → 키 · 토큰
2. `gmail.clientId` 에 클라이언트 ID, `gmail.clientSecret` 에 보안 비밀 등록 (저장 후 값은 다시 표시되지 않음)

## 3. 로그인

1. Work 탭 좌측 하단 "연결" → Gmail 의 **Google 로그인**
2. Google 동의 화면에서 허용 — Gmail 과 Calendar 가 한 번에 연결됨
3. 연결 화면에서 Gmail · Google Calendar 를 **켜기**

## 권한 범위

| 범위 | 용도 |
|---|---|
| `gmail.readonly` | 메일 검색 · 읽기 |
| `gmail.compose` | 초안 저장 · 발송 (매번 승인 카드) |
| `calendar.events` | 일정 조회 · 생성 · 변경 · 삭제 (쓰기는 매번 승인 카드) |
| `openid email` | 연결된 계정 주소 표시 |

## 끊기

- 연결 화면 → Gmail → **연결 끊기**: 토큰 폐기 요청 후 파일 삭제
- Google 계정 → 보안 → 서드 파티 액세스에서도 해제 가능
