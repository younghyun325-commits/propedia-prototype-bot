# P57 조감도·평면도 화면

`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p57`)가 찍는다. 캡처는 docs/screens/p57-*.png(git에 넣음).

| 캡처 | 장면 | 결과 |
|---|---|---|
| p57-project-rendering-card-1280.png | 사업 카드 조감도 섹션 — 찍지 않음: 조감도 기록이 아직 없어 찍지 않음(커밋 2에서 찾은 기록이 생기면 찍음) | - |
| p57-complex-nearby-renderings-eunma-1280.png | 은마 "계획대로 되면" 안 "주변 사업 조감도" — 찍지 않음: 은마 관련 사업 조감도 기록이 아직 없어 찍지 않음 | - |
| p57-floorplan-button-fixture-1280.png | 은마 평형 줄 [평면도]와 펼친 출처 카드 — **검사용 가짜 기록**(평면도 결과 JSON 응답만 바꿈) | 통과 |
| p57-no-media-complex-1280.png | 기록이 없는 단지(한양7 aptseq:11680-384) — [평면도] 버튼·주변 사업 조감도 없음 | 통과 |

찍은 캡처 2장 · 찍지 않음 2장 · 문제 0건.
