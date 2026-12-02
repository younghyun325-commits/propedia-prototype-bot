# 화면 검사 빠른 모드

`npm run review:screens:quick` 또는 `npm run review:screens -- --routes … --widths …`. 폭 390·1280, 주소 5개. 캡처 docs/screens/quick/(git 제외).
- 바뀐 파일(review-full-a13(d2e2bf73) 이후) 192개 중 화면과 관련된 것 20개 → 주소 13개(--routes를 줘서 그 주소만 엶)
- **전체 검사 권장**: src/features/report/MeReportPage.tsx(옛 `/pro` 지도 — 전체 검사), src/features/testEvents/recorder.ts(옛 `/pro` 지도 — 전체 검사)

| 주소 | 프리셋 | 폭 | 결과 | 잰 값 |
|---|---|---|---|---|
| /me | N2c | 390 | 통과 | 문서 폭 390/390px |
| /list | N2c | 390 | 통과 | 문서 폭 390/390px · 첫 카드 291ms(250ms 간격으로 잼) |
| /start | N2c | 390 | 통과 | 문서 폭 390/390px |
| /complex/kapt-A13583507 | N2c | 390 | 통과 | 문서 폭 390/390px |
| /login | N2c | 390 | 통과 | 문서 폭 390/390px |
| /me | N2c | 1280 | 통과 | 문서 폭 1280/1280px |
| /list | N2c | 1280 | 통과 | 문서 폭 1280/1280px · 첫 카드 277ms(250ms 간격으로 잼) |
| /start | N2c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/kapt-A13583507 | N2c | 1280 | 통과 | 문서 폭 1280/1280px |
| /login | N2c | 1280 | 통과 | 문서 폭 1280/1280px |

장면 10개 · 문제 0건.
