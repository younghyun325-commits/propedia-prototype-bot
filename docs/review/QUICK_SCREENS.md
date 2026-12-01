# 화면 검사 빠른 모드

`npm run review:screens:quick` 또는 `npm run review:screens -- --routes … --widths …`. 폭 390·1280, 주소 1개. 캡처 docs/screens/quick/(git 제외).

| 주소 | 프리셋 | 폭 | 결과 | 잰 값 |
|---|---|---|---|---|
| /list | N2c | 390 | 통과 | 문서 폭 390/390px · 첫 카드 273ms(250ms 간격으로 잼) |
| /list | N2c | 1280 | 통과 | 문서 폭 1280/1280px · 첫 카드 275ms(250ms 간격으로 잼) |
| /list | N4c | 390 | 통과 | 문서 폭 390/390px |
| /list | N4c | 1280 | 통과 | 문서 폭 1280/1280px |

장면 4개 · 문제 0건.
