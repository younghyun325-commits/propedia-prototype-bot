# 화면 검사 빠른 모드

`npm run review:screens:quick` 또는 `npm run review:screens -- --routes … --widths …`. 폭 390·1280, 주소 6개. 캡처 docs/screens/quick/(git 제외).
- 바뀐 파일(review-full-a13(d2e2bf73) 이후) 386개 중 화면과 관련된 것 89개 → 주소 16개(--routes를 줘서 그 주소만 엶)
- **전체 검사 권장**: src/app/shell/HomeShell.tsx(새 셸(공용 부품) — 전체 검사), src/config/features.ts(공용 설정 — 전체 검사), src/config/uiV2Flags.ts(공용 설정 — 전체 검사), src/features/report/MeReportPage.tsx(옛 `/pro` 지도 — 전체 검사), src/features/testEvents/recorder.ts(옛 `/pro` 지도 — 전체 검사), src/lazyScreens.tsx(화면 묶음 — 전체 검사), src/pages/dev/UiGalleryPage.tsx(옛 `/pro` 화면 — 전체 검사), src/router.tsx(라우팅 — 전체 검사)

| 주소 | 프리셋 | 폭 | 결과 | 잰 값 |
|---|---|---|---|---|
| / | 기준(빈 프로필) | 390 | 통과 | 문서 폭 390/390px |
| /start | 기준(빈 프로필) | 390 | 통과 | 문서 폭 390/390px |
| /import | 기준(빈 프로필) | 390 | 통과 | 문서 폭 390/390px |
| /profile | 기준(빈 프로필) | 390 | 통과 | 문서 폭 390/390px |
| /login | 기준(빈 프로필) | 390 | 통과 | 문서 폭 390/390px |
| /list | 기준(빈 프로필) | 390 | 통과 | 문서 폭 390/390px · 첫 카드 264ms(250ms 간격으로 잼) |
| / | 기준(빈 프로필) | 1280 | 통과 | 문서 폭 1280/1280px |
| /start | 기준(빈 프로필) | 1280 | 통과 | 문서 폭 1280/1280px |
| /import | 기준(빈 프로필) | 1280 | 통과 | 문서 폭 1280/1280px |
| /profile | 기준(빈 프로필) | 1280 | 통과 | 문서 폭 1280/1280px |
| /login | 기준(빈 프로필) | 1280 | 통과 | 문서 폭 1280/1280px |
| /list | 기준(빈 프로필) | 1280 | 통과 | 문서 폭 1280/1280px · 첫 카드 263ms(250ms 간격으로 잼) |

장면 12개 · 문제 0건.
