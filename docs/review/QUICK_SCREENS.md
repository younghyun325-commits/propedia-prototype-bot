# 화면 검사 빠른 모드

`npm run review:screens:quick` 또는 `npm run review:screens -- --routes … --widths …`. 폭 390·1280, 주소 2개. 캡처 docs/screens/quick/(git 제외).
- 바뀐 파일(review-full-a05(3a4813e4) 이후) 27개 중 화면과 관련된 것 6개 → 주소 2개(--routes를 줘서 그 주소만 엶)

| 주소 | 프리셋 | 폭 | 결과 | 잰 값 |
|---|---|---|---|---|
| /list | N1c | 390 | 통과 | 문서 폭 390/390px · 첫 카드 263ms(250ms 간격으로 잼) |
| /profile | N1c | 390 | 통과 | 문서 폭 390/390px |
| /list | N1c | 1280 | 통과 | 문서 폭 1280/1280px · 첫 카드 268ms(250ms 간격으로 잼) |
| /profile | N1c | 1280 | 통과 | 문서 폭 1280/1280px |
| /list | N2c | 390 | 통과 | 문서 폭 390/390px · 첫 카드 265ms(250ms 간격으로 잼) |
| /profile | N2c | 390 | 통과 | 문서 폭 390/390px |
| /list | N2c | 1280 | 통과 | 문서 폭 1280/1280px · 첫 카드 266ms(250ms 간격으로 잼) |
| /profile | N2c | 1280 | 통과 | 문서 폭 1280/1280px |

장면 8개 · 문제 0건.
