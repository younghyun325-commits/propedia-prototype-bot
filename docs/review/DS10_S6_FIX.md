# 상세가 열린 채 구역 카드 보이기(DS10 보충 2)

`npm run build:review` 뒤 `REVIEW_ONLY=ds10-s6fix npm run review:screens`. 장면 표 scripts/review/ds3Scenes.ts, 폭 360·390·1280(900 미만은 모바일 흉내). 캡처 docs/screens/ds10/S6-fix/(전체 높이). 누름 칸 44px · 콘솔 오류 0도 본다.

| 장면 | 폭 | 결과 | 잰 값 |
|---|---|---|---|
| detail-open-gosi-card | 360 | 통과 | 주소 /list · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 98자 · 글 검사 화면 1개 |
| detail-open-gosi-card | 390 | 통과 | 주소 /list · 문서 폭 390/390px · 그림 1/1 · 처음 보이는 글 98자 · 글 검사 화면 1개 |
| detail-open-gosi-card | 1280 | 통과 | 주소 /list · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 153자 · 글 검사 화면 1개 |
| detail-open-gosi-page | 360 | 통과 | 주소 /list · 문서 폭 360/360px · 그림 2/2 · 처음 보이는 글 96자 · 글 검사 화면 1개 |
| detail-open-gosi-page | 390 | 통과 | 주소 /list · 문서 폭 390/390px · 그림 2/2 · 처음 보이는 글 96자 · 글 검사 화면 1개 |
| detail-open-gosi-page | 1280 | 통과 | 주소 /list · 문서 폭 1280/1280px · 그림 2/2 · 처음 보이는 글 151자 · 글 검사 화면 1개 |
| detail-back-after-close | 360 | 통과 | 주소 /list · 문서 폭 360/360px · 그림 1/1 · 처음 보이는 글 96자 · 글 검사 화면 1개 |
| detail-back-after-close | 390 | 통과 | 주소 /list · 문서 폭 390/390px · 그림 1/1 · 처음 보이는 글 96자 · 글 검사 화면 1개 |
| detail-back-after-close | 1280 | 통과 | 주소 /list · 문서 폭 1280/1280px · 그림 1/1 · 처음 보이는 글 102자 · 글 검사 화면 1개 |
