# 중개사무소 자료 출처 (P18, 2026-11-16 확인)

`npm run fetch:brokers` → `data-src/manual/brokers-raw/`(gitignore) → `npm run build:brokers` →
`public/data/gangnam/brokers.json`(이름·전화·연결 값) + `brokers-detail.json`(대표자·주소·상태 사전) + `bjd-adjacency.json`(인접 동).
포털·서울부동산정보광장 웹 화면을 긁어 오지 않는다. 지오코더로 좌표를 만들지 않는다. 사무소에 점수·평점·순위를 매기지 않는다.

## 결정: 1순위 서울 열린데이터광장 '서울시 부동산 중개업소 정보'

| 항목 | 값 |
|---|---|
| 출처 | 서울 열린데이터광장 OA-23037 '서울시 부동산 중개업소 정보' |
| URL | https://data.seoul.go.kr/dataList/OA-23037/S/1/datasetView.do (OpenAPI 설명 https://data.seoul.go.kr/dataList/openApiView.do?infId=OA-23037&srvType=A) |
| OpenAPI | `http://openapi.seoul.go.kr:8088/{SEOUL_OPEN_DATA_KEY}/json/aiBrkpg/{시작}/{끝}/` (한 번에 1,000건) |
| 이용 조건 요지 | 공공누리 1유형: 출처표시(상업적 이용 및 변경 가능). 데이터셋 페이지 문구를 fetch 때 읽어 meta.json·brokers.json `terms`에 남긴다 |
| 갱신 주기 | 일간(데이터셋 페이지) |
| 확인일 | 2026-11-16 |
| 건수 | 서울 25,246건 → 강남구(시군구 11680) 2,983행 → 영업중 2,947곳 |
| 제외 | 휴업 13 · 업무정지 3(영업중 아님) · 시군구는 강남구인데 법정동 코드가 다른 구 19 · 등록번호 중복 1 · 행정처분 기간 0(필드 없음) · 주소 없음 0 |

### 실제 필드 목록(2026-11-16 응답, 21개)

`SYS_REG_NO`(시스템등록번호) · `SGG_CD`(시군구코드) · `STDG_CD`(법정동코드 10자리) · `CGG_CD`(자치구명) · `LGL_DONG_NM`(법정동명) ·
`LOTNO_SE`(지번구분 1 일반·2 산) · `MNO`(본번) · `SNO`(부번) · `ADDR`(주소) · `REST_BRKR_INFO`(중개업 등록번호) · `MDT_BSNS_NM`(중개업자명) ·
`BZMN_CONM`(사업자 상호) · `TELNO`(전화번호) · `STTS_SE`(상태구분) · `INQ_CNT`(조회 개수) · `ROAD_CD`(도로명코드) · `BLDG`·`BMNO`·`BSNO`(건물 구분·본번·부번) ·
`X`·`Y`(좌표)

- **대표자 성명**: 있음 — `MDT_BSNS_NM`(중개업자명). 강남구 2,947곳 모두 값이 있다. 화면에는 "대표 ○○○"로 보이고, 값이 없으면 "등록 정보 확인" 링크.
- **좌표**: 있음 — `X`·`Y`. 페이지에 좌표계가 적혀 있지 않다. 값 범위(X 94~97만, Y 193~197만)가 UTM-K(GRS80, EPSG:5179)라 WGS84로 바꾸고,
  같은 PNU의 GIS 건물 중심점(data-src/derived/pnu-centroids.json)과 거리를 대조했다: 2,629곳 중앙값 10.7m, 90% 91.0m(build가 중앙값 50m 넘으면 실패).
  좌표가 있는 곳 2,919 / 2,947. 파일 머리 `coord_source: 'source_xy_utmk'`.
- **상태**: `STTS_SE` 값 '영업중'·'휴업'·'업무정지'(강남구). 영업중만 남긴다.
- **행정처분 기간**: 시작일·종료일 필드가 없다. 업무정지는 상태 값으로만 빠진다. 다른 출처로 바꾸면 `scripts/brokers/parse.ts` `DISPOSITION_FIELDS`에 필드 이름을 넣는다
  (시작일 ≤ 기준일 ≤ 종료일, 양 끝 포함이면 제외).
- **전화번호**: 하이픈만 정리하고 숫자는 바꾸지 않는다(지역번호를 붙이지 않음). '***'(가림)·빈 값은 없음. 메모가 섞인 원문(예 "557-7677(15.06.22.변경)")은
  표시 그대로 두고 `tel:` 링크는 첫 번호만 쓴다. 전화가 있는 곳 2,196 / 2,947.
- **PNU**: `STDG_CD` + `LOTNO_SE` + 본번 4 + 부번 4(2,945곳). 단지 안 판정에 쓴다.

### 크기

한 파일이면 gzip 143KB라 목표(80KB)를 넘었다. 주소를 줄이지 않고 이름·전화(와 연결에 쓰는 동·PNU·좌표) 외 필드(대표자·주소·상태)를
`brokers-detail.json`(id → [대표자, 주소, 상태])으로 나눴다: brokers.json gzip 79.3KB, brokers-detail.json gzip 57.6KB. 둘 다 S15~S17에서만 받는다.

## 2순위·3순위(쓰지 않음)

- 2순위 공공데이터포털 국토교통부 부동산중개업 관련 공개 자료: 1순위가 받아져 찾지 않았다. 데이터 ID를 확인하지 못해 스크립트에 넣지 않았다(추측 금지).
- 3순위(둘 다 안 될 때): `fetch:brokers`가 meta.status 'unavailable'만 남기고 build가 빈 brokers.json을 만든다. S15는 "중개사무소 자료 준비 중"과
  서울부동산정보광장 중개업소 조회 링크(https://land.seoul.go.kr/land/broker/brokerInfo.do, 검색어 없이 페이지만)를 보인다.

## 인접 동

`public/data/map/base/bjd.geojson`(지도 스냅샷 법정동 경계)에서 외곽 고리 꼭짓점이 다른 동 변에서 5m 안이면 닿는 동으로 본다(`bjd-adjacency.json`).
역삼 4 · 개포 3 · 청담 4 · 삼성 4 · 대치 5 · 신사 3 · 논현 4 · 압구정 2 · 세곡 2 · 자곡 4 · 율현 2 · 일원 4 · 수서 2 · 도곡 3(강남구 안 동만).

## 다시 받기

`npm run fetch:brokers && npm run build:brokers`(일간 갱신 자료라 데이터를 갱신할 때 함께). 키는 `.env.local`의 `SEOUL_OPEN_DATA_KEY`(scripts만 읽음).
