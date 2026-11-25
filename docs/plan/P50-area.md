# P50 2D 단지 영역 — 무늬 채우기 + 굵은 윤곽선 + 작은 기호 배지

기준: `docs/plan/V5_1_PLAN.md`, 결정 D141~D148(`docs/review/DECISIONS.md`), 조사 `docs/plan/P50-area-survey.md`, 화면 검사 `docs/review/AREA_P50.md`.

## 줌 표(D141)

| 줌 | 대시보드 2D · 조건 비교 | 그 밖(3D · 건물 나이 · 옛 흐름 S13) |
|---|---|---|
| < 15 | 지금 핀·묶음 | 지금 그대로 |
| 15 ~ 16.99 | 영역(무늬 + 흰 받침선 + 굵은 선) + 기호 배지. 영역 없는 단지는 핀 | 지금 그대로 |
| ≥ 17 | 위 + 단지 이름(라벨 배치 규칙, 겹치면 숨김) | 지금 그대로 |

숫자는 `src/config/mapStyles.ts` `FIT_AREA`(화면 상수, 규칙 숫자 아님).

## 원천 고르기(D142·D148)

```
단지 ─┬─ complex-parcels.json에 있고 check = ok, 제외 목록(parcel-exclude.yaml) 밖 ─→ 필지(굵은 선·무늬) + 건물 윤곽 1px 얇은 선
      ├─ complex-footprints.json에 건물이 있음 ─────────────────────────────────→ 건물 윤곽(굵은 선·무늬)
      └─ 둘 다 없음 ─────────────────────────────────────────────────────────→ 핀(모든 줌)
```

한 곳 `src/lib/areaSource.ts` `pickAreaSources`. 위치 있는 862곳: **필지 569 · 건물 윤곽 230 · 핀 63**(위치 없음 69는 지도 밖, 2026-11-25).

필지 검사(D148, `scripts/areas/compute.ts`): ③ 겹치는 필지 → shared · ① 건물 면적 95% 이상 필지 안 · ② 필지 합 ≤ 건물 합 × 20. 분포(필지를 받은 926곳): ok 629 · outside_buildings 184 · too_large 9 · shared 104.

## 층 순서(아래 → 위)

```
… 영향권 · 규제(테두리만, D145) · 사업 · 사업 필지 · 구 경계 · 동 강조 덮개 · 통학구역 선
  ┌ fit-area-{parcel|building}-fill-{green|blue|yellow|red|gray}   무늬 채우기 10층(fill-pattern 고정, filter = 단지 id 목록)
  │ fit-area-{parcel|building}-selected                               고른 단지 바깥 강조(#5d34a9, +4px)
  │ fit-area-{parcel|building}-halo                                   흰 받침선(+2px, 0.9)
  │ fit-area-{parcel|building}-line-{색}                              신호등 색 굵은 선 10층
  │ fit-area-bldline                                                  필지로 그린 단지의 건물 윤곽 1px
  └ fit-area-{parcel|building}-hover                                  마우스 올린 단지(+1px)
app-cx-*(핀 — 영역 없는 단지만 줌 15 이상) · 범위 점선 · 반경 · 버스 노선 · 생활 인프라 · 누른 필지 선
HTML 마커: 기호 배지(16px) · 줌 17 이상 이름
```

코드: `src/features/map/areas/`(model.ts 층·filter 순수, FitAreaLayer.tsx 지도에 넣기, useFitAreas.ts 상태, loader.ts 받기, patternImages.ts 무늬 화소, PatternSwatch.tsx 범례 견본).

## 무늬(D143, `src/config/fitPatterns.ts`)

| 신호등 | 무늬 | 타일 | 선 | 기호 |
|---|---|---:|---:|---|
| 초록 내 돈으로 맞아요 | 마름모 망(45°·135°) | 10px | 1.25 | ✓ |
| 파랑 대출을 더하면 맞아요 | 가로세로 격자 | 10px | 1.25 | ₩ |
| 노랑 확인이 필요해요 | 벽돌 | 12px | 1.25 | ! |
| 빨강 조건 밖이에요 | 한 방향 사선(45°) | 8px | 1.5 | ✕ |
| 회색 판단할 자료가 없어요 | 점 무늬 | 8px | 점 반지름 1.25 | ? |

채우기 불투명도 0.55. 바탕 투명, 색은 colors.ts fitStatus 그대로. 무늬 화소는 캔버스 없이 계산(선이 화소 가운데를 지나게), 지도는 기기 픽셀 비율(최대 3배), 범례 견본은 같은 화소 BMP.

## 필터 흐름

```
범위(동 + 이웃 동) → 관심 단지만 보기 → 범례 신호등 필터 → appCx 점(핀과 같은 목록)
   └ useFitAreas: 영역이 있는 단지 → 원천·신호등별 id 목록(areaGroups) → FitAreaLayer setFilter(채우기·선·받침·강조·마우스)
   └ 나머지 → 핀(app-cx setData)
```

신호등이 바뀌면 영역 원천 자료는 그대로 두고 filter만 바꾼다(setData 0회, tests/p50-area-layers). filter 계산은 단지 900곳에서 50ms 안.

## 누르기(D-4)

`map/pick.ts` `PICK_ORDER.area = -1` — 단지 영역이 사업·규제 구역보다 먼저이고, 겹쳐도 선택 목록 없이 그 단지(focusComplex `from: 'map-area'`). 기호 배지도 같은 함수.

## D145 규제 구역

노랑 #fab219 ↔ 규제 빗금 #eda100 ΔE2000 4.51(< 15) → 규제 채우기 끔, 테두리 #b07a00(노랑과 18.4)만. 범례 견본도 테두리만.

## 성능(AREA_P50.md)

이동 프레임 p95(5초 왕복, 은마 일대): 줌 15 핀만 16.8ms → 영역 16.8ms · 줌 17 16.8 → 16.8(헤드리스 Chrome, 화면 주사율에 묶인 참고값). 기준값은 같은 빌드의 색 기준 '건물 나이'(핀만).
영역 파일은 줌 15에 처음 들어갈 때 한 번(complex-footprints gzip 109.9KB · complex-parcels 75.2KB), 첫 화면 요청 0.
