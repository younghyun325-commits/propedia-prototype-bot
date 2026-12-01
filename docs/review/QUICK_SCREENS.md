# 화면 검사 빠른 모드

`npm run review:screens:quick` 또는 `npm run review:screens -- --routes … --widths …`. 폭 390·1280, 주소 1개. 캡처 docs/screens/quick/(git 제외).

| 주소 | 프리셋 | 폭 | 결과 | 잰 값 |
|---|---|---|---|---|
| /list | N1c | 390 | 통과 | 문서 폭 390/390px · 첫 카드 267ms(250ms 간격으로 잼) |
| /list | N1c | 1280 | 통과 | 문서 폭 1280/1280px · 첫 카드 274ms(250ms 간격으로 잼) |
| /list | N3c | 390 | 통과 | 문서 폭 390/390px · 첫 카드 267ms(250ms 간격으로 잼) |
| /list | N3c | 1280 | 통과 | 문서 폭 1280/1280px · 첫 카드 260ms(250ms 간격으로 잼) |
| /list | N4c | 390 | 통과 | 문서 폭 390/390px |
| /list | N4c | 1280 | 통과 | 문서 폭 1280/1280px |

장면 6개 · 문제 0건.
