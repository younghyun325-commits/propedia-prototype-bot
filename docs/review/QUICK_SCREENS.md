# 화면 검사 빠른 모드

`npm run review:screens:quick` 또는 `npm run review:screens -- --routes … --widths …`. 폭 360·390·1280, 주소 5개. 캡처 docs/screens/quick/(git 제외).
- 바뀐 파일(review-full-a07(4a7b11a9) 이후) 1017개 중 화면과 관련된 것 13개 → 주소 14개(--routes를 줘서 그 주소만 엶)

| 주소 | 프리셋 | 폭 | 결과 | 잰 값 |
|---|---|---|---|---|
| /check/new?step=1 | N1c | 360 | 통과 | 담은 단지 1곳 · 문서 폭 360/360px |
| /check/new?step=2 | N1c | 360 | 통과 | 담은 단지 1곳 · 문서 폭 360/360px |
| /check/new?step=3 | N1c | 360 | 통과 | 담은 단지 1곳 · 문서 폭 360/360px |
| /check/new?step=4 | N1c | 360 | 통과 | 담은 단지 1곳 · 문서 폭 360/360px |
| /check/new?step=5 | N1c | 360 | 통과 | 담은 단지 1곳 · 문서 폭 360/360px |
| /check/new?step=1 | N1c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=2 | N1c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=3 | N1c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=4 | N1c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=5 | N1c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=1 | N1c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |
| /check/new?step=2 | N1c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |
| /check/new?step=3 | N1c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |
| /check/new?step=4 | N1c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |
| /check/new?step=5 | N1c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |
| /check/new?step=1 | N1c | 360 | 통과 | 담은 단지 5곳 · 문서 폭 360/360px |
| /check/new?step=2 | N1c | 360 | 통과 | 담은 단지 5곳 · 문서 폭 360/360px |
| /check/new?step=3 | N1c | 360 | 통과 | 담은 단지 5곳 · 문서 폭 360/360px |
| /check/new?step=4 | N1c | 360 | 통과 | 담은 단지 5곳 · 문서 폭 360/360px |
| /check/new?step=5 | N1c | 360 | 통과 | 담은 단지 5곳 · 문서 폭 360/360px |
| /check/new?step=1 | N1c | 390 | 통과 | 담은 단지 5곳 · 문서 폭 390/390px |
| /check/new?step=2 | N1c | 390 | 통과 | 담은 단지 5곳 · 문서 폭 390/390px |
| /check/new?step=3 | N1c | 390 | 통과 | 담은 단지 5곳 · 문서 폭 390/390px |
| /check/new?step=4 | N1c | 390 | 통과 | 담은 단지 5곳 · 문서 폭 390/390px |
| /check/new?step=5 | N1c | 390 | 통과 | 담은 단지 5곳 · 문서 폭 390/390px |
| /check/new?step=1 | N1c | 1280 | 통과 | 담은 단지 5곳 · 문서 폭 1280/1280px |
| /check/new?step=2 | N1c | 1280 | 통과 | 담은 단지 5곳 · 문서 폭 1280/1280px |
| /check/new?step=3 | N1c | 1280 | 통과 | 담은 단지 5곳 · 문서 폭 1280/1280px |
| /check/new?step=4 | N1c | 1280 | 통과 | 담은 단지 5곳 · 문서 폭 1280/1280px |
| /check/new?step=5 | N1c | 1280 | 통과 | 담은 단지 5곳 · 문서 폭 1280/1280px |
| /check/new?step=1 | N2c | 360 | 통과 | 담은 단지 1곳 · 문서 폭 360/360px |
| /check/new?step=2 | N2c | 360 | 통과 | 담은 단지 1곳 · 문서 폭 360/360px |
| /check/new?step=3 | N2c | 360 | 통과 | 담은 단지 1곳 · 문서 폭 360/360px |
| /check/new?step=4 | N2c | 360 | 통과 | 담은 단지 1곳 · 문서 폭 360/360px |
| /check/new?step=5 | N2c | 360 | 통과 | 담은 단지 1곳 · 문서 폭 360/360px |
| /check/new?step=1 | N2c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=2 | N2c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=3 | N2c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=4 | N2c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=5 | N2c | 390 | 통과 | 담은 단지 1곳 · 문서 폭 390/390px |
| /check/new?step=1 | N2c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |
| /check/new?step=2 | N2c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |
| /check/new?step=3 | N2c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |
| /check/new?step=4 | N2c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |
| /check/new?step=5 | N2c | 1280 | 통과 | 담은 단지 1곳 · 문서 폭 1280/1280px |
| /check/new?step=1 | N2c | 360 | 통과 | 담은 단지 5곳 · 문서 폭 360/360px |
| /check/new?step=2 | N2c | 360 | 통과 | 담은 단지 5곳 · 문서 폭 360/360px |
| /check/new?step=3 | N2c | 360 | 통과 | 담은 단지 5곳 · 문서 폭 360/360px |
| /check/new?step=4 | N2c | 360 | 통과 | 담은 단지 5곳 · 문서 폭 360/360px |
| /check/new?step=5 | N2c | 360 | 통과 | 담은 단지 5곳 · 문서 폭 360/360px |
| /check/new?step=1 | N2c | 390 | 통과 | 담은 단지 5곳 · 문서 폭 390/390px |
| /check/new?step=2 | N2c | 390 | 통과 | 담은 단지 5곳 · 문서 폭 390/390px |
| /check/new?step=3 | N2c | 390 | 통과 | 담은 단지 5곳 · 문서 폭 390/390px |
| /check/new?step=4 | N2c | 390 | 통과 | 담은 단지 5곳 · 문서 폭 390/390px |
| /check/new?step=5 | N2c | 390 | 통과 | 담은 단지 5곳 · 문서 폭 390/390px |
| /check/new?step=1 | N2c | 1280 | 통과 | 담은 단지 5곳 · 문서 폭 1280/1280px |
| /check/new?step=2 | N2c | 1280 | 통과 | 담은 단지 5곳 · 문서 폭 1280/1280px |
| /check/new?step=3 | N2c | 1280 | 통과 | 담은 단지 5곳 · 문서 폭 1280/1280px |
| /check/new?step=4 | N2c | 1280 | 통과 | 담은 단지 5곳 · 문서 폭 1280/1280px |
| /check/new?step=5 | N2c | 1280 | 통과 | 담은 단지 5곳 · 문서 폭 1280/1280px |

장면 60개 · 문제 0건.
