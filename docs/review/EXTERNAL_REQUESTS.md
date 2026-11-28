# 운영 응답 헤더와 바깥 요청(P63-0 §4-1)

조사 2026-11-28, 운영 `https://propedia-prototype-mcp.vercel.app`(커밋 825bb24), 배포 묶음 `dist/assets/*.js` 글자 검사 + `src/` 코드 검사. 사용자 입력은 어디로도 나가지 않는다(원칙 1).

## 1. 응답 헤더

| 경로 | Cache-Control | 그 밖 |
|---|---|---|
| `/`(index.html) | public, max-age=0, must-revalidate | X-Robots-Tag noindex, nofollow · X-Content-Type-Options nosniff · Referrer-Policy strict-origin-when-cross-origin · HSTS(Vercel 기본) · Access-Control-Allow-Origin * |
| `/data/*`(정적 자료) | public, max-age=3600, stale-while-revalidate=86400 | 위와 같음 |
| `/api/map-config` | no-store | Access-Control-Allow-Origin 없음 |
| `/api/wms` | 성공 s-maxage=86400·swr 604800 / 거절 s-maxage=60 / 오류 no-store(P51R) | x-propedia-* 진단 헤더(값 없음) |

- **CSP(Content-Security-Policy)는 없다** — P26 결정("CSP는 넣지 않는다, 초안에만 — 실제 요청을 보고 결정"). 공개 전(P63)에 정할 항목으로 남긴다. 아래 2절이 CSP를 정할 때의 허용 목록 후보다.
- 정적 파일의 `Access-Control-Allow-Origin: *`는 Vercel 정적 응답 기본값이다(자료 파일은 공개 자료라 문제 아님, 보고만).

## 2. 브라우저에서 나가는 요청

| 대상 | 무엇 | 실리는 값 | 허용 근거 |
|---|---|---|---|
| 같은 출처 `/data/*`·`/assets/*` | 정적 자료·코드 | 없음 | — |
| 같은 출처 `/api/map-config` | 배경 지도 키 받기 | 없음 | P42f |
| 같은 출처 `/api/wms` | 공식 참고 WMS 그림(서버가 브이월드로 전달) | 레이어 이름·크기·그림 범위 | P51R |
| 같은 출처 `/api/parcel-at` | 필지 조회(서버가 브이월드로 전달) | PNU 또는 좌표 하나 | P14 |
| 같은 출처 `/api/connect*` | AI 연결 코드(켜져 있을 때) | 코드·읽기 비밀값(돈·대출 칸 없음) | P42 |
| **`https://api.vworld.kr/req/wmts`** | 배경 지도 타일 | 타일 좌표·키(공개 브라우저 키) | 원칙 1 P13 예외 — **유일한 바깥 요청** |

허용한 곳 밖으로 나가는 요청은 **없었다**(코드: `src/features/map/map/basemaps.ts` 49줄만 바깥 주소로 그림을 받고, `fetch`는 모두 같은 출처 경로).

## 3. 묶음 안 바깥 주소(요청 아님 — 링크·라이브러리 글자)

배포 묶음에 나오는 주소 중 요청하지 않는 것: 출처 링크(data.seoul.go.kr · data.go.kr · ecos.bok.or.kr · finlife.fss.or.kr · law.go.kr · molit.go.kr · gangnam.go.kr · eum.go.kr · iros.go.kr · land.seoul.go.kr · courtauction.go.kr · vworld.kr ·
규제 출처 언론 4곳 economist.co.kr · weekly.khan.co.kr · dailian.co.kr · newspim.com), 라이브러리 안내 글자(reactjs.org · reactrouter.com · maplibre.org · github.com · json-schema.org · w3.org · wiki.openstreetmap.org), 자리표 `maplibre.invalid`·`http://localhost`. 모두 사용자가 누를 때만 새 탭으로 열린다.
