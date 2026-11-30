# 화면 검사 빠른 모드

`npm run review:screens:quick` 또는 `npm run review:screens -- --routes … --widths …`. 폭 390·1280, 주소 4개. 캡처 docs/screens/quick/(git 제외).
- 바뀐 파일(95e747a 이후) 74개 중 화면과 관련된 것 23개 → 주소 10개(--routes를 줘서 그 주소만 엶)
- **전체 검사 권장**: src/app/shell/HomeShell.tsx(새 셸(공용 부품) — 전체 검사), src/lazyScreens.tsx(화면 묶음 — 전체 검사)

| 주소 | 폭 | 결과 | 잰 값 |
|---|---|---|---|
| / | 390 | 통과 | 문서 폭 390/390px |
| /start | 390 | 통과 | 문서 폭 390/390px |
| /import | 390 | 통과 | 문서 폭 390/390px |
| /profile | 390 | 통과 | 문서 폭 390/390px |
| / | 1280 | 통과 | 문서 폭 1280/1280px |
| /start | 1280 | 통과 | 문서 폭 1280/1280px |
| /import | 1280 | 통과 | 문서 폭 1280/1280px |
| /profile | 1280 | 통과 | 문서 폭 1280/1280px |

장면 8개 · 문제 0건.
