# DS3-2 로그인 `/login` — 시안 ↔ 구현

구현 캡처: `REVIEW_ONLY=ds3-login npm run review:screens`(npm run build:review 뒤) → `docs/screens/ds3/login-402.png` · `login-1440.png` · `login-email-402.png` · `login-email-1440.png`. 기록 docs/review/DS3_LOGIN.md.

| 시안 이미지 | 구현 스크린샷 |
|---|---|
| ![app-00](../figma-v1/app-00-start.png) | ![402](../../screens/ds3/login-402.png) |
| (데스크톱 시안 없음) | ![1440](../../screens/ds3/login-email-1440.png) |

| 시안 이미지 | 구현 스크린샷 | 다른 점 | 의도한 차이인가 |
|---|---|---|---|
| `app-00-start.png` | `ds3/login-402.png` | 제목 첫 줄 "조건만 말하면"이 파랑 | 예 — 지시서(두 줄 제목, 한 말만 파랑 — 다른 새 화면과 같은 규칙) |
| `app-00-start.png` | `ds3/login-402.png` | 카카오 버튼 앞 말풍선 그림 없음 | 예 — 버튼 글 10자 한도에 그림 글자가 들어가고, 카카오 로고 사용 규칙 확인 전 |
| `app-00-start.png` | `ds3/login-402.png` | "이메일로 시작하기" 버튼 대신 접힌 "카카오 계정이 없으면 ⌄" | 예 — D379(카카오 먼저, 이메일은 접힌 곳) · 지시서 |
| `app-00-start.png` | `ds3/login-402.png` | "지금은 초대된 테스터만 확인 요청을 보낼 수 있어요." 한 줄 | 예 — 옛 화면 안내 그대로(H-62b 전 테스터만) |
| `app-00-start.png` | `ds3/login-402.png` | 버튼이 화면 아래가 아니라 제목 바로 밑 | 예 — 접힌 이메일 칸이 열리면 아래로 늘어나야 해서(데스크톱 카드와 같은 흐름) |
| (없음) | `ds3/login-email-1440.png` | 데스크톱은 가운데 480px 유리 카드 + 위 메뉴 | 예 — 지시서 |
| (없음) | `ds3/login-email-402.png` | 다시 받기 대기 글 "다시 받기 (n초)" → "n초 뒤 다시" | 예 — 버튼 글 10자 한도(D405) |
