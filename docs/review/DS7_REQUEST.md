# 새 확인 요청 · 결제 · 내 결과 · 요청 상세 · 보고서(DS7)

`npm run build:review` 뒤 `REVIEW_ONLY=ds7-request npm run review:screens`. 장면 표 scripts/review/ds3Scenes.ts, 폭 360·1280(900 미만은 모바일 흉내). 캡처 docs/screens/ds7/(전체 높이). 누름 칸 44px · 콘솔 오류 0도 본다.

| 장면 | 폭 | 결과 | 잰 값 |
|---|---|---|---|
| req-empty | 360 | 통과 | 주소 /check/new · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 15자 · 글 검사 화면 1개 |
| req-empty | 1280 | 통과 | 주소 /check/new · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 14자 · 글 검사 화면 1개 |
| req-1 | 360 | 통과 | 주소 /check/new · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 25자 · 글 검사 화면 1개 |
| req-1 | 1280 | 통과 | 주소 /check/new · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 24자 · 글 검사 화면 1개 |
| req-3 | 360 | 통과 | 주소 /check/new · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 65자 · 글 검사 화면 1개 |
| req-3 | 1280 | 통과 | 주소 /check/new · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 64자 · 글 검사 화면 1개 |
| req-2-contact | 360 | 통과 | 주소 /check/new · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 105자 · 글 검사 화면 1개 |
| req-2-contact | 1280 | 통과 | 주소 /check/new · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 104자 · 글 검사 화면 1개 |
| req-3-agree | 360 | 통과 | 주소 /check/new · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 134자 · 글 검사 화면 1개 |
| req-3-agree | 1280 | 통과 | 주소 /check/new · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 133자 · 글 검사 화면 1개 |
| pay-ready | 360 | 통과 | 주소 /pay/rv-req-submitted · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 43자 · 글 검사 화면 1개 |
| pay-ready | 1280 | 통과 | 주소 /pay/rv-req-submitted · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 42자 · 글 검사 화면 1개 |
| pay-busy | 360 | 통과 | 주소 /pay/rv-req-submitted · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 57자 · 글 검사 화면 1개 |
| pay-busy | 1280 | 통과 | 주소 /pay/rv-req-submitted · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 56자 · 글 검사 화면 1개 |
| pay-done | 360 | 통과 | 주소 /pay/rv-req-submitted · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 42자 · 글 검사 화면 1개 |
| pay-done | 1280 | 통과 | 주소 /pay/rv-req-submitted · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 41자 · 글 검사 화면 1개 |
| pay-fail | 360 | 통과 | 주소 /pay/fail · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 46자 · 글 검사 화면 1개 |
| pay-fail | 1280 | 통과 | 주소 /pay/fail · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 45자 · 글 검사 화면 1개 |
| me-empty | 360 | 통과 | 주소 /me · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 28자 · 글 검사 화면 1개 |
| me-empty | 1280 | 통과 | 주소 /me · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 28자 · 글 검사 화면 1개 |
| me-2 | 360 | 통과 | 주소 /me · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 44자 · 글 검사 화면 1개 |
| me-2 | 1280 | 통과 | 주소 /me · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 44자 · 글 검사 화면 1개 |
| request-submitted | 360 | 통과 | 주소 /me/requests/rv-req-submitted · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 81자 · 글 검사 화면 1개 |
| request-submitted | 1280 | 통과 | 주소 /me/requests/rv-req-submitted · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 81자 · 글 검사 화면 1개 |
| request-done | 360 | 통과 | 주소 /me/requests/rv-req-done · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 108자 · 글 검사 화면 1개 |
| request-done | 1280 | 통과 | 주소 /me/requests/rv-req-done · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 108자 · 글 검사 화면 1개 |
| report | 360 | 통과 | 주소 /report/rv-req-done · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 81자 · 글 검사 화면 1개 |
| report | 1280 | 통과 | 주소 /report/rv-req-done · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 82자 · 글 검사 화면 1개 |
| request-others | 360 | 통과 | 주소 /me/requests/someone-elses-id · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 19자 · 글 검사 화면 1개 |
| request-others | 1280 | 통과 | 주소 /me/requests/someone-elses-id · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 19자 · 글 검사 화면 1개 |
| complex-redirect | 360 | 통과 | 주소 /list · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 78자 · 글 검사 안 함 |
| complex-redirect | 1280 | 통과 | 주소 /list · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 192자 · 글 검사 안 함 |
