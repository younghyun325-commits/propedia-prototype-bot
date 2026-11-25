# P51 조사 — 공식 참고 WMS 3종 연결 전에 (2026-11-25)

기준: `docs/plan/V5_1_PLAN.md`(P51 = v5의 "WMS 3종"), P51 지시문 A절. 시험은 이 PC에서 1회용 스크립트(작업 폴더 밖, 저장 안 함)로 했고 **키 값은 찍지 않았다**.

## 1. 레이어 이름·스타일

원본 manifest(`public/data/map/manifest.json`)에 이미 있다(원본 GetCapabilities 확인 2026-11-10, `src/features/map/map/reference.ts`):

| 화면 이름 | manifest id | WMS 레이어 = 스타일 | 비고 |
|---|---|---|---|
| 용도지역 | ref-zoning | `lt_c_uq111` | 도시지역 묶음 하나 — 강남구는 모두 도시지역(관리·농림·자연환경보전 레이어는 필요 없음) |
| 지구단위계획구역 | ref-district | `lt_c_upisuq161` | |
| 지적도 | ref-cadastral | `lp_pa_cbnd_bubun` | 연속지적도 |

공개 개발자 문서는 따로 읽지 않았다(저장소 기록으로 충분).

## 2. 요청 형식

`https://api.vworld.kr/req/wms?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=<이름>&STYLES=<이름>&CRS=EPSG:3857&BBOX=<minx,miny,maxx,maxy>&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=TRUE&KEY=<키>&DOMAIN=<사이트 주소>`
(P33 용도지역 표본 확인 스크립트와 같은 모양). MapLibre raster 소스는 `{bbox-epsg-3857}` 자리표로 BBOX를 채운다. 오류는 HTTP 200 + XML `ServiceException code=…`로 온다.

## 3. 키 시험(은마 일대, 256×256)

| 레이어 | VWORLD_WMTS_KEY + 등록 도메인(로컬) | VWORLD_API_KEY + 등록 도메인 |
|---|---|---|
| 용도지역 | 200 · image/png | 200 · image/png |
| 지구단위계획구역 | 200 · image/png | 200 · image/png |
| 지적도 | 200 · image/png | 200 · image/png |

→ **D150: 배경 지도와 같은 WMTS 키로 된다**(`/api/map-config`에 새 칸 `wmsKey`를 더하지 않음).

도메인 칸을 바꿔 4번씩 반복:

| DOMAIN 값 | 결과 |
|---|---|
| `.env.local` VWORLD_DOMAIN(로컬 개발 주소) | 4/4 PNG |
| 운영 주소 `https://propedia-prototype-mcp.vercel.app` | 1/4 PNG · 3/4 `INCORRECT_KEY`(인증키 정보가 올바르지 않습니다) |
| 빈 값 · 다른 주소 | PNG와 `INCORRECT_KEY`가 섞임 |
| 틀린 키 | 4/4 `INVALID_KEY`(등록되지 않은 인증키) |
| 없는 레이어 | 4/4 `LayerNotDefined` |

브이월드 서버마다 도메인 검사가 달라 보이지만, 등록된 주소만 늘 통과한다 → **운영 도메인이 이 키의 서비스 URL에 없다**고 본다(배경 지도 WMTS는 도메인을 보지 않아 운영에서 됨).

## 4. 브라우저에서 쓸 수 있는가(가장 큰 막힘)

| 요청 | `Access-Control-Allow-Origin` |
|---|---|
| WMTS 타일(배경 지도) | `*` |
| **WMS GetMap** | **없음** |

MapLibre는 그림을 WebGL 텍스처로 올리려고 CORS로 받는다 — **CORS 헤더가 없으면 브라우저 지도가 WMS 그림을 쓸 수 없다**(원본 지도도 같은 까닭으로 서버 프록시를 썼다: reference.ts 옛 주석). 프록시는 P51 범위 밖이라 만들지 않았다.

**운영 판단**: 지금 키·주소로는 운영에서 켤 수 없다 → `FEATURES.wmsLayers = false`('준비 중' 그대로). 코드·테스트는 넣고 화면 검사 빌드만 가짜 그림으로 켠다.
`npm run basemap:check -- https://propedia-prototype-mcp.vercel.app`의 WMS 단계: 세 레이어 모두 "도메인 미등록 · CORS 헤더 없음".

## 5. P33 용도지역 색인 대조

P33에서 브이월드 범례 이미지·표본 5곳 화소로 이미 대조했다(색인 색 = 지도 색 5/5, scripts/map/probe-zoning-sample.ts). 이번 시험 그림(512×512, 은마 일대)도 같은 레이어·스타일이라 다시 대조하지 않았다 — 브라우저에 그림이 안 보이는 동안 화면 대조는 할 수 없다.

## 6. 영현이 정할 것

1. 브이월드 인증키 관리에서 이 키(배경 지도 키)의 서비스 URL에 운영 주소를 더하기.
2. CORS: 브이월드 WMS가 CORS 헤더를 주지 않는 한 브라우저 직접 방식은 안 된다 — (가) 우리 서버 함수가 WMS 그림을 대신 받아 주는 프록시(저장 없음, 원칙 1 예외 다시 정하기) 또는 (나) 그대로 '준비 중'. P51은 (나)로 끝냈다.
