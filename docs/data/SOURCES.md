# 원자료 목록 — 어디서 받고, 어디에 두고, 어떻게 다시 만드나 (DS5-3 P0)

이 저장소가 쓰는 **원자료**(사람·스크립트가 바깥에서 받은 그대로의 파일)를 한 표에 모았다.
화면·MCP가 읽는 결과 파일(public/data/…)은 모두 아래 원자료에서 `npm run build:*`로 다시 만들 수 있다.

- 키는 **이름만** 적는다(값은 `.env.local` — git 밖, 출력하지 않음). 키 받는 곳은 맨 아래 표.
- **git 밖** 파일은 새로 받으면 내용이 달라질 수 있어 받은 날·크기·해시를 적어 둔다.
  해시 = 폴더 안 파일마다 `상대경로:sha256`을 줄로 이어 붙인 글의 sha256 앞 16자리(2026-12-03에 잼, 같은 방법으로 다시 재면 비교할 수 있음).
- 수집 명령의 공통 규칙(체크포인트·호출 수·재시도)은 [docs/pivot/FETCH_GUIDE.md](../pivot/FETCH_GUIDE.md).

## 1. 원자료 표

| 자료 | 어디서(키) | 받은 날 | 파일 위치 | git | 크기 · 해시(git 밖) | 다시 만들기 |
|---|---|---|---|---|---|---|
| 아파트·오피스텔 매매·전월세, 분양권 실거래(36개월) | 공공데이터포털 국토교통부 실거래가 5종(`DATA_GO_KR_API_KEY`) | 2026-11-14 | data-src/raw/molit/(5폴더) | 밖 | 412개 · 62.6MB · `ecc5fb660f309c3a` | `npm run fetch:trades` → `npm run match:complexes` → `npm run build:gangnam` |
| 매칭된 아파트 전월세(5MB 넘는 결과) | 위 실거래에서 만든 중간 결과 | 2026-11-14 | data-src/derived/rents.json · rents-matched.json | 밖 | 24MB · `0474454987b23e2a` / 26MB · `e92ae077bae107f7`(파일 sha256 앞 16자리) | 아래 2절 |
| K-apt 단지 목록·기본 정보·상세 정보(주차) | 공공데이터포털 공동주택 단지 목록·기본 정보 V5(`DATA_GO_KR_API_KEY`) | 2026-11-30 · 12-01 | data-src/raw/kapt/ | 밖 | 528개 · 0.7MB · `5372f59a3c353344` | `npm run fetch:complexes` · `npm run fetch:kapt` |
| GIS건물통합정보(서울, 건물 위치·높이) | 공공데이터포털 15052097 파일(키 없음, 사람이 내려받음) | 2026-11-14 | data-src/manual/gis-building/ | 밖 | 11개 · 1,364.7MB · `567976d6138a12f9` | `npm run build:coords` · `npm run build:buildings` |
| GIS건물통합정보 변동분 | 같은 데이터셋(사람이 내려받음) | 2026-11-20 | data-src/raw/buildings/ | 밖 | 7개 · 1.8MB · `4d49548288238825` | (참고용 — 결과에 쓰지 않음) |
| 공동주택 공시가격 파일(서울 25개 구) | 사람이 내려받은 zip | 2026-11-14 | data-src/manual/official-apt/ | 밖 | 26개 · 57.7MB · `ed42e3fcfa29b487` | `npm run load:official`(열 배치 확인 전엔 결과 안 씀) |
| 공시가격(호 단위) | 브이월드 공동주택가격속성(`VWORLD_API_KEY`·`VWORLD_DOMAIN`) | 2026-11-30 | data-src/raw/pubprice/ | 밖 | 933개 · 155.2MB · `7efbcfa3280002d2` | `npm run fetch:pubprice` → `npm run build:pubprice` |
| 개별공시지가(1990~2026) | 서울 열린데이터광장 OA-1180 파일(키 없음) | 2026-11-27 | data-src/raw/land-price/ | 밖 | 37개 · 299.4MB · `d98324b9632bbfa9` | `npm run fetch:land-price` → `npm run build:land-price` |
| 필지 경계(단지 PNU) | 브이월드 연속지적도(`VWORLD_API_KEY`·`VWORLD_DOMAIN`) | 2026-11-25 | data-src/raw/parcels/ | 밖 | 899개 · 0.5MB · `427655c3913eefeb` | `npm run fetch:parcels` → `npm run build:parcels` |
| 서울시 역사마스터 정보 | 서울 열린데이터광장 OA-21232 CSV(키 없음) | 2026-11-30 | data-src/raw/stations/ | 밖 | 1개 · 0.0MB · `471d3a5ef0a5e19a` | 같은 CSV를 그 폴더에 두고 `npm run build:stations-near` |
| 학교·통학구역·도서관·학원(상가정보) | 공공데이터포털 표준데이터·파일(키 없음) + 상가정보(`DATA_GO_KR_API_KEY`) · 서울시 학원(`SEOUL_OPEN_DATA_KEY`) | 2026-11-15 | data-src/manual/education-raw/ | 밖 | 11개 · 75.4MB · `b50e554b5ee6e862` | `npm run fetch:education` → `npm run build:education` |
| 중개사무소 | 서울 열린데이터광장 OA-23037(`SEOUL_OPEN_DATA_KEY`) | 2026-11-15 | data-src/manual/brokers-raw/ | 밖 | 2개 · 1.5MB · `b9aafc731b648f7c` | `npm run fetch:brokers` → `npm run build:brokers` |
| 금리(ECOS) | 한국은행 ECOS(`ECOS_API_KEY`) | 2026-11-15 | data-src/raw/ecos/ | 밖 | 6개 · 1.1MB · `93e23e6d0ad373f0` | `npm run fetch:rates` |
| KOSPI 월 값 | 한국은행 ECOS(`ECOS_API_KEY`) | 2026-11-15 | data-src/manual/indices-raw/ | 밖 | 1개 · 0.1MB · `de9875e6c64bbf00` | `npm run fetch:indices` → `npm run build:indices` |
| 대출·예적금 상품 | 금융감독원 finlife(`FINLIFE_API_KEY`) | 2026-11-14 | data-src/raw/finlife/ | 밖 | 26개 · 4.3MB · `2308352f1f1f233a` | `npm run fetch:products` |
| 고시 원문 PDF 5건 | 서울시·강남구 고시(사람이 등록, `gosi:fetch`는 pdf_url 하나만) | 2026-11-21 | data-src/raw/gosi/ | 밖 | 5개 · 20.9MB · `6639fff478590252` | `npm run gosi:fetch -- <id>` → `npm run gosi:extract -- <id>` |
| 공휴일(특일 정보) | 공공데이터포털(`DATA_GO_KR_API_KEY`) — 지금 코드 30 | 2026-11-30 | data-src/raw/holidays/ | 밖 | 2개(받은 값 없음) | `npm run fetch:holidays` → `npm run build:holidays` |
| 관리비(공용·개별) | 공공데이터포털(`DATA_GO_KR_API_KEY`) — 지금 코드 30 | 2026-11-30 | data-src/raw/kapt-fees/ | 밖 | 2개(받은 값 없음) | `npm run fetch:kapt-fees` → `npm run build:kapt-fees` |
| **(DS5-3) 버스 정류장** | 서울 열린데이터광장 OA-15067 `busStopLocationXyInfo`(`SEOUL_OPEN_DATA_KEY`) — 서울 전체 11,223곳 | 2026-12-03 | data-src/raw/life/bus_stops.json | 밖 | 1.7MB | `npm run fetch:life` → `npm run build:life-near` |
| **(DS5-3) 대형마트** | 서울 열린데이터광장 OA-16096 `LOCALDATA_082501`(`SEOUL_OPEN_DATA_KEY`) — 대규모점포 인허가 1,054행(영업 상태 포함) | 2026-12-03 | data-src/raw/life/large_stores.json | 밖 | 0.9MB | 위와 같음 |
| **(DS5-3) 병원** | 서울 열린데이터광장 OA-16479 `LOCALDATA_010101`(`SEOUL_OPEN_DATA_KEY`) — 병원 인허가 931행(영업 상태 포함) | 2026-12-03 | data-src/raw/life/hospitals.json | 밖 | 0.7MB | 위와 같음 |
| **(DS5-3) 공원** | 공공데이터포털 15012890 전국도시공원정보표준데이터(키 없는 파일 내려받기, 이용허락범위 제한 없음) — 18,558행 | 2026-12-03 | data-src/raw/life/parks.json | 밖 | 13.2MB | 위와 같음 |
| (DS5-3 생활 네 파일 합계) | | 2026-12-03 | data-src/raw/life/ | 밖 | 4개 · 15.7MB · `c05aba769326913f` | |
| **(DS5-5) 서울 밖 버스 정류장** | 공공데이터포털 15067528 국토교통부 전국 버스정류장 위치정보(키 없는 파일 내려받기, 이용허락범위 제한 없음, 2026-11-09 수집분) — 전국 227,102행 중 강남구 둘레 상자·서울 밖 792행만 저장, 화면에는 경기도 행·강남구 경계 2km 안·서울 점과 중복 아닌 84곳 | 2026-12-03 | data-src/raw/life/bus_stops_kr.json | 밖 | 0.2MB | `npm run fetch:life -- --only bus_kr` → `npm run build:life-near` |
| **(DS5-5) 서울 밖 병원** | 공공데이터포털 15051059 건강보험심사평가원 전국 병의원 및 약국 현황(키 없는 파일 내려받기 zip, 공공누리 제1유형 출처표시, 2026-09 기준) 병원정보 — 전국 79,899행 중 상자·서울 밖 950행 저장, 화면에는 종합·병원·치과·한방 3곳(위례) | 2026-12-03 | data-src/raw/life/hospitals_kr.json | 밖 | 1.0MB | `npm run fetch:life -- --only hospital_kr` → `npm run build:life-near` |
| **(DS5-4) 정비사업 추진현황** | 서울 열린데이터광장 OA-22856 "★(26년 6월기준) 서울시 정비사업 추진현황.xlsx"(키 없는 파일 내려받기, **이용허락범위 제한 없음** — 2026-12-03 페이지 확인). 시트 "`26.6월말 기준", 서울 전체 줄 중 강남구 28곳(구역명·지번·사업유형·사업추진단계·단계별 날짜) | 2026-12-03 | data-src/raw/redev/redev.xlsx(+ redev.meta.json) | 밖 | 104,354바이트 · `5c66b8d7ff247813`(파일 sha256 앞 16자리) | `npm run fetch:redev` → `npm run build:redev`(data-src/derived/redev-projects.json · public/data/gangnam/redev/projects.geojson) → 사실 묶음 순서 |
| (DS5-4 참고 — 쓰지 않음) 서울특별시_도시정비사업 통계 | 공공데이터포털 15097425 CSV(이용허락 제한 없음) — 200행 중 강남구 0행이라 쓰지 않음 | 2026-12-03 | (저장 안 함) | – | – | – |
| (DS5-4) 위치 점을 채운 단지 | 원자료 아님 — 위 '필지 경계(단지 PNU)'의 연속지적도 도형 중심 | 2026-12-03 | public/data/gangnam/complex-points-filled.json · docs/data/POINTS_FILLED.md | 안 | – | `npm run build:points-filled`(네트워크 없음) |
| 원본 지도 스냅샷(정류장·편의시설·역 등 레이어) | 원본 프로토타입 지도 API(사람 PC, `npm run map:export`) | 2026-11-16 | public/data/map/ | **안** | — | `npm run map:export`(원본 저장소 필요) |
| 사람이 고치는 기록(평면도·조감도·고시 등록함·고시 쉬운 말·계획 모형) | 사람이 작성 | 수시 | data-src/manual/*.yaml · massing/ | 안(`massing/_sources` 그림만 밖) | — | 각 `build:*` |

## 2. git 밖 파일 다시 받기 — 단계별

**아파트 전월세(rents.json · rents-matched.json)** — 5MB가 넘어 git에 없다. 새 PC나 지운 뒤:

1. `.env.local`에 `DATA_GO_KR_API_KEY`(공공데이터포털 → 마이페이지 → 개발계정 → 국토교통부 아파트 전월세 실거래가 활용 신청 승인 키)를 넣는다.
2. `npm run fetch:trades -- --source=apt-rent` — 최근 36개월(이번 달 포함)을 data-src/raw/molit/apt-rent/에 받는다(월 2쪽 안팎, 최근 2개월은 늘 다시 받음).
3. `npm run fetch:complexes`가 이미 한 번 돌았는지 확인(없으면 먼저 — K-apt 단지 목록·기본 정보).
4. `npm run match:complexes` — data-src/derived/rents.json·rents-matched.json이 다시 생긴다.
5. `npm run build:gangnam && npm run build:rents && npm run build:rent-ranges` — 화면용 파일. 그 뒤 사실 묶음을 바꾸는 순서(`build:complex-facts` → `build:complex-master` → `report:complex-match` → `check:complexes` → `build:explain`).
6. 결과가 같은지 보려면 위 표의 sha256 앞 16자리와 비교한다(받은 날이 다르면 최근 달 값이 달라질 수 있음 — 정상).

**생활 시설(DS5-3)** — `npm run fetch:life`(키 `SEOUL_OPEN_DATA_KEY`, 공원은 키 없음) → `npm run build:life-near`(네트워크 없음, data-src/derived/life-near.json + public/data/gangnam/life/*.geojson). 키가 없으면 그 자료만 건너뛰고 화면은 '확인 불가 ?'.
DS5-5(D506): `fetch:life`는 키 없는 전국 파일 2개(bus_kr·hospital_kr)도 받는다. build:life-near가 서울 자료에 더할 때 규칙 — 강남구 밖 · 경계 2km 안 · 같은 이름 50m 또는 아무 점 30m 안이면 같은 시설로 보고 뺌 · 버스는 경기도 행만(먼 지역 BIS가 서울 안 정류장을 다시 적은 행 뺌).
좌표 대조: 심평원 서울 병원과 서울 인허가 병원 같은 이름 425쌍 거리 중앙값 6m, 전국 정류장 서울 행과 서울 정류장 같은 이름 14,228쌍 중앙값 0m. 대형마트는 키 없는 좌표 파일이 없어 서울만(H-81).

**나머지 git 밖 자료** — 표의 "다시 만들기" 명령을 그대로. GIS건물통합정보·공시가격 파일·지적 등 **사람이 내려받는 파일**은 각 build 스크립트 머리 주석에 받는 페이지와 폴더 이름이 있다.

### 2-1. 토지거래허가구역 상세 줄 글(DS12-B B4, D592) — 확인한 날 2026-12-05

글은 `src/domain/landPermitFacts.ts` 한 곳. 공식 원문에서 직접 읽은 것만 쓰고, 원문에 없는 것(2027년 연장 여부·세입자 예외 요건)은 쓰지 않았다.

| 줄 | 원문 | 주소 | 조문·쪽 |
|---|---|---|---|
| 지정 범위(서울 25개 구 아파트 · 붙임 지번의 연립·다세대) | 국토교통부공고 제2025-1219호(2025-10-15) 공고문 PDF — 강남구 게시 | https://www.gangnam.go.kr/board/B_000046/1075072/view.do?mid=ID05_0410 | 1쪽 "허가대상 용도" |
| 지정 기간(2025-10-20 ~ 2026-12-31) | 같은 공고문 | 같은 주소 | 1쪽 "2. 허가구역 지정기간" |
| 사기 전에 구청 허가(매수·매도 함께) | 「부동산 거래신고 등에 관한 법률」(법률 제20194호, 시행 2024.5.17.) | https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=259641 | 제11조 ① |
| 내야 할 서류(허가신청서 별지 제9호서식 · 토지이용계획서 · 토지취득자금 조달계획서 별지 제10호서식, 등기사항증명서는 구청이 확인) | 같은 법 시행규칙(국토교통부령 제1557호, 시행 2026.2.10.) | https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=283339 | 제9조 ①·②·⑥ |
| 허가 뒤 목적대로 이용 · 직접 살 집은 취득일부터 2년 | 같은 법 제17조 ① · 시행령(대통령령 제36740호, 시행 2026.10.1.) 제14조 ② 1호 | 법 주소 · https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=290839 | 화면에는 '확인 전' 배지(숫자라 보수적으로) |

- **바로잡음(D597, 2026-12-05 영현 님 결정)**: `src/domain/officialDocs.ts`의 토지거래허가구역 원문 링크를 1075072(국토교통부공고 제2025-1219호)로 바꿨다 — 사이트 상세와 MCP가 같은 링크. 옛 링크 1075080(서울시 공고 제2026-1141호 재지정, gosi.json D5)은 **압구정동 아파트지구만** 해당해 "압구정동 아파트지구 · 원문 ↗" 두 번째 줄로 남겼다(아파트지구 경계 자료가 없어 지금은 어느 단지에도 보이지 않음). persona-rules.yaml `reg_land_permit` 출처에도 1075072를 더했다(found_on 2026-12-05).
- 지정 기간이 끝났거나 30일 안에 끝나면 줄 안에 회색 11px 안내 "지정 기간이 끝났을 수 있어요. 원문에서 연장 여부를 확인해 주세요."(기준 = 단지 마스터 자료 기준일).

### 2-2. 개발 계획 패널(DS12-C C1, D598) — 확인한 날 2026-12-05

새로 받은 자료 없음. 패널 자료 `public/data/gangnam/redev/plans.json`은 `npm run build:redev`가 이미 있는 두 공식 자료에서만 만든다(사업마다 칸 점검은 docs/review/DEV_PLAN_FIELDS.md).

| 패널 칸 | 원문 | 주소 |
|---|---|---|
| 지금 단계 · 지금까지(단계별 최초·변경 날짜, 이주 시작·끝, 착공) · 지금 세대수(기존 가구수) · 계획 세대수(건립세대수 총합계, 0이면 빈 칸) | 서울시 정비사업 추진현황(OA-22856, 2026년 6월 말 기준) — 위 1절 줄 | https://data.seoul.go.kr/dataList/OA-22856/F/1/datasetView.do |
| 층수 · 세대수 · 용적률 · 건폐율(쪽 번호) · 고시 날짜 | 미래 사업 자료의 고시(은마 서울특별시고시 제2025-655호·강남구고시 제2026-80호, 도곡개포한신 서울시보 제4138호) | future-projects.json `sources`의 주소(.go.kr만 링크) |
| 조감도·배치도 | 정비사업 정보몽땅(링크만, 그림을 싣지 않음) | cleanup.seoul.go.kr |

- 추진현황의 기준일(2026-06-30) 뒤 날짜(예: 도곡개포한신 이주 시작 2026-07-01)는 예정일이라 지금까지에 넣지 않는다.
- 동수는 두 자료 어디에도 없어 모든 사업이 '확인 불가 ?'.

## 3. 키 받는 곳(이름만)

| 키 이름 | 받는 곳(메뉴) |
|---|---|
| `DATA_GO_KR_API_KEY` | 공공데이터포털(data.go.kr) → 로그인 → 데이터 찾기에서 서비스 고르기 → 활용신청 → 마이페이지 → 개발계정에서 인증키 확인(서비스마다 승인 필요 — 승인 전이면 코드 30) |
| `SEOUL_OPEN_DATA_KEY` | 서울 열린데이터광장(data.seoul.go.kr) → 로그인 → 마이페이지 → 인증키 신청(일반 인증키 하나로 OpenAPI 전체) |
| `VWORLD_API_KEY` · `VWORLD_DOMAIN` · `VWORLD_WMTS_KEY` | 브이월드(vworld.kr) → 로그인 → 오픈API → 인증키 발급(서비스 URL 등록) |
| `ECOS_API_KEY` | 한국은행 ECOS → 오픈API → 인증키 신청 |
| `FINLIFE_API_KEY` | 금융감독원 금융상품통합비교공시 → 오픈API → 인증키 신청 |
| `ODSAY_API_KEY` | 오디세이 랩 → 애플리케이션 등록(서버 IP) — 결과 저장 금지 약관(D291) |
