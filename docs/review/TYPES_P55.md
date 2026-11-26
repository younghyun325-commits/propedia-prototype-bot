# P55 유형 칩 — 목적별 묶음·더 보기·0곳·지도·경매 카드·카드 연결

`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p55`)가 찍는다. 캡처는 docs/screens/p55-*.png(git에 넣음).

| 캡처 | 장면 | 결과 |
|---|---|---|
| p55-panel-remote-1280.png | 원정 투자자 "목적별 유형" 묶음: outside_land_permit · in_redevelopment · officetel_only | 통과 |
| p55-panel-remote-why-1280.png | "왜 다른가요?" 펼침(칩마다 설명·확인 전·근거 보기) | 통과 |
| p55-auction-card-1280.png | 경매 안내 카드 펼침(링크 https://www.courtauction.go.kr) | 통과 |
| p55-panel-move-up-1280.png | 갈아타기 1주택자 묶음: in_redevelopment | 통과 |
| p55-panel-first-home-more-1280.png | 무주택: 묶음 없음, "더 보기" 안 새 칩 3개 | 통과 |
| p55-officetel-on-map-z13-1280.png | 역삼동 줌 13, 예산 없음 + 오피스텔 칩(꼭) 켬 — 아파트는 조건 밖이라 유리 상자에서 빠지고 오피스텔만 노랑 칸 | 통과 |
| p55-redev-on-map-z13-1280.png | 대치동 줌 13, 예산 없음 + 정비사업 칩(꼭) 켬 — 은마 구역 안 단지만 노랑 칸 | 통과 |
| p55-card-lens-link-eunma-1280.png | 은마 카드 "나에게 중요한 것" 토지거래허가구역 항목의 "이 유형만 보기" | 통과 |

찍지 않은 것:
- p55-zero-chip-1280.png — 지금 자료에 0곳 칩이 없어 찍지 않음(D187 동작은 tests/p55-zero-state)

캡처 8/8장, 문제 0건.
