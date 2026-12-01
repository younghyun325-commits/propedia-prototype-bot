# 화면 검사 빠른 모드

`npm run review:screens:quick` 또는 `npm run review:screens -- --routes … --widths …`. 폭 390·1280, 주소 1개. 캡처 docs/screens/quick/(git 제외).
- 바뀐 파일(review-full-a07(4a7b11a9) 이후) 958개 중 화면과 관련된 것 7개 → 주소 5개(--routes를 줘서 그 주소만 엶)

| 주소 | 프리셋 | 폭 | 결과 | 잰 값 |
|---|---|---|---|---|
| /list | N1c | 390 | 통과 | 문서 폭 390/390px · 첫 카드 269ms(250ms 간격으로 잼) |
| /list | N1c | 1280 | 통과 | 문서 폭 1280/1280px · 첫 카드 266ms(250ms 간격으로 잼) |

장면 2개 · 문제 0건.
