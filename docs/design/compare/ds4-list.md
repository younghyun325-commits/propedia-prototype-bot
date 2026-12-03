# DS4 지도 + 목록 `/list` — 시안 ↔ 구현

구현 캡처: `REVIEW_ONLY=ds4-list npm run review:screens`(npm run build:review 뒤) → `docs/screens/ds4/list-*-402.png`·`-1440.png`(6장면). 기록 docs/review/DS4_LIST.md.
자료는 프리셋 N1c(확인된 조건 프로필 — 실제 단지 자료), 지도 배경 타일은 화면 검사용 고정 응답.

| 시안 이미지 | 구현 스크린샷 |
|---|---|
| ![W2](../figma-v1/web-W2-map-list.png) | ![sel](../../screens/ds4/list-selected-1440.png) |
| ![03a](../figma-v1/app-03a-map-half.png) | ![first](../../screens/ds4/list-first-402.png) |
| ![03c](../figma-v1/app-03c-zoom.png) | ![sel402](../../screens/ds4/list-selected-402.png) |
| ![M1](../figma-v1/dash-M1-layers.png) | ![layers](../../screens/ds4/list-layers-402.png) |

| 시안 이미지 | 구현 스크린샷 | 다른 점 | 의도한 차이인가 |
|---|---|---|---|
| `web-W2-map-list.png` | `ds4/list-first-1440.png` | 카드 썸네일이 빈 자리(시안은 3D 건물 그림) | 예 — 단지 그림 자료·출처가 없음(DS6에서 다시) |
| `web-W2-map-list.png` | `ds4/list-first-1440.png` | 지도 위 왼쪽 위에 "내 조건 n개 · 맞는 단지 N곳"·"누구 기준?"·"지도에 보기" 상자 | 예 — 지시 DS4-4(시안 D1을 W2 배치에 합침) |
| `web-W2-map-list.png` | `ds4/list-first-1440.png` | "모두 맞아요"가 시안보다 적게 보임(프리셋 N1c 아파트는 0곳 → 구분선 없음) | 예 — 모두 맞음 = 안 맞음 0 + 가격 앎(D417), 통근 자료 없음(H-66) |
| `web-W2-map-list.png` | `ds4/list-selected-1440.png` | 팝오버에 "살 때 구청 허가 필요"·👍/⚠️·"왜 n개만 맞나요?" 더보기 | 예 — 지시 DS4-3·DS4-4(규제는 핀 빨간 테두리 + 카드 더보기, D420) |
| `app-03a-map-half.png` | `ds4/list-first-402.png` | 위 줄 아래에 "누구 기준?" 칩 줄 · 범례 알약 | 예 — 지시 DS4-4 모바일 배치 |
| `app-03a-map-half.png` | `ds4/list-first-402.png` | 처음 범위가 강남구 넓게(묶음 원) | 예 — 처음 범위 = 모두 맞음 핀(없으면 모든 핀) |
| `app-03c-zoom.png` | `ds4/list-selected-402.png` | 아래 카드에 버튼 둘(확인 담기 · 자세히 보기), 오른쪽 위 ⤢ 대신 ≡(레이어) | 예 — 지시 DS4-3(버튼 2개)·DS4-4(≡ 레이어 시트) |
| `dash-M1-layers.png` | `ds4/list-layers-402.png` | 타일 3개(단지·규제·역 반경)만, 지도 종류 없음 — DS5-0(D445)에서 역 반경을 빼 2개 | 예 — 나머지 레이어·지도 종류는 DS5 |
| `dash-M1-layers.png` | `ds4/list-lens-402.png` | 칩 이름 첫 집·갈아타기·투자(시안 실거주·투자·신혼부부·첫 집) | 예 — 기존 목적 3가지(D418) |
