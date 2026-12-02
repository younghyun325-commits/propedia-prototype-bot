# 새 홈 `/`(DS3-1)

`npm run build:review` 뒤 `REVIEW_ONLY=ds3-home npm run review:screens`. 장면 표 scripts/review/ds3Scenes.ts, 폭 402·1440(900 미만은 모바일 흉내). 캡처 docs/screens/ds3/(전체 높이).

| 장면 | 폭 | 결과 | 잰 값 |
|---|---|---|---|
| home-first | 402 | 통과 | 주소 / · 문서 폭 402/402px · 그림 5/5 · 글 검사 화면 1개 |
| home-first | 1440 | 통과 | 주소 / · 문서 폭 1440/1440px · 그림 5/5 · 글 검사 화면 1개 |
| home-revisit | 402 | 통과 | 주소 /list · 문서 폭 402/402px · 그림 1/1 · 글 검사 안 함 |
| home-revisit | 1440 | 통과 | 주소 /list · 문서 폭 1440/1440px · 그림 1/1 · 글 검사 안 함 |
| home-forced | 402 | 통과 | 주소 / · 문서 폭 402/402px · 그림 5/5 · 글 검사 화면 1개 |
| home-forced | 1440 | 통과 | 주소 / · 문서 폭 1440/1440px · 그림 5/5 · 글 검사 화면 1개 |
