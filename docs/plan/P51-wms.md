# P51 공식 참고 WMS 3종(용도지역·지구단위계획구역·지적도)

기준: `docs/plan/V5_1_PLAN.md`, 결정 D149~D154·D155~D159(`docs/review/DECISIONS.md`), 조사 `docs/plan/P51-wms-survey.md`, 화면 검사 `docs/review/WMS_P51.md`·`docs/review/WMS_P51R.md`.

**상태(P51R): `FEATURES.wmsLayers = true`. 브라우저는 같은 출처 그림 전달 함수 `/api/wms`에서 그림을 받고(CORS 문제 해결), 실제로 켜지는지는 실행 때 시험 그림 1장으로 정한다.**
운영 주소가 키 서비스 URL에 아직 없으면 시험이 실패해 '준비 중'으로 남는다 — 영현이 도메인을 등록하면 **다시 배포하지 않아도** 다음 세션부터 켜진다.

## 레이어 표

| id | 이름 | WMS 레이어 | 보이는 줌(D151) | 기본 투명도(D152) |
|---|---|---|---:|---:|
| ref-zoning | 용도지역 | lt_c_uq111 | 13 | 0.5 |
| ref-district | 지구단위계획구역 | lt_c_upisuq161 | 14 | 0.7 |
| ref-cadastral | 지적도 | lp_pa_cbnd_bubun | 16 | 0.8 |

한 곳: `src/features/map/map/wmsLayers.ts`(이름·줌·투명도·주소·준비 판정). 줌·투명도는 화면 상수 — `mapStyles.ts`가 MCP 묶음에 들어가 묶음 해시가 바뀌므로 여기 둔다.
서버 허용 목록은 `api/_lib/wmsGuard.ts`(api/는 src/를 가져오지 못해 같은 값을 따로 두고 tests/p51r-wms-guard가 대조).

## 그림 전달 서버 함수(P51R D155)

```
브라우저 지도 → GET /api/wms?layer=&bbox=&width=256&height=256 (같은 출처)
  → api/wms.ts → wmsGuard 검사 → 브이월드 req/wms(서버가 주소 조립, 키 VWORLD_WMTS_KEY, 도메인 getPublicOrigin('link'))
  → 받은 PNG 바이트 그대로 + Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800
```

- 저장하지 않는다(서버 파일·DB·Blob·메모리 캐시 없음). 같은 그림의 반복은 Vercel CDN 임시 캐시가 맡는다.
- 개발 서버는 같은 처리의 미들웨어(scripts/map/wmsDev.ts, 키·도메인은 .env.local). 화면 검사 빌드(미리보기)는 함수가 없어 review 실행기가 가짜 그림으로 답한다.
- 함수는 큰 자료를 import하지 않는다(강남 상자는 숫자 상수) — `vercel.json`은 고치지 않았다(기본 메모리·시간).

### 거절 규칙(D156) — 400, `s-maxage=60`, 브이월드를 부르지 않음

| 사유 | 언제 |
|---|---|
| `bad_layer` | 허용 레이어 3개가 아님 |
| `bad_size` | 256×256·512×512가 아님 |
| `bad_bbox` | 모양이 틀림(숫자 4개·min < max) 또는 강남구 상자 + 2km와 겹치지 않음 |
| `too_far_out` | bbox 폭으로 계산한 줌 < 레이어 최소 줌 |

그 밖 쿼리 칸(format·KEY·DOMAIN·url 등)은 무시한다. 형식은 서버가 늘 image/png로 요청한다.

### 오류(D158) — 502, `no-store`

`domain_not_registered`(INCORRECT_KEY) · `incorrect_key`(INVALID_KEY·서버 키 없음) · `upstream_error` · `timeout`(8초). 로그는 `wms reason=… layer=… status=…`(키 없음).

## 실행 때 판정(D157)

- `src/features/map/map/wmsProbe.ts`: `/api/wms`로 은마 일대 용도지역 그림 1장 → 200 + image/png면 ready, 아니면 pending(사유는 메모리에만, 개발 모드 콘솔 한 줄).
- 부르는 때: 레이어 탭을 처음 그릴 때 · 단지를 골라 자동 켜기가 돌 때 · WMS 레이어가 주소·저장 상태로 이미 켜져 있을 때. 세션당 한 번, 실패해도 저절로 다시 하지 않음.
- 화면: 시험 중 "확인 중…", 실패 "브이월드 연결 확인 중이에요(준비 중)" + [다시 시도]. manifest 상태는 `applyWmsSwitch(manifest, probe)`(api/map.ts).
- 자동 켜기는 시험 결과를 기다린다: 시험 중에는 ready가 아니라 대상 0, 결과가 오면 manifest가 바뀌어 P48 자동 켜기가 ready만 켠다.

## 그 밖(P51 그대로)

- 층: 배경 지도 바로 뒤 raster 소스(`{bbox-epsg-3857}`, tileSize 256, `bounds` = 강남 상자) → 덮개·사업·규제·P50 단지 영역이 그 위.
- 레이어 탭: 투명도 칸, "지도를 조금 더 확대하면 보여요", 한 줄 설명, 출처 "국토교통부 브이월드 · 색은 브이월드 지도 그대로예요".
- 그림 실패(D153): 연속 5장 실패면 그 층만 숨기고 "지금 불러올 수 없어요 [다시 시도]".
- `npm run basemap:check -- <주소>`: WMS 단계가 그 주소의 `/api/wms`로 그림 1장씩(통과 / 도메인 미등록 / 키 틀림 / 거절 / 브이월드 오류 / 시간 초과) + 거절 시험 3가지(강남 밖·허용 안 된 레이어·큰 크기 → 400).

## 영현이 할 일

1. 브이월드 인증키 관리 → 배경 지도 키(`VWORLD_WMTS_KEY`)의 서비스 URL에 `https://propedia-prototype-mcp.vercel.app` 추가.
2. 다시 배포는 필요 없다. 확인: `npm run basemap:check -- https://propedia-prototype-mcp.vercel.app`의 WMS 세 줄이 "통과"인지, 그리고 새 탭으로 지도를 열어 레이어 탭 '공식 참고'의 세 줄에서 '준비 중'이 사라졌는지.
