# 화면 검사 빠른 모드

`npm run review:screens:quick` 또는 `npm run review:screens -- --routes … --widths …`. 폭 390·1280, 주소 1개. 캡처 docs/screens/quick/(git 제외).
- 바뀐 파일(review-full-a13(d2e2bf73) 이후) 133개 중 화면과 관련된 것 2개 → 주소 4개(--routes를 줘서 그 주소만 엶)

| 주소 | 프리셋 | 폭 | 결과 | 잰 값 |
|---|---|---|---|---|
| /login | 기준(빈 프로필) | 390 | 통과 | 문서 폭 390/390px |
| /login | 기준(빈 프로필) | 1280 | 통과 | 문서 폭 1280/1280px |

장면 2개 · 문제 0건.
