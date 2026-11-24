# 지도 대시보드 이식 조사 (P13 B)

- 원본: `../propedia-pretotype-main` (ORIGIN), 커밋 `8ae7582890164f93253acbe2acf9660a04328fee` (2026-11-11), 지도 화면은 `web/`
- 조사일: 2026-11-15. 원본은 읽기만 했다(작업 시작 `git status --porcelain` 출력 없음). 키 값은 적지 않는다.

## 1. 기술 스택

| 항목                  | 지도(web/package.json)               | 이 앱(package.json)                      | 차이·방침                                                   |
| --------------------- | ------------------------------------ | ---------------------------------------- | ----------------------------------------------------------- |
| react / react-dom     | ^19.3.1                              | 18.3.1                                   | 이 앱 18 유지(2절: 19 전용 기능 0곳)                        |
| @types/react(-dom)    | ^19.3.0                              | 18.3.31 / 18.3.7                         | 18 유지                                                     |
| Tailwind              | v4 (^4.3.5, `@tailwindcss/vite`)     | 3.4.19 (PostCSS)                         | v4 `@theme` 토큰 → tailwind.config.js 색(CSS 변수, `.map-scope`) |
| zustand               | ^5.1.0                               | 5.1.0                                    | 같음                                                        |
| @tanstack/react-query | ^5.107.1                             | 없음                                     | 5.107.1 추가(피어 react ^18 \|\| ^19)                       |
| maplibre-gl           | ^6.17.0                              | 없음                                     | 6.17.0 추가                                                 |
| react-map-gl          | ^8.1.3                               | 없음                                     | 8.1.3 추가(피어 react >=16.3)                               |
| d3-scale / d3-shape   | ^4.0.3 / ^3.2.1                      | 없음                                     | 같은 버전 추가(+ @types 4.0.9 / 3.2.0)                      |
| lucide-react          | ^1.70.0                              | 없음                                     | 1.70.0 추가(피어 react ^18 포함)                            |
| TypeScript            | ~7.0.2                               | 6.0.3                                    | 이 앱 6.0.3 유지                                            |
| Vite                  | ^8.3.6                               | 8.3.8                                    | 같은 주 버전                                                |
| 테스트                | vitest ^5.1.0 (environment node)     | vitest 5.1.0 (jsdom) + Testing Library   | 이 앱 설정으로 실행                                         |
| 린터                  | oxlint ^1.90.0                       | ESLint 10 + typescript-eslint + react-hooks 7 | ESLint 유지, 옮긴 코드에 맞는 규칙 완화는 `src/features/map/**`에만 |
| TS 설정               | strict 없음, noUncheckedIndexedAccess 없음 | strict + noUncheckedIndexedAccess   | 옮긴 코드를 이 앱 설정에 맞게 고침                          |

## 2. React 19 전용 기능

`web/src` 전체 검색(2026-11-15):

| 찾은 것                                        | 결과                                                                                               |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `use(`                                         | 0                                                                                                  |
| `useActionState`·`useOptimistic`·`useFormStatus` | 0                                                                                                |
| forwardRef 없이 `ref`를 prop으로 받는 컴포넌트 | **1개·2곳**: `ui/GlassPanel.tsx`(`...rest`로 ref를 받아 넘김) ← `inspector/Inspector.tsx:343`, `ui/EvidenceModal.tsx:166`. (`map/MapView.tsx:180`의 `ref`는 buildStyle 함수 매개변수 이름이라 해당 없음.) 처음 검색에서 놓쳤고 이식 중 찾음 → GlassPanel을 forwardRef로 고침 |
| Provider 없는 `<Context>`                      | 0 (createContext 자체가 없음)                                                                      |
| 문서 메타데이터 태그(`<title>`·`<meta>`·`<link>`) | 0 (`inspector/AptChart.tsx:83·102`의 `<title>`은 SVG 툴팁 요소라 React 18에서도 같음)            |

→ **2곳(5곳 이하)**: 지도 코드를 React 18에 맞춘다(GlassPanel forwardRef). 이 앱은 올리지 않는다.

## 3. 서버 의존 (web/src가 부르는 경로)

(가) 빌드 때 정해짐 → 정적 JSON / (나) 기준일(as_of)마다 바뀜 → 오늘 기준 하나 / (다) 실시간 외부 호출 → P14

| 경로                                         | 쓰는 곳                              | 분류 | 응답 수(오늘 기준)                    | 이 앱에서                                          |
| -------------------------------------------- | ------------------------------------ | ---- | ------------------------------------- | -------------------------------------------------- |
| `/api/v1/map/config`                         | map/basemaps·MapView(배경 키)        | 키   | 1                                     | **저장 안 함.** 개발 서버 미들웨어 `/api/map-config` |
| `/api/v1/map/manifest`                       | 레이어 패널·상태                     | (가) | 1                                     | `data/map/manifest.json`                           |
| `/api/v1/map/notices?as_of=`                 | 고시 칩·규제 효력                    | (나) | 1                                     | `notices.json`                                     |
| `/api/v1/map/projects?as_of=`                | 사업 목록·호버                       | (나) | 1 (사업 2개)                          | `projects.json`                                    |
| `/api/v1/map/feature/project/{id}`           | 인스펙터                             | (나) | 2 (1, 2)                              | `feature/project/{id}.json`                        |
| `/api/v1/map/feature/regulation/{doc}`       | 인스펙터                             | (나) | 5 (D5·D6·D7·D8·D10)                   | `feature/regulation/{id}.json`                     |
| `/api/v1/map/feature/apartment/{id}`         | 인스펙터                             | (나) | 685                                   | `feature/apartment/{id}.json`                      |
| `/api/v1/map/feature/parcel/{사업:PNU}`      | 사업 필지 인스펙터                   | (다) | (19, 실시간 토지 정보와 섞임)         | P14. "필지 정보는 다음 업데이트에서" 문구          |
| `/api/v1/map/parcel-at`·`/api/v1/map/parcel` | 빈 곳 클릭 필지 조회                 | (다) | —                                     | P14. 같은 문구                                     |
| `/api/v1/map/wms/{layer}/{z}/{x}/{y}.png`    | 참고 WMS 3종(용도지역·지구단위·지적도) | (다) | —                                   | 서버 프록시가 없어 '준비 중'으로 끔                |
| `/api/v1/apartments/{id}/trades?band=`       | 단지 실거래 차트                     | (나) | 685단지 × 면적대(최대 5) = 1,4xx      | 단지마다 `apartments/{id}.json`(면적대 묶음)       |
| `/api/v1/apartments/{id}`                    | (web/src는 부르지 않음, feature가 같은 내용) | (나) | —                              | 저장 안 함(feature/apartment와 중복)               |
| `/api/v1/feed?limit=50&as_of=`               | 고시 피드 탭                         | (나) | 1                                     | `feed.json` → '고시' 탭                            |
| `/api/v1/timeline`                           | 타임라인                             | (가) | 1                                     | 저장 안 함(D-5, 타임라인 뺌)                       |
| `/api/v1/health`                             | 상태 탭·상단 바                      | (가) | 1                                     | `health.json`(keys·key_notes 지움) → /dev/map-status |
| `/data/base/bjd.geojson`·`gangnam.geojson`   | 경계                                 | (가) | 2                                     | `data/map/base/`                                   |
| `/data/layers/*`                             | 레이어                               | (가) | 18                                    | `data/map/layers/`(4절 허용분)                     |
| `/pages/...`(원문 쪽 이미지, 응답 안 링크)   | 근거 모달                            | —    | 31개 링크                             | null로 바꾸고 "원문 이미지는 이 앱에 없음" — (P45) 고시·공고는 /data/pages/로 되살림(가리키는 22쪽, 스냅샷은 그대로) |
| `https://api.vworld.kr/req/wmts/...`         | 배경 타일(브라우저 직접)             | (다) | —                                     | 그대로(키는 실행 중 받음). 사용자 입력은 안 실림   |

## 4. 데이터 파일 출처와 이용 조건

크기 = 원본 바이트 / gzip. 출처·조건은 manifest(`source`·`license`·`as_of`)와 원본 README "데이터·라이선스", pipeline 스크립트로 확인.

| 파일                         | 크기(B / gzip)      | 도형                 | 출처·이용 조건                                                                                    | 좌표 출처                                         | 가져옴 |
| ---------------------------- | ------------------- | -------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------ |
| base/bjd.geojson             | 94,344 / 22,018     | MultiPolygon 14      | 브이월드 2D 데이터 `lt_c_ademd_info`(국토교통부), 공공누리 1유형(출처표시)                         | 2D 데이터 경계(지오코더 아님)                     | 예     |
| base/gangnam.geojson         | 31,848 / 8,886      | MultiPolygon 1       | 브이월드 2D 데이터 `lt_c_adsigg_info`, 공공누리 1유형                                             | 같음                                              | 예     |
| layers/apartments.geojson    | 634,652 / 98,676    | Polygon 685          | 국토교통부 아파트 매매 실거래가(이용허락범위 제한 없음) + 필지 경계 브이월드 `LP_PA_CBND_BUBUN`(공공누리 1유형) | 실거래 지번 필지 경계 합집합, 대표점 `lat`·`lon` = 경계 representative_point(pipeline/build_trade_complexes.py:155-161) | 예 |
| layers/propedia_projects     | 1,640 / 830         | 2                    | 고시 도면 × 연속지적도 판독(사람 확인 전), 공공저작물 + 공공누리 1유형                            | 필지 경계                                         | 예     |
| layers/propedia_impact       | 8,776 / 2,665       | 4                    | 사업 구역 버퍼(EPSG:5186), 같음                                                                   | 계산                                              | 예     |
| layers/propedia_parcels      | 15,027 / 1,992      | 19                   | project_parcels + 브이월드 2D 데이터, 같음                                                        | 필지 경계                                         | 예     |
| layers/propedia_regulations  | 1,116 / 653         | 1                    | 고시 도면 × 연속지적도 판독(D10), 같음                                                            | 필지 경계                                         | 예     |
| layers/ref_seoulplan         | 160,100 / 30,736    | 109                  | 서울 열린데이터광장 OA-22712, **공공누리 4유형(비상업·변경금지)**                                 | 원자료(EPSG:5174 → 4326 변환만)                   | 예(참고·비상업 배지 유지, HUMAN_TODO) |
| layers/ref_uije              | 308,402 / 74,921    | 75                   | 공공데이터포털 15082965 의제처리구역, **공공누리 4유형**                                          | 원자료                                            | 예(같음) |
| layers/schools               | 31,964 / 3,562      | Point 79             | 전국초중등학교위치표준데이터 15021148, 이용허락범위 제한 없음(원본 사람 확인 2026-11-11)          | 원자료 좌표                                       | 예     |
| layers/stations              | 11,915 / 1,823      | Point 31             | 서울시 역사마스터 OA-21232, 공공누리 1유형                                                        | 원자료 좌표                                       | 예     |
| layers/bus_stops             | 347,575 / 35,743    | Point 609            | 서울시 정류장마스터 OA-21231, 공공누리 1유형                                                      | 원자료 좌표                                       | 예     |
| layers/bus_routes.json       | 62,028 / 6,950      | (노선 288, 도형 없음) | OA-21230·OA-21233, 공공누리 1유형                                                                | —                                                 | 예     |
| layers/pois_*.geojson (6종)  | 4,453,146 / 440,466 | Point 9,895          | 소상공인시장진흥공단 상가(상권)정보 15012005, 이용허락범위 제한 없음                              | 원자료 좌표                                       | 예     |
| layers/manifest.json         | 11,735 / 3,345      | —                    | 원본 빌드 기록                                                                                    | —                                                 | 아니요(API manifest를 대신 씀) |

- **브이월드 지오코더 좌표**: 원본은 P13에서 지오코더 좌표를 필지 경계 중심점으로 바꿨다(`pipeline/fetch_land.py` 머리말 "지오코더는 부르지 않는다",
  `seed/project_coords.csv` `coord_source` = `vworld-2d:LP_PA_CBND_BUBUN representative_point`). 가져오는 파일·응답에 지오코더 좌표 필드는 없다.
  추출 스크립트가 응답 안 `coord_source`·문자열에 `geocod`·`getcoord`가 있으면 실패하게 했다. (원본 README "알려진 한계"의 "좌표는 P10부터 지오코더"는
  P13 이전 문장이라 코드와 다르다.)
- 아파트 단지 좌표(`apartments` 레이어·feature/apartment `lat`·`lon`): 실거래 신고 지번의 필지 경계(2D 데이터) 대표점. 지오코더 아님 → 허용.
- 사업 필지 인스펙터(feature/parcel)는 실시간 토지 정보(브이월드 토지 3종)를 섞어 내므로 (다)로 두고 가져오지 않는다.

## 5. 화면 구조 (web/src/app/App.tsx)

- 지도 화면 전체 + 위에 뜬 글래스 패널. 간격 12px.
- 상단 바 56px(`TopBar`): 로고 · 작업 탭(강남구/사업) · 검색 버튼(Ctrl K) · 서울·구 고시 칩(최대 3개, 누르면 원문 근거) · 기준일 표시 · 설정 메뉴(투명도 줄이기, 단축키 도움말, 옛 화면 index.html·docs.html 링크).
- 좌측 패널 320px(`LeftPanel`): 탭 레이어(LayersTab: 그룹별 켜기·투명도·겹침 보기·편의시설 하위 분류) / 사업(ProjectsTab: 사업 카드·단계·기한) / 고시 피드(FeedTab) / 상태(StatusTab: 빌드·키 상태·커버리지).
- 인스펙터 400px(`Inspector`): 사업·규제·사업 필지·필지 조회·단지(ApartmentView: 면적대 칩·실거래 차트 AptChart·최근 거래)·생활 인프라(PoiView), 근거 모달(EvidenceModal).
- 타임라인 44px 접힘 / 200px 펼침(`Timeline`, d3-scale).
- 반응형 3단계(`ui/useViewport.ts`, html[data-viewport]): wide ≥ 1280 기본 / mid 1024~1279 좌측 접힘(아이콘 줄 52px, `IconRail`)·인스펙터 지도 위 겹침 / narrow < 1024 보기 전용 안내 + 하단 시트(`BottomSheet`, 탭 정보·레이어·…).
- 지도(`map/MapView.tsx`): 배경 WMTS 4종, 강남구 밖 흰 덮개(0.55), 법정동 경계·이름(HTML 마커), Propedia 레이어 4종, 참고 레이어, 단지, 생활 인프라(칩 아이콘·클러스터), 콜아웃, 커서 위치 줄, 출처.
- URL 값(`state/url.ts`): `layers`(켠 레이어), `op`(투명도), `base`(배경), `ov`(겹침 보기), `sel`(선택 도형), `tab`(좌측 탭), `c`·`z`(카메라), `poi`(편의시설 분류), `route`(버스 노선), `r`(반경), `t`(기준일).

## 6. 배경 지도 키 방식

- 브라우저 코드·빌드(public/map)에 키를 넣지 않고, 실행 중 `GET /api/v1/map/config`(FastAPI, `Cache-Control: no-store`)가
  `{"basemap": {"key": <브라우저용 키 또는 null>, "configured": bool}}`를 준다(`core/map.py map_config`, 환경 변수 `VITE_VWORLD_KEY`만 읽고 서버 키로 대신하지 않음).
- 키는 타일 주소 `https://api.vworld.kr/req/wmts/1.0.0/{key}/{layer}/{z}/{y}/{x}.{ext}`에 실려 브라우저에 보이므로 브이월드 "서비스 URL" 제한에 기댄다.
- 개발 포트 3000 고정(vite.config.ts `strictPort`): 브이월드 개발 키의 서비스 URL이 `localhost:3000`으로 등록돼 있어 다른 포트로 넘어가면 타일이 막힌다.
- 키가 없으면 배경 없이 경계·레이어만 그린다(MapControls "배경지도 키 없음").

## 7. 이식 판정

- 기준(계획서 2장 "되돌아갈 조건"): 지도를 그리는 데 실시간 API가 5개를 넘게 필요한가, 정적으로 바꿀 수 없는 DB 의존이 있는가.
- 지도를 **그리는 데** 필요한 실시간 호출: 배경 WMTS 타일(외부) + 키 설정(개발 미들웨어) = **2개**. 참고 WMS 3종·필지 조회 2종은 클릭·선택 기능이라
  그리기에 필요하지 않다(P14로 미룸).
- DB(propedia.db·market.db) 의존: manifest·notices·projects·feature·feed·health·trades 모두 읽기 전용 조회이고 `as_of`만 입력이라 **오늘 기준으로 정적 추출 가능**.
  기준일을 바꾸는 타임라인만 정적화하지 않는다(D-5).
- **판정: 되돌아갈 조건에 걸리지 않음 → C 이후 진행.**

## 8. 필지 조회 조사 (P14 B-1, 2026-11-16)

원본 `api/index.py` → `core/map.py`(`parcel_at`·`parcel_by_pnu`·`_assemble`·`feature_parcel`) → `core/live/vworld.py`(외부 호출) + `core/lookup.py`
(`lookup_pnu`·`fill_layers`, DB·빌드 캐시) + `core/refzones.py`(참고 구역). 원본은 읽기만 했다(시작·끝 `git status --porcelain` 출력 없음).

### 8-1. 입력

| 경로                                        | 입력                               | 검사(원본)                                                         |
| ------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------ |
| `GET /api/v1/map/parcel-at?lat=&lon=`       | 지도에서 누른 좌표                 | `in_click_range`(위도 37.40~37.60·경도 126.90~127.25) 밖이면 400  |
| `GET /api/v1/map/parcel?pnu=`               | PNU 19자리(URL `sel=parcel:` 복원) | 19자리 숫자가 아니면 400                                           |
| `GET /api/v1/map/feature/parcel/{사업:PNU}` | 사업 필지 인스펙터                 | 마지막 `:` 뒤 19자리. 실시간 실패면 경계 없이 조립 + boundary_note |

### 8-2. 응답 필드별 출처(`web/src/api/parcel.ts` `ParcelAt`과 대조)

| 필드                                       | 출처                                                                         | 분류                  | 이 앱(P14)                                                         |
| ------------------------------------------ | ---------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------ |
| status·message                             | 연속지적도 응답 상태(OK·NOT_FOUND·오류·시간 초과) + 허용 법정동 판정         | 외부 실시간           | 서버 함수                                                          |
| pnu·jibun_address                          | 2D 데이터 `LP_PA_CBND_BUBUN` GetFeature `properties.pnu·addr`                | 외부 실시간           | 서버 함수                                                          |
| boundary                                   | 같은 응답 `geometry`(MultiPolygon)                                           | 외부 실시간           | 서버 함수                                                          |
| centroid                                   | boundary 가장 넓은 면의 면적 중심(면 밖이면 누른 점), `core/geo.centroid`    | 계산(외부 값)         | 서버 함수(같은 계산을 옮김)                                        |
| land.zones                                 | 국가중점 `getLandUseAttr` `prposAreaDstrcCodeNm`·`cnflcAtNm`·`registDt`      | 외부 실시간           | 서버 함수                                                          |
| land.jimok·area_m2·land_use_zone(2)·use_situation·road_side·terrain | `getLandCharacteristics`(올해 → 없으면 작년)  | 외부 실시간           | 서버 함수                                                          |
| land.official_price                        | `getIndvdLandPriceAttr`(올해 → 없으면 작년)                                  | 외부 실시간           | 서버 함수                                                          |
| land(빌드 캐시)                            | `seed/land_cache.json` → DB `land_cache`(28필지, 실시간보다 먼저)            | 빌드 캐시             | 쓰지 않음(늘 실시간, 8-5)                                          |
| land.location                              | 필지 경계 중심점(지도 클릭). 중심점이 없으면 지오코더(getcoord)              | 계산 / 외부(지오코더) | 경계 중심점만. 지오코더는 부르지 않음                              |
| as_of                                      | DB meta `as_of`(고시 자료 기준일)                                            | 원본 DB               | parcel-context.json `as_of`                                        |
| layer_counts·layer_items                   | DB `applicability_rules` 범위(SIDO·SGG·BJD·PARCEL) → 층                      | 원본 DB               | parcel-context.json `dongs[bjd].layer_items` + 필지 층             |
| dong_projects                              | DB `projects`(같은 법정동, 포함·주변 사업 제외)                              | 원본 DB               | parcel-context.json `dongs[bjd].dong_projects`                     |
| included_projects·project_banner           | DB `project_parcels`(verified·basis) + 검수 결정 + `review_queue`            | 원본 DB               | parcel-context.json `parcels[pnu].included_projects`(원본 판정·문구) |
| nearby_projects·nearby_note                | DB `projects.lat·lon·coord_source`, 하버사인 500m, 파이썬 `round`            | 원본 DB + 계산        | 브라우저 계산(parcel-context.json `projects[].center`)             |
| land_use_documented                        | DB `projects.land_use`(포함 사업)                                            | 원본 DB               | parcel-context.json `parcels[pnu]`                                 |
| building·building_note                     | DB `buildings` ← `seed/buildings.json`(건축HUB 표제부, 빌드 때 28필지)       | **빌드 캐시**         | parcel-context.json `parcels[pnu].building`(map:export에 추가)     |
| ref_zones                                  | `public/data/layers/ref_seoulplan·ref_uije.geojson` 점 판정                  | 정적 파일             | 브라우저 계산(같은 파일, 첫 조회 때 받음)                          |
| evidence                                   | 위 출처를 (문서·쪽·근거 문장)으로 한 번씩 + DB `documents` 제목·고시 번호    | 원본 DB               | 브라우저 계산(parcel-context.json `documents`)                     |
| disclaimer                                 | 상수(`core/lookup.DISCLAIMER`)                                               | 상수                  | parcel-context.json                                                |
| coord_source·dong_name·addr_id·source      | 정규화 결과·필지 자료 출처                                                   | 계산 / 원본 DB        | 계산, addr_id는 늘 null(시연 주소 없음)                            |

### 8-3. 외부 호출(원본 `core/live/vworld.py`, 키는 응답·로그·오류 문구에 넣지 않음)

| 호출                   | URL                                             | 파라미터(이름만)                                                                                                                                                                         | 해석                                                                                                                       |
| ---------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 연속지적도(점·PNU)     | `https://api.vworld.kr/req/data`                | service·request(GetFeature)·version·data(LP_PA_CBND_BUBUN)·crs(EPSG:4326)·format·size·page·geometry·attribute·key·domain·geomFilter(`POINT(lon lat)`) 또는 attrFilter(`pnu:=:{PNU}`) | `response.status` OK·NOT_FOUND·그 밖(오류 코드). pnu 19자리 feature 첫 번째. 법정동이 강남구 14개 밖이면 outside        |
| 토지이용계획           | `https://api.vworld.kr/ned/data/getLandUseAttr` | key·domain·format·pnu·numOfRows(1000)·pageNo                                                                                                                                             | 최상위 키 아래 `resultCode`(OK·INFO-000·0 정상, NODATA_ERROR·INFO-200 = 0건, 그 밖 오류)·`field`(객체면 목록). 중복 제거 |
| 토지특성               | `.../getLandCharacteristics`                    | key·domain·format·pnu·stdrYear·numOfRows(10)·pageNo                                                                                                                                     | 같은 해석, 올해 0건이면 작년 한 번 더. `prposArea2Nm` '지정되지않음'은 null                                               |
| 개별공시지가           | `.../getIndvdLandPriceAttr`                     | 같음                                                                                                                                                                                     | 같은 해석, `pblntfPclnd`(원/㎡)·`stdrYear`·`pblntfDe`                                                                     |
| (부르지 않음) 지오코더 | `https://api.vworld.kr/req/address`(getcoord)   | —                                                                                                                                                                                        | 원본은 중심점이 없을 때만. 이 앱은 저장 금지 조건(CLAUDE.md 4-2) 때문에 부르지 않는다                                     |

- 시간 제한: 요청 하나 4초·재시도 1회(`core/live/http.py`). 실패 메시지는 오류 종류만(`HTTP 500`·`TimeoutError`). 'Timeout'이 들어 있으면 timeout.
- 키: `VWORLD_API_KEY`(서버 전용), `domain` = `VWORLD_DOMAIN`(없으면 `https://propedia-prototype.vercel.app`). 도로명주소 키(JUSO)는 필지 조회에 쓰지 않는다.
- 원본 메모리 캐시: 토지 정보만 1시간(`_land_cache`), 필지 점 조회는 캐시 없음.

### 8-4. 원본 테스트 픽스처(`tests/fixtures/vworld/`)

`parcel_at_1168010100108230000.json`(역삼동 823)·`parcel_at_daecheong.json`(일원동 629-8)·`parcel_at_outside.json`(서초구)·`parcel_at_notfound.json`,
`getLandUseAttr_{1168011000105270000,1168011400106190000,nodata,wrongkey}.json`·`getLandCharacteristics_{…527…,…619…,nodata}.json`·
`getIndvdLandPriceAttr_{…527…,…619…}.json` → 이 앱 `tests/fixtures/vworld/`로 복사(키·도메인 값 없음, 테스트). 지오코더·주소 검색 표본
(`getcoord_*`·`search_road_*`)은 쓰지 않아 복사하지 않았다.

### 8-5. 이 앱으로 옮기며 달라진 점

- 서버 함수(`api/parcel-at.ts`, 개발은 같은 처리의 Vite 미들웨어)는 외부 실시간 필드만 준다(status·message·pnu·jibun_address·boundary·centroid·land·as_of·source).
  나머지는 브라우저가 정적 자료로 채운다(`src/features/map/parcel/compose.ts`). 서버로 가는 값은 PNU 또는 좌표 하나뿐이다.
- 경로 하나: `/api/parcel-at?lon=&lat=` · `/api/parcel-at?pnu=`(원본 두 경로 + feature/parcel). 다른 쿼리 키는 400.
- 강남구 범위 밖 좌표는 400 대신 `outside`(외부 호출 없음). 허용 법정동은 DB 대신 상수 14개(gangnam-bjd.yaml과 같음, 테스트).
- 토지 3종을 한꺼번에 부르고 전체 8초 제한. 메모리 캐시는 응답 전체 10분·500건(원본은 토지 정보만 1시간). 같은 IP 1초 1회·1분 30회(원본 없음).
- 빌드 캐시 토지 정보(land_cache 28필지)를 쓰지 않고 늘 실시간 → 그 필지는 `land.fetched_at`·`from_cache`·`cache`·`coord_source`만 원본과 다르다(값은 같음).
- 면적 중심이 면 밖인 필지를 PNU로 조회하면 지오코더 대신 좌표 없음 → 주변 500m 판정 생략 문구(원본은 지오코더 좌표).
- `as_of`: 서버 응답은 조회한 날, 화면 조합 결과는 원본처럼 고시 자료 기준일(parcel-context.json).
- 원본 링크(`/pages/` 쪽 이미지·`/docs.html`·`/api/v1/projects/…/progress`)는 P13 규칙대로 null.
