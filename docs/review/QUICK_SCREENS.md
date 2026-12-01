# 화면 검사 빠른 모드

`npm run review:screens:quick` 또는 `npm run review:screens -- --routes … --widths …`. 폭 390·1280, 주소 2개. 캡처 docs/screens/quick/(git 제외).

| 주소 | 프리셋 | 폭 | 결과 | 잰 값 |
|---|---|---|---|---|
| /check/new?step=4 | N2c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=5 | N2c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=4 | N2c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |
| /check/new?step=5 | N2c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |

장면 4개 · 문제 0건.
