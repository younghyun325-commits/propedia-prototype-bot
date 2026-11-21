# P39 동 조사(고치기 전, 9650ef3 기준)

P39 B. 대시보드(`/`)와 옛 S13(`/analyze/map`)은 같은 지도 코드(S13MapPage·MapScreen·MapView)를 쓴다. 고치기 전 상태를 적는다.

## 1. 지금 동이 정해지는 길

| 길 | 코드 | 결과 |
|---|---|---|
| 기본 동(들어올 때) | pages/analyze/S13MapPage.tsx `bjd = valid(storedBjd) ?? firstSortedDong(cur, rv)` | 주소 `?bjd` → 저장된 동(store `map.bjd`, persist) → S12 맨 위 동(S12와 같은 정렬·필터). **대시보드도 늘 동 하나**(구 전체 상태 없음). 시나리오 1은 강남자곡힐스테이트 즐겨찾기 때문에 자곡동, 빈 상태는 S12 정렬 1등 동 |
| 주소 | `?bjd=<10자리>`(lib/s13Model `bjdFromSearch`, 들어올 때 한 번 store에) | 그 뒤 S13MapPage가 동이 바뀔 때마다 `history.replaceState`로 `bjd`를 다시 씀(push 없음 — 뒤로 가기로 동이 바뀌지 않음) |
| 동 칩(지도 위 14개) | features/map/MapScreen.tsx `DongChips` → appLayer `setBjd` → store `map.bjd` | 동 바꾸기 |
| 관심 동을 바꿈 | S13MapPage `interestKey` 효과 | 지금 동이 관심 동 밖이면 관심 동 첫 곳으로 |
| 검색으로 단지 고르기(Ctrl K) | components/MapLink.tsx `set('map', { bjd })` + `sel=cx:` | 그 단지의 동으로 |
| S12 동 행·단지 "지도에서 보기" | S12RegionsPage `set('map', { bjd })` | 그 동으로(숨긴 화면 — 대시보드에서는 안 보임) |
| 즐겨찾기 탭(옛 S13) | S13Favorites `goToFavorite` → `setBjd` | 다른 동이면 묻지 않고 그 동으로 |
| 필지 조회 동 밖 | parcel/useParcelLookup `switchDongAndRetry` → `app.setBjd` | "○○동으로 바꾸기" 버튼 |
| 사업 고르기 | 동을 바꾸지 않음. 단, 동 모드에서는 **다른 동 사업 도형이 지도에서 빠져** 누를 수 없음(MapView `propediaF`) | — |
| 3D 켤 때 | 동을 바꾸지 않음. `can3d(av, bjd, webgl2)`가 고른 동 파일이 목록에 있을 때만 버튼을 보임 | — |

화면 메모리: features/map/state/appLayer.ts `bjd`(MapView·범례·레이어 패널·필지 조회·3D가 읽음). 저장: store `map.bjd`(persist v4~). 주소: `bjd`.
→ 세 곳에 흩어져 있다(P39 C-1에서 `mapScope` 하나로 합침 — appLayer `bjd`가 그 값이고 대시보드는 store `map.bjd`·S12 1등 동을 쓰지 않음).

## 2. 동 강조·'이 동' 패널·인접 동

| 기능 | 켜지는 조건 | 코드 |
|---|---|---|
| 동 흐림 덮개(구 bbox + 5km, 동 구멍) + 동 외곽선 | `bjd`가 있고 경계 자료를 받았을 때 | MapView `focus`(map/focus.ts `buildFocusMask`) |
| 다른 동 도형 빼기(사업·영향권·규제·필지·단지 신고 도형) | 같음 | MapView `propediaF`·`apartments` |
| 점(학교·역·정류장·편의시설) 동 + 100m만 | 같음 | `focusPoints` |
| 이동 범위 동 bbox + 500m | 같음(없으면 강남구 + 2km) | `maxBoundsFor` / `padBounds` |
| 단지 핀 | 그 동 단지만(`appCxFeatures(points, bjd, …)`) | map/fitPins.ts |
| '이 동' 탭 | 옛 S13만(대시보드 P38은 탭 없음 — 사업·고시/레이어) | S13MapPage `DongPanel` → appLayer `dongPanel` |
| 인접 동 | 3D 건물 파일(고른 동 + 경계 5m 안 동), 조건 넓혀 보기 | public/data/gangnam/bjd-adjacency.json, three/loader.ts `wantedDongs` |

## 3. 동이 없는 상태(`bjd = null`)를 견디는가

- MapView: 견딤. 덮개 없음·도형 필터 없음·이동 범위 강남구 + 2km·첫 화면 강남구 전체 맞춤(원본 지도 동작). 다만 동 → 없음으로 바뀔 때 구 전체로 다시 맞추는 효과가 없다(동이 생길 때만 맞춤).
- 3D: `wantedDongs(null)` = [] → 건물 파일 요청 0. 그런데 `can3d(av, null, true)`는 목록에 동이 하나라도 있으면 참이라 **구 전체에서 3D 버튼이 보이고 켤 수 있다**(건물은 안 그려짐). P39에서 막는다.
- 필지 조회: `bjd`가 없으면 동 밖 판정을 하지 않고 바로 조회(강남구 밖 좌표는 서버 함수가 outside).
- 범례·'이 동' 수: S13MapPage가 `bjd`가 없으면 화면을 그리지 않는다(`if (!… || !bjd) return LoadingNote`). P39에서 대시보드는 `bjd` 없이 그린다.

## 4. 동 경계 자료

| 항목 | 값 |
|---|---|
| 파일 | public/data/map/base/bjd.geojson(지도 스냅샷, map:export가 원본 지도에서 받음) · base/gangnam.geojson(구 경계) |
| 출처 | 브이월드 2D 데이터 `lt_c_ademd_info`(국토교통부), 파일 머리 `source: "브이월드 2D 데이터 (국토교통부)"` |
| 권리 | 공공누리 1유형(출처표시) — docs/map-inventory.md 4절 표. 좌표는 2D 데이터 경계(지오코더 아님) |
| 크기 | 94,344B(gzip 약 21.8KB), MultiPolygon 14개, SNAPSHOT.json sha256 기록 |
| 대표점 | map/geo.ts `labelPoint` — 도형 **안쪽** 점(geo.test가 14개 동 모두 안쪽인지 검사). 동 이름 라벨이 이미 쓴다 |

강남구 법정동 14개(코드 순): 역삼동 1168010100 · 개포동 10300 · 청담동 10400 · 삼성동 10500 · 대치동 10600 · 신사동 10700 · 논현동 10800 · 압구정동 11000 · 세곡동 11100 · 자곡동 11200 · 율현동 11300 · 일원동 11400 · 수서동 11500 · 도곡동 11800.
대시보드·TERMS 표기는 자료 이름 그대로("역삼동"), 구는 "강남구 전체".

## 5. 동 코드가 없는 단지

- 아파트 complexes.json 713곳: bjd_code 없음·14개 동 밖 **0곳**(대표 PNU 없음 1곳 — 디아크리온강남, 동 코드는 있음).
- 오피스텔 officetels-complexes.json 218곳: 0곳.
- 신호등 판정(fit.ts `classifyAll`)의 `meta[id].bjd`는 이 bjd_code를 그대로 쓴다. 위치 없는 단지(지도 핀 없음)는 동 코드가 있으므로 동별 수에 들어간다.
- 처리: 동 코드가 14개 동 밖이거나 비면 `unknown`으로 따로 센다(지금 0이라 줄이 보이지 않음, P39 D-1).
