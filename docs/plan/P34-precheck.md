# P34 사전 점검 — 건축물대장(건축HUB)·GIS건물통합정보

2026-11-21, 코드 고치기 전 실제 호출로 확인했다. 응답은 출력만 하고 저장하지 않았다(키 값은 출력하지 않음).

## 결과 표

| 자료 | 된다 / 안 된다 | 이유 | 다음 할 일(영현) |
|---|---|---|---|
| 건축HUB 표제부 `getBrTitleInfo` | 안 된다 | HTTP 403 `SERVICE_KEY_IS_NOT_REGISTERED_ERROR`(returnReasonCode 30, "등록되지 않은 서비스키"). 키를 그대로·인코딩·디코딩 세 가지로 보내도 같음 | 공공데이터포털에서 "국토교통부_건축HUB_건축물대장정보 서비스"(data.go.kr 15134735) **활용 신청**. 승인 뒤 `npm run fetch:register` → `npm run build:register` |
| 건축HUB 총괄표제부 `getBrRecapTitleInfo` | 안 된다 | 같음(403, 30) | 같음 |
| 건축HUB 전유공용면적 `getBrExposPubuseAreaInfo` | 안 된다 | 같음(403, 30) | 같음 |
| (확인) 같은 키로 실거래 `RTMSDataSvcAptTradeDev` | 된다 | 200, resultCode 000 — 키 자체는 살아 있고 건축HUB 서비스만 신청되지 않음 | — |
| (확인) 옛 주소 `BldRgstService_v2` | 안 된다 | 400 `NO_OPENAPI_SERVICE_ERROR`(폐기된 서비스) | 쓰지 않음 |
| GIS건물통합정보(파일) | 된다 | `data-src/manual/gis-building/AL_D010_11_20261109/`(서울 전체, P5.2부터 있던 파일)에 높이·층수·사용승인일·건물동명 열이 있음 | 갱신할 때 새 AL 파일을 같은 폴더에 |
| GIS건물통합정보 `data-src/raw/buildings/` | 쓰지 않음 | `CH_D010_00_20261119`(전국 **변동분**, P5.2와 같은 이유로 쓰지 않음) | 필요 없음 |
| 브이월드 WFS 건물 레이어 | 시도하지 않음 | 1순위(파일)가 되어 2순위를 부르지 않음 | — |

## 표본 3곳

| 단지 | PNU | 요청 변수(sigunguCd·bjdongCd·platGbCd·bun·ji) | 결과 |
|---|---|---|---|
| 강남자곡힐스테이트아파트(시나리오 1) | 1168011200106190000 | 11680 · 11200 · 0 · 0619 · 0000 | 403(키 미등록) |
| 은마 | 1168010600103160000 | 11680 · 10600 · 0 · 0316 · 0000 | 403(키 미등록) |
| 강남역 쉐르빌(오피스텔) | 1168010100108320003 | 11680 · 10100 · 0 · 0832 · 0003 | 403(키 미등록) |

- 응답 필드 이름은 실제 응답으로 확인하지 못했다. 코드는 활용가이드 이름(`useAprDay`·`heit`·`grndFlrCnt`·`dongNm`·`hhldCnt`·`hoNm`·`exposPubuseGbCd`·`area` 등, scripts/register/hub.ts)을 쓰고,
  키가 등록된 뒤 첫 응답에 이 필드가 없으면 `build:register`가 멈춘다(`checkTitleFields`).
- 응답 원문 표본은 받지 못해 `data-src/samples/building-register/`에 두지 않았다(폴더는 .gitignore). 테스트는 필드 이름만 같은 **합성 표본**(tests/fixtures/registerSamples.ts)을 쓴다.

## GIS건물통합정보 열(값 분포로 판단)

AL_D010 DBF는 열 이름이 A0~A28뿐이다. 강남구 레코드 값을 보고 아래처럼 판단했다(국토교통부 건물통합정보 표준 열 순서와 같음).

| 열 | 뜻 | 강남구 예 |
|---|---|---|
| A2 | 고유번호(PNU) | 1168010300100120004 |
| A3 | 법정동 코드 | 1168010300 |
| A8·A9 | 건축물 용도 코드·이름 | 04000 제2종근린생활시설, 02000 공동주택, 14000 업무시설 |
| A13 | 사용승인일자 | 1995-08-21 |
| A16 | 높이(m) | 43.25 |
| A24·A25 | 건물명·건물동명 | 석탑프라자 / (빈 값) |
| A26·A27 | 지상·지하 층수 | 9 · 4 |
| A22 | 데이터 기준일자 | 20261106 |

`build:buildings`가 높이 ÷ 층수 중앙값이 2.5~6m 안인지 매번 검사한다(열 해석이 틀리면 결과를 쓰지 않음).

## 결론

- 건축물대장 수집·가공 코드(fetch:register·build:register)와 테스트는 끝냈고, 지금 결과 파일은 `register.status: 'unavailable'`.
- 대표 사용승인일은 GIS건물통합정보 → 공동주택 단지 정보 → 실거래 건축연도 순서로 채운다(D24 잠정). 평형 구성(complex-units.json)은 건축물대장에서만 나와 지금은 비어 있다.
