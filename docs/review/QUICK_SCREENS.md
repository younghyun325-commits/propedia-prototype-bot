# 화면 검사 빠른 모드

`npm run review:screens:quick` 또는 `npm run review:screens -- --routes … --widths …`. 폭 360·390·1280, 주소 4개. 캡처 docs/screens/quick/(git 제외).
- 바뀐 파일(review-full-a05(3a4813e4) 이후) 95개 중 화면과 관련된 것 31개 → 주소 14개(--routes를 줘서 그 주소만 엶)
- **전체 검사 권장**: src/app/shell/HomeShell.tsx(새 셸(공용 부품) — 전체 검사)

| 주소 | 프리셋 | 폭 | 결과 | 잰 값 |
|---|---|---|---|---|
| /complex/kapt-A13583507 | N1c | 360 | 통과 | 문서 폭 360/360px |
| /complex/kapt-A10027985 | N1c | 360 | 통과 | 문서 폭 360/360px |
| /complex/aptseq-11680-4795 | N1c | 360 | 통과 | 문서 폭 360/360px |
| /complex/OF-1168010100-69ae6031 | N1c | 360 | 통과 | 문서 폭 360/360px |
| /complex/kapt-A13583507 | N1c | 390 | 통과 | 문서 폭 390/390px |
| /complex/kapt-A10027985 | N1c | 390 | 통과 | 문서 폭 390/390px |
| /complex/aptseq-11680-4795 | N1c | 390 | 통과 | 문서 폭 390/390px |
| /complex/OF-1168010100-69ae6031 | N1c | 390 | 통과 | 문서 폭 390/390px |
| /complex/kapt-A13583507 | N1c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/kapt-A10027985 | N1c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/aptseq-11680-4795 | N1c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/OF-1168010100-69ae6031 | N1c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/kapt-A13583507 | N2c | 360 | 통과 | 문서 폭 360/360px |
| /complex/kapt-A10027985 | N2c | 360 | 통과 | 문서 폭 360/360px |
| /complex/aptseq-11680-4795 | N2c | 360 | 통과 | 문서 폭 360/360px |
| /complex/OF-1168010100-69ae6031 | N2c | 360 | 통과 | 문서 폭 360/360px |
| /complex/kapt-A13583507 | N2c | 390 | 통과 | 문서 폭 390/390px |
| /complex/kapt-A10027985 | N2c | 390 | 통과 | 문서 폭 390/390px |
| /complex/aptseq-11680-4795 | N2c | 390 | 통과 | 문서 폭 390/390px |
| /complex/OF-1168010100-69ae6031 | N2c | 390 | 통과 | 문서 폭 390/390px |
| /complex/kapt-A13583507 | N2c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/kapt-A10027985 | N2c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/aptseq-11680-4795 | N2c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/OF-1168010100-69ae6031 | N2c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/kapt-A13583507 | N3c | 360 | 통과 | 문서 폭 360/360px |
| /complex/kapt-A10027985 | N3c | 360 | 통과 | 문서 폭 360/360px |
| /complex/aptseq-11680-4795 | N3c | 360 | 통과 | 문서 폭 360/360px |
| /complex/OF-1168010100-69ae6031 | N3c | 360 | 통과 | 문서 폭 360/360px |
| /complex/kapt-A13583507 | N3c | 390 | 통과 | 문서 폭 390/390px |
| /complex/kapt-A10027985 | N3c | 390 | 통과 | 문서 폭 390/390px |
| /complex/aptseq-11680-4795 | N3c | 390 | 통과 | 문서 폭 390/390px |
| /complex/OF-1168010100-69ae6031 | N3c | 390 | 통과 | 문서 폭 390/390px |
| /complex/kapt-A13583507 | N3c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/kapt-A10027985 | N3c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/aptseq-11680-4795 | N3c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/OF-1168010100-69ae6031 | N3c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/kapt-A13583507 | N4c | 360 | 통과 | 문서 폭 360/360px |
| /complex/kapt-A10027985 | N4c | 360 | 통과 | 문서 폭 360/360px |
| /complex/aptseq-11680-4795 | N4c | 360 | 통과 | 문서 폭 360/360px |
| /complex/OF-1168010100-69ae6031 | N4c | 360 | 통과 | 문서 폭 360/360px |
| /complex/kapt-A13583507 | N4c | 390 | 통과 | 문서 폭 390/390px |
| /complex/kapt-A10027985 | N4c | 390 | 통과 | 문서 폭 390/390px |
| /complex/aptseq-11680-4795 | N4c | 390 | 통과 | 문서 폭 390/390px |
| /complex/OF-1168010100-69ae6031 | N4c | 390 | 통과 | 문서 폭 390/390px |
| /complex/kapt-A13583507 | N4c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/kapt-A10027985 | N4c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/aptseq-11680-4795 | N4c | 1280 | 통과 | 문서 폭 1280/1280px |
| /complex/OF-1168010100-69ae6031 | N4c | 1280 | 통과 | 문서 폭 1280/1280px |

장면 48개 · 문제 0건.
