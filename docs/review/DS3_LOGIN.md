# 새 로그인 `/login`(DS3-2)

`npm run build:review` 뒤 `REVIEW_ONLY=ds3-login npm run review:screens`. 장면 표 scripts/review/ds3Scenes.ts, 폭 402·1440(900 미만은 모바일 흉내). 캡처 docs/screens/ds3/(전체 높이).

| 장면 | 폭 | 결과 | 잰 값 |
|---|---|---|---|
| login | 402 | 통과 | 주소 /login · 문서 폭 402/402px · 그림 3/3 · 처음 보이는 글 28자 · 글 검사 화면 1개 |
| login | 1440 | 통과 | 주소 /login · 문서 폭 1440/1440px · 그림 3/3 · 처음 보이는 글 28자 · 글 검사 화면 1개 |
| login-email | 402 | 통과 | 주소 /login · 문서 폭 402/402px · 그림 3/3 · 처음 보이는 글 58자 · 글 검사 화면 1개 |
| login-email | 1440 | 통과 | 주소 /login · 문서 폭 1440/1440px · 그림 3/3 · 처음 보이는 글 58자 · 글 검사 화면 1개 |
