# COMPLEX_SCREEN — 단지 상세 `/complex/:urlId` (A07)

리스트 카드 [상세]에서 들어와 한 단지를 **내 조건 기준으로** 자세히 본다. 코드는 `src/app/complex/`, 문구는 `complexCopy.ts` 한 곳.
A09(확인 요청)·A12(리포트)가 이 문서를 읽는다.

## 1. 주소 처리 (resolveComplex.ts — 순수)

| 순서 | 경우 | 화면 |
|---|---|---|
| ① | url_id 모양이 틀림(`../`, 빈 값, 콜론 없는 이상한 글자) | 새 셸 안 "찾을 수 없어요" + [리스트로] |
| ② | `complex-id-aliases.json`에 옛 id로 있음 | 새 url_id로 **replace** 이동(쿼리·state 유지, 뒤로 가기 기록 없음) |
| ③ | 마스터에 없음 | "찾을 수 없어요" |
| ④ | `retired: true` | 머리(기본 정보)만 + "이 단지는 지금 목록에서 빠졌어요(이유: 자료에서 사라진 단지예요)", 고정 띠 없음 |
| ⑤ | 정상 | 화면 |

- 쿼리는 보기 설정만: `?area=`(평형대 코드 `30`·`O2` 또는 ㎡ `84` → engine/areaBand로 평형대), `?section=`(섹션 id). 개인 값 없음(tests/privacy/no-raw-money).
- 리스트에서 오면 `state.fromList`(리스트 보기 쿼리)가 있어 [리스트로 돌아가기] = 뒤로 가기(리스트가 POP이면 같은 보기·스크롤). 주소로 바로 오면 `/list`.
- 확인된 조건이 0개면 "내 조건으로 보면"·"살 수 있나" 대신 "조건을 확인하면 내 기준으로 비교해 드려요 · [질문 7개로 시작]", 정보 섹션은 그대로.

## 2. 섹션 순서 (모바일 한 열, 1024px 이상 왼쪽 본문 + 오른쪽 고정 요약 카드 — D313)

| 순서 | 섹션(testid `complex-sec-<id>`) | 다시 쓴 것 | 묶음 |
|---|---|---|---|
| 0 | 머리: 이름·유형·법정동·세대수·준공(+ 준공 후 n년) + [리스트로 돌아가기] | 마스터 줄, `COMPUTE_FNS.yearsSince`(설명 T09와 같은 셈) | 정적 |
| 1 | 요약: 주의 줄 + 설명 2~3문장 + ✓✗? + 결과 한 줄(맞음/가격 자료 없음/빠짐) | 카드 `cautionsOf`·설명 지연 묶음 `explainRun`(주의 줄 겹침 빼기 D312) | 정적 + 지연 |
| 2 | 내 조건으로 보면 | 카드 `CondRows`(그대로) · 빠진 단지 `excludeSentence`(그대로) · 맞는 평형대 칩 → `?area=` | 정적 |
| 3 | 가격 | `priceLine`·`priceBasis`(카드와 같음) · 추정 막대 `RangeBar`(새로 — 인스펙터에 그림 없음) + 예산 띠 · 실거래 `AptChart`(그대로, 지연) + 표로 보기 · 최근 5건 · 전월세 · 공시가격(5호 미만 숨김) · `/pro` 링크 | 정적 + 지연 |
| 4 | 살 수 있나 | `computeListupMoney` 구간 양 끝 × 가격 80% 양 끝 → `computeFunding` + `fundsNeeded`(lib/complexAfford, D315) · 대출 금액별 = `computeFundingMix` | 정적 |
| 5 | 나에게 중요한 규칙 | P54 `purposeViewOf`(같은 규칙 표·순서·문장·근거, MCP와 같음) | 지연(LowerSections) |
| 6 | 교육 | 사실 `edu.*`(complex-education.json) — "직선거리" | 지연 |
| 7 | 교통·통근 | '가장 가까운 역' 한 줄 = 사실 `transit.station.*`(complex-transit.json — 리스트 조건 `station_near`와 같은 값) · "2km 안 역 n곳" 목록 = 사실 `transit.stations.r2km`(A07b D319 — 서울시 역사마스터 정보 전체 역, 가까운 순 최대 5곳, 역 이름·노선·직선거리, 0곳이면 "2km 안에 역이 없어요") · 통근 `commuteFact`(목적지 없음/준비 중/결과) | 지연 |
| 8 | 단지 정보·관리비 | 마스터(세대·준공·동·주차, 세대당 주차는 둘 다 있을 때만) · 평형대(공시가격 호 수) · 관리비 사실 `fee.*`(지금 0곳 → 준비 중, ok·partial·stale 부품 준비) | 지연 |
| 9 | 고시·사업 | 사실 `gosi.coverage`·`gosi.{사업}.stage` + future-projects.json · 단계 `PROJECT_STAGES` 세로 목록 · 원문 새 창(noopener) | 지연 |
| 10 | 주변 중개사무소 | `brokersNear`(단지 안/같은 동/인접 동, 그대로) 거리순 최대 10곳 · **대표자명 없음**(상세 파일을 받지 않음) | 지연 |
| 11 | 위치(미니 지도) | 자리 표시 → 화면에 들어오거나 [지도 보기]일 때만 `MiniMap`(MapLibre) · 이 단지 + 2km 안 리스트 단지 `toFitColor` · 범례 글자 · 배경 = 기존 `/api/map-config` 키(없으면 회색) · 맨 아래 "로드뷰 보기(카카오맵)" 링크(A07b D320, 새 창, 단지 점이 있을 때만) | 지연 |
| — | 고정 띠: [확인 담기]↔[담김 ✓] + [확인 요청하기 n/5] | `checkCart`(store v18, 리스트와 같은 상태·5곳 상한·같은 안내), 담을 때 평형 = `?area` | 정적 |

섹션마다 `<section aria-labelledby>` + `<h2>` + 끝에 출처·기준일 한 줄(SectionShell). 모바일은 섹션 바로가기 칩(누르면 스크롤 + `?section=` replace).

## 3. 숫자는 한 곳에서

- 추정 범위·세대수·준공·공시가격: 카드 = 상세 = `/pro` 인스펙터(같은 자료 → 같은 표기 함수 `formatRange`·`formatEokApprox`). tests/app/complex/cross-screen-complex(N2c 위 10곳 + 무작위 20곳, 시드 고정) + 그려 보기 2곳(숨은 표식 est-range).
- 실거래 차트는 `/pro`의 원본 지도 스냅샷이 아니라 카드·가격 기준과 같은 사실 `trade.{band}.sales_36m`(D314 확정 — 해제·직거래 제외).
  `/pro` 인스펙터의 실거래는 원본 지도 스냅샷(public/data/map — 원본 서버가 내보낸 날의 단지별 실거래)이라 **건수가 다를 수 있다**: 기간(스냅샷 날짜 vs 이 앱 36개월 창 끝),
  단지 연결(원본 단지 신고 PNU vs 이 앱 aptSeq·K-apt 매칭), 직거래·해제 처리, 같은 자리 옛 단지 기록(P49 `originPrevious`)이 서로 다르다. 새 흐름 화면끼리(카드 = 상세)는 같은 사실이라 같다(테스트).

## 3-1. 로드뷰 링크(A07b B-2, D320)

- 주소 형식: `https://map.kakao.com/link/roadview/{위도},{경도}`(WGS84). 출처: 카카오 지도 API 가이드 "지도 URL › 로드뷰 바로가기"(https://apis.map.kakao.com/web/guide/#roadviewurl, 2026-12-01 확인 — 좌표 또는 장소 ID로 로드뷰를 바로 여는 URL).
- 좌표 = 단지 대표점(앱 지도와 같은 점, `complex-points.json` — 원본 지도 필지 경계 대표점 또는 GIS 건물 중심점, 지오코더 아님). 점이 없는 단지(69곳)는 링크를 숨긴다.
- 새 창(`target="_blank" rel="noopener noreferrer"`), 카카오 키·SDK 없음, 아무것도 저장하지 않음(그냥 링크). 코드 `src/app/complex/roadview.ts`.
- 살 수 있나 표 = `computeListupMoney`·`computeFunding`·`fundsNeeded` 직접 호출과 같음(tests/app/complex/AffordSection, N1c·N2c × 2곳). 규칙 숫자(LTV·DSR %·금리)는 화면에 없고 결과 금액만 '확인 전' 배지와 함께.

## 4. 크기 (check:dist `SCREEN_BUDGETS.complex`, D316)

| 값 | 측정(A07-2) | 상한 |
|---|---:|---:|
| 자기 몫(`/profile`과 함께 쓰는 묶음 제외) | 74.1KB | 80 |
| 전체(지연 묶음 제외) | 145.0KB | 160 |
| 늦게 불러오는 것까지(설명 12.7 + 아래쪽 섹션 26.2 + 차트 22.1 + 미니 지도·MapLibre 302.2) | 508.2KB | 585(+15%) |

`/` 첫 화면 묶음에 `src/app/complex/`·MapLibre 없음(ENTRY_FORBIDDEN_MODULE_PREFIXES).

## 5. 표본 4곳(화면 검사·테스트 — tests/app/complex/samples.ts = scripts/review/quickRoutes COMPLEX_SAMPLE_ROUTES)

① 은마 `kapt-A13583507` ② 강남자곡힐스테이트 `kapt-A10027985` ③ 골든카운티 `aptseq-11680-4795`(N1c·N2c 가격 자료 없는 묶음) ④ 강남역 우정에쉐르 `OF-1168010100-69ae6031`(N3c 등급 상한 B)
