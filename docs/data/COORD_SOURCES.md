# 단지 좌표 출처 (P0-1, D332)

허용 목록: [data-src/coord-sources.yaml](../../data-src/coord-sources.yaml). 검사: tests/pivot/coord-sources.test.ts(목록 밖 출처가 있으면 단지 id를 내고 실패).

## 지금 자료의 출처 (2026-12-01, complex-points.json = complex-master.json `center`)

| 출처 값 | 뜻 | 단지 수 |
|---|---|---|
| `map_origin` | 원본 지도 단지 대표점(필지 경계 대표점·원자료 좌표, P13) | 628 |
| `gis_center` | GIS건물통합정보 건물 중심점(P5.2) | 234 |
| (없음) | 위치 없음 — 역 목록·로드뷰·지도 점 모두 없음 | 69 |
| 합계 | | 931 |

- 출처를 알 수 없는 점: **0곳**. 허용 목록 밖 출처: **0곳**.
- 쓰는 곳: 앱 지도 점(같은 joinComplexes 계산, complex-points.json과 같음 — P50 D146), 단지 마스터 `center`(로드뷰 링크·상세 미니 지도), 역 목록(build:stations-near가 complex-points.json을 읽음).
- 지오코더 결과는 목록에 넣지 않는다(브이월드 지오코더 저장 금지 조건, P5.2).
- 목록의 `area_center`(2D 단지 영역 중심)·`kapt`·`official`은 지금 단지 좌표로 쓰는 곳이 없다(`used: false`). 쓰기 시작하면 `used: true`로 바꾸고 이 표를 고친다.
