# LISTUP_ENGINE — 리스트업 엔진(A04)

조건 프로필(확인된 값만, D277) → 강남구 단지를 **조건 충족 순**으로 늘어놓은 목록 + 빠진 단지와 이유. 점수·순위는 만들지 않는다(결과 타입에 score·rank 칸 없음, 원칙 4).
엔진은 `src/engine/listup/`(순수 — 파일·네트워크·시계 없음), 기기 안에서만 돈다. 화면은 A05.

| 파일 | 하는 일 |
|---|---|
| `types.ts` | 입력·출력 타입(아래 1절) |
| `context.ts` | 한 번 실행의 준비물 — 확인된 프로필 칸 읽기, 판정할 조건, 기존 판정 함수 어댑터(역·건물·규제) |
| `priceBasis.ts` | 가격 기준(D293) |
| `hardFilter.ts` | 대상 평형대·가격 계획, 빠짐 이유 6종 |
| `softJudge.ts` | 조건 10개 판정(✓·✗·?·기준 미정) |
| `sort.ts`·`relax.ts`·`color.ts`·`run.ts` | 정렬·완화 제안·색·실행 함수(A04-2) |

조건 정의 `data-src/listup-conditions.yaml` → `npm run build:listup-conditions` → `src/data/listup/listupConditions.json`(테스트가 같은지 봄).
엔진은 **단지 마스터(complex-master.json)만** 읽는다 — 단지별 사실 파일을 열지 않는다. 그래서 A04에서 마스터에 칸을 더했다(사실 묶음 값 그대로, D283):
`approved_date`(사실 `complex.approved_date`), `summary.est.*.grade`, `summary.trades_36m`(추정 범위가 없는 평형대의 36개월 매매 기록 — 사실 `trade.{band}.sales_36m`, 해제·직거래 제외),
`summary.station_beyond_2km`(가장 가까운 역이 2 km 밖), 머리 `est_grade_cap.officetel`(오피스텔 추정 신뢰도 최고 B). 마스터 gzip 90.3 → 95.7KB(상한 200KB).

## 2. 조건 10개(C-2)

| id | 화면 이름 | 읽는 값(마스터) | ✓ | ✗ | ? | 기준 | 기존 칩 | 기본 |
|---|---|---|---|---|---|---|---|---|
| `price_margin` | 예산 안에 여유 | 가격 기준(3절) | 기준 값 ≤ 구간 하한 × 0.95 | 그 밖, 또는 추정 범위가 구간 상한에 걸침(`range_overlap` "여유 없음") | 가격 기준 없음·돈 구간 없음 | 0.95 | — | 켬 |
| `commute` | 통근 시간 | `commuteFact` | 분 ≤ 허용 분 | 분 > 허용 분 | 자료 없음(**지금 전부**, D295) | 프로필 허용 분 | — | 프로필에 통근이 있을 때 |
| `station_near` | 역 가까움 | `summary.station.dist_m`(직선) | ≤ 500m | > 500m(2 km 밖 포함) | 값 없음 | 500m | `station_near` 500m(같음) | 켬 |
| `large_complex` | 대단지 | `households` | ≥ 1,000 | < 1,000 | 세대수 없음 | 1,000세대 | `large_complex` 1,000(계획서 500 대신 기존 값) | 켬 |
| `newish` | 새 아파트 | `approved_date`(없으면 연도) | 사용승인 + 10년 ≥ 건물 자료 기준일 | 그 밖 | 날짜·연도 없음 | 10년 | `semi_new_10y` 10년(계획서 15 대신 기존 값) | 켬 |
| `school_near` | 초등학교 가까움 | `summary.school.dist_m`(통학구역 학교, 직선) | ≤ 600m | > 600m | 값 없음 | 600m | 없음 — 기존 '초등학교 가까움'(500m)은 가장 가까운 학교라 뜻이 다름(영현 님 확인) | 켬 |
| `academy` | 학원가 | `summary.academy_r1km` | ≥ 100 | < 100 | 값 없음 | 100곳 | `academy` 100(같음) | 켬 |
| `outside_land_permit` | 토지거래허가구역 밖 | 규제 판정(P55 `judgeTypeLens`) | 대상 아님 | 대상 | 모름 | — | `outside_land_permit` | 끔(켰을 때만) |
| `redevelopment` | 정비사업 진행 중 | `summary.redevelopment` | notice | none | out·없음 | — | `in_redevelopment` | 끔(필수·켰을 때만) |
| `fee_level` | 관리비 부담 적음 | `summary.fee_per_m2` | ≤ 기준 | > 기준 | 값 없음 | **null = 기준 미정** → `no_threshold`(개수에 안 셈) | — | 켬(기준을 정하면) |

경계값은 모두 이상/이하(같으면 충족). 역·건물·규제·유형 판정은 기존 함수를 불러 `/pro`와 같은 결과(tests/listup/fit-agreement — 931곳 갈림 0).

## 3. 가격 기준(D293)

1. 그 평형대 추정 범위(p50·80% 하한·상한)가 다 있으면 `estimate`(/pro가 읽는 estimates.json 값 그대로).
2. 없으면 오늘 기준 24개월 안 같은 평형대 매매 3건 이상의 중앙값 `trades`(건수·기간). **해제·직거래는 뺀다**(추정 비교 사례와 같은 규칙) — 그래서 지금 자료로는 해당 평형대가 0개다(직거래를 넣으면 12개 평형대·9곳, 영현 님 확인).
3. 그 밖 `unknown`(빼지 않음, '가격 확인 불가 ?').

견줄 값: 추정은 80% 상한(범위가 다 들어가야 여유), 실거래는 중앙값.

## 4. 하드 필터(D-1)

| 코드 | 조건 | 쓰는 값 |
|---|---|---|
| `TYPE` | 확인된 매물 유형에 단지 유형이 없음 | 프로필 `property_types`, 마스터 `type` |
| `NO_AREA` | 확인된 면적과 겹치는 거래 면적이 하나도 없음(하한 포함·상한 미포함, 거래 면적 자료가 없으면 안 뺌) | 프로필 `area_m2`, 마스터 `area_types_m2` |
| `PRICE` | 대상 평형대 모두 가격 기준이 구간 **상한**보다 큼(추정은 80% 하한 > 상한, 실거래는 중앙값 > 상한) | 최대 매입가 구간(lib/listupMoney → `deriveMaxPriceBand`), 가격 기준 |
| `REG` | 활용이 나중 입주·임대이고 토지거래허가 대상 아파트(신호등 규제 판정 `regulationOfFor` severity block) | 규칙 id `land-permit-seoul-apt`, `rule_status` = regulations.json `verified`(지금 verified — D264 일괄 승인) |
| `COMMUTE` | 통근 값이 ok이고 허용 + 10분 초과(INF-03) | `commuteFact`(지금 작동하지 않음, D295) |
| `MUST` | 필수 조건이 ✗ | 소프트 판정. ? 이면 빼지 않고 `mustUnknown` |

확인 안 된 칸·빈 칸은 그 필터를 건너뛴다. 여러 이유가 걸리면 모두 적는다. 필수 조건 칩은 뜻이 같은 조건만 쓴다(`MUST_CHIP_TO_COND`: 역 가까움·대단지·준신축 → 새 아파트·학원가·토지거래허가구역 밖·정비사업),
나머지(초품아·초등학교 가까움·신축 5년 등)는 `ignoredProfile`(`no_condition`).

## 0. 기존 칩 기준값(A04-0 조사, 2026-12-01 — `listup-conditions.yaml`을 정하기 전)

| 칩(id) | 기존 기준값 | 정의한 곳 | 읽는 자료 | 비고 |
|---|---|---|---|---|
| 역 가까움(`station_near`) | 500m(칩 300·500·700·1,000, 직선) | `src/config/station.ts` `STATION_DEFAULT_M` | complex-station.json(가장 가까운 역 대표점) | P47 D119 |
| 신축(`new_5y`) | 5년 | `src/engine/preferenceJudge.ts` `PREF_JUDGE_PARAMS.new_5y` | complex-buildings.json 대표 사용승인일 + as_of | P47 D122 |
| 준신축(`semi_new_10y`) | 10년 | 같은 곳 `semi_new_10y` | 같음 | 계획서 '새 아파트' 기본 15년과 다름 |
| 대단지(`large_complex`) | 1,000세대 이상 | 같은 곳 `large_complex` | complexes.json households | 계획서 기본 500세대와 다름 |
| 초품아(`elementary`) | 300m(칩 200·300·400) | `src/config/education.ts` `EDU_ITEMS` | 통학구역 학교까지(못 찾으면 가장 가까운 초등학교) | P17 |
| 초등학교 가까움(`elementary_walk`) | 500m(칩 300·500·800·1,000) | 같은 곳 | **가장 가까운** 초등학교까지 | 사실 `edu.school.dist_m`(통학구역 학교)과 뜻이 다름 |
| 중학교 가까움(`middle_walk`) | 800m | 같은 곳 | 가장 가까운 중학교 | |
| 학원가(`academy`) | 1km 안 100곳 이상(칩 30·50·100·200) | 같은 곳 | complex-education.json academies.r1000 | 계획서 기본과 같음 |
| 도서관(`library`) | 800m | 같은 곳 | 가장 가까운 도서관 | |
| 토지거래허가구역 밖(`outside_land_permit`) | (기준값 없음 — 판정) | `src/engine/typeLens.ts` | 신호등 규제 입력의 토지거래허가 상태(P30 landPermitStatus) | P55 |
| 정비사업 진행 단지(`in_redevelopment`) | (기준값 없음 — 판정) | 같은 곳 | 대표점 × 계획 사업 구역(planOutlook) | P55 |
| 오피스텔(`officetel_only`) | (판정) | 같은 곳 | 집 종류 | P55 |
