# P51 공식 참고 WMS 3종(용도지역·지구단위계획구역·지적도)

기준: `docs/plan/V5_1_PLAN.md`, 결정 D149~D154(`docs/review/DECISIONS.md`), 조사 `docs/plan/P51-wms-survey.md`, 화면 검사 `docs/review/WMS_P51.md`.

**상태: 코드·테스트는 들어갔고 운영은 '준비 중'(FEATURES.wmsLayers false).** 까닭: 브이월드 WMS가 CORS 헤더를 보내지 않아 브라우저 지도가 그림을 쓸 수 없고, 운영 주소가 키 서비스 URL에 없다(조사 3·4절).

## 레이어 표

| id | 이름 | WMS 레이어 | 보이는 줌(D151) | 기본 투명도(D152) |
|---|---|---|---:|---:|
| ref-zoning | 용도지역 | lt_c_uq111 | 13 | 0.5 |
| ref-district | 지구단위계획구역 | lt_c_upisuq161 | 14 | 0.7 |
| ref-cadastral | 지적도 | lp_pa_cbnd_bubun | 16 | 0.8 |

한 곳: `src/features/map/map/wmsLayers.ts`(이름·줌·투명도·주소·준비 판정). 줌·투명도는 화면 상수 — `mapStyles.ts`가 MCP 묶음에 들어가 묶음 해시가 바뀌므로 여기 둔다.

## 흐름

- 키: 배경 지도와 같은 `/api/map-config`의 WMTS 키(D150 — 키 시험에서 그대로 됨). 번들에 없음.
- 준비 판정: `applyWmsSwitch(manifest, key)`(api/map.ts) — 스위치 켬 + 키 있음 → ready, 아니면 '준비 중'(끔/키 없음 문구).
- 층: 배경 지도 바로 뒤에 raster 소스(`{bbox-epsg-3857}`, tileSize 256) → 덮개·사업·규제·P50 단지 영역이 그 위. 레이어를 켰을 때만 그림을 요청.
- 레이어 탭: 투명도 칸(100% = 기본 투명도), 줌이 모자라면 "지도를 조금 더 확대하면 보여요"(P29 ZoomHint), 한 줄 설명, 출처 "국토교통부 브이월드 · 색은 브이월드 지도 그대로예요". 용도지역은 P33 색인을 연다.
- 실패(D153): 그 레이어 그림이 연속 5장(배경 지도와 같은 상수) 실패하면 그 층만 숨기고 줄에 "지금 불러올 수 없어요 [다시 시도]". 셈은 지도를 만들 때부터(`onError` — 주소 layers=로 켜 두면 첫 그림이 load 전에 실패할 수 있음). 다시 시도 = 주소에 `_r=n`을 붙여 다시 받음.
- 자동 켜기(D154): P48 목록(`OFFICIAL_REF_AUTO`)에 이미 있어 ready면 단지 선택 때 켜지고 해제하면 되돌린다. 자동으로 켠 것은 주소에 안 넣음. 서울플랜+·의제처리구역은 H-06으로 계속 '준비 중'.
- 화면 검사 빌드(`.env.review` VITE_WMS_REVIEW=1): 스위치를 켜고 키가 없으면 자리표 키. review 실행기가 브이월드 WMS 요청을 가짜 그림(CORS 헤더 포함)으로 바꾼다(브이월드에 닿지 않음). 운영 빌드에는 자리표·진단 이름이 없다(check:dist).
- `npm run basemap:check -- <주소>`: WMS 단계(레이어마다 그림 1장, 도메인 = 그 주소) — 통과 / 키 없음 / 도메인 미등록 / 형식 이상 / 레이어 이름 틀림 + CORS 헤더 유무.

## 켜려면(영현)

1. 브이월드 인증키 관리 → 배경 지도 키의 서비스 URL에 운영 주소 추가.
2. CORS 해결 방법 결정(프록시 또는 브이월드 쪽) — 브라우저 직접 방식은 지금 불가.
3. 둘 다 되면 `src/config/features.ts` `wmsLayers: true` → `npm run basemap:check -- https://propedia-prototype-mcp.vercel.app`의 WMS 단계가 "통과 · CORS *"인지 확인.
