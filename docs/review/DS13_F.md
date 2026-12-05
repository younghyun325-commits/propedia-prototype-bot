# 홈에서 확인 요청 — 조건 없음·있음(DS13-F)

`npm run build:review` 뒤 `REVIEW_ONLY=ds13-f npm run review:screens`. 장면 표 scripts/review/ds3Scenes.ts, 폭 360·1280(900 미만은 모바일 흉내). 캡처 docs/screens/ds13/f/(전체 높이). 누름 칸 44px · 콘솔 오류 0도 본다.

| 장면 | 폭 | 결과 | 잰 값 |
|---|---|---|---|
| pick-nocond | 360 | 통과 | 주소 /check/new · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 95자 · 글 검사 화면 1개 |
| pick-nocond | 1280 | 통과 | 주소 /check/new · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 94자 · 글 검사 화면 1개 |
| pick-cond | 360 | 통과 | 주소 /check/new · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 20자 · 글 검사 화면 1개 |
| pick-cond | 1280 | 통과 | 주소 /check/new · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 19자 · 글 검사 화면 1개 |
