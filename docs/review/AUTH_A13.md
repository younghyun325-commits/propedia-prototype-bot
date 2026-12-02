# A13 로그인이 필요한 화면 — 검사 전용 가짜 세션(a13-auth)

`npm run build:review && REVIEW_ONLY=a13 npm run review:screens`(전체 검사에 포함). 가짜 세션·자료 = src/features/auth/devSession.ts · src/features/review/fixtures(운영 빌드에 없음 — check:dist).
검사: 화면마다 고유한 data-ready 준비 표시 · 가로 넘침 · 점수·순위·추천·대표자 없음 · tel: 링크 없음 · 결제 영역 "테스트 결제".

| 장면 | 폭 | 결과 | 잰 값 | 캡처 |
|---|---|---|---|---|
| login | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/login-390.png |
| me | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/me-390.png |
| request-submitted | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/request-submitted-390.png |
| request-paid | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/request-paid-390.png |
| pay-fake | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/pay-fake-390.png |
| report-done | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/report-done-390.png |
| report-done-print | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/report-done-print-390.png |
| ops-queue | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/ops-queue-390.png |
| ops-form | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/ops-form-390.png |
| ops-refund | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/ops-refund-390.png |
| feedback-dialog | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/feedback-dialog-390.png |
| ops-feedback | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/ops-feedback-390.png |
| pay-not-ready | 390 | 통과 | 문서 폭 390/390px | docs/screens/a13/pay-not-ready-390.png |
| login | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/login-1280.png |
| me | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/me-1280.png |
| request-submitted | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/request-submitted-1280.png |
| request-paid | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/request-paid-1280.png |
| pay-fake | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/pay-fake-1280.png |
| report-done | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/report-done-1280.png |
| report-done-print | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/report-done-print-1280.png |
| ops-queue | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/ops-queue-1280.png |
| ops-form | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/ops-form-1280.png |
| ops-refund | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/ops-refund-1280.png |
| feedback-dialog | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/feedback-dialog-1280.png |
| ops-feedback | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/ops-feedback-1280.png |
| pay-not-ready | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a13/pay-not-ready-1280.png |

장면 26개 · 문제 0건.
