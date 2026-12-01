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

## 1. 입력·출력

```ts
listupRun(profile: ListupProfile, data: ListupData, opts?: { secondary?: SecondaryKey; today?: string; enable?: ListupCondId[] }): ListupResult
ListupProfile = { fields: IntakeFields /* 확인 여부 포함 — 엔진이 확인된 칸만 씀 */; money: ListupMoney | null }
ListupMoney   = { lowMan, highMan /* 최대 매입가 구간(만 원) */, ownMoneyMan /* 대출 없이 쓸 돈 */, loan, unverified }   // src/lib/listupMoney.ts listupMoneyOf(fields, base, ctx) — 확인된 돈 칸으로 deriveMaxPriceBand
ListupData    = { master: ComplexMasterFile; conditions: ListupConditions; commute: Record<hubId, HubFile | null>; regulations: RegulationsFile | null }
ListupResult  = { items, excluded, sortSpec, sortSentence, sortNote?, relax, relaxNote?, skippedConditions, usedProfile, ignoredProfile, dataAsOf, counts }
```

- 계획서의 `listupRun(profile, data)` 모양 그대로이되, 최대 매입가 구간은 엔진 밖(lib — 규칙·금리·상품 자료가 필요)에서 만들어 `profile.money`로 넣는다. `today`가 없으면 마스터 `built_at`(엔진은 시계를 읽지 않음).
- `ListupItem`: `cx_id`·`url_id`·`name`·`bjd`·`dong_name`·`type`·`fitAreas`·`priceBasis`·`priceNote?`(`range_overlap`)·`gradeCap?`(오피스텔 'B')·`conds`·`metCount`·`unmetCount`·`unknownCount`·`mustUnknown`·`ruleStatus?`. **score·rank 없음.**
- `ExcludedItem`: `cx_id`·`url_id`·`name`·`dong_name`·`type`·`reasons[{code, fact_ids, detail, rule_id?, rule_status?}]`(1개 이상).
- `ignoredProfile.reason`: `unconfirmed`(확인 전) · `empty`(비어 있음) · `no_condition`(필수 칩인데 같은 뜻 조건이 없음 — 계획서 두 값에 하나 더함).
- `softJudge`는 계획서의 `(cx, facts, profile, conds, today)` 대신 `(cx, ctx, plan)` — 실행 준비물(`buildContext`)과 가격 계획을 받는다(단지마다 어댑터를 다시 만들지 않으려고).
- 읽기 도우미: Node `scripts/listup/loadData.ts`(테스트·검토), 브라우저 `src/app/listup/loadListupData.ts`(A05용 — 마스터는 부를 때 한 번, 통근은 목적지 하나만, 첫 화면 묶음에 없음).

## 2. 조건 10개(C-2)

| id | 화면 이름 | 읽는 값(마스터) | ✓ | ✗ | ? | 기준 | 기존 칩 | 기본 |
|---|---|---|---|---|---|---|---|---|
| `price_margin` | 예산 안에 여유 | 가격 기준(3절) | 기준 값 ≤ 구간 하한 × 0.95 | 그 밖, 또는 추정 범위가 구간 상한에 걸침(`range_overlap` "여유 없음") | 가격 기준 없음·돈 구간 없음 | 0.95 | — | 켬 |
| `commute` | 통근 시간 | `commuteFact` | 분 ≤ 허용 분 | 분 > 허용 분 | 자료 없음(**지금 전부**, D295) | 프로필 허용 분 | — | 프로필에 통근이 있을 때 |
| `station_near` | 역 가까움 | `summary.station.dist_m`(직선) | ≤ 500m | > 500m(2 km 밖 포함) | 값 없음 | 500m | `station_near` 500m(같음) | 켬 |
| `large_complex` | 대단지 | `households` | ≥ 1,000 | < 1,000 | 세대수 없음 | 1,000세대 | `large_complex` 1,000(계획서 500 대신 기존 값) | 켬 |
| `newish` | 새 아파트 | `approved_date`(없으면 연도) | 사용승인 + 10년 ≥ 건물 자료 기준일 | 그 밖 | 날짜·연도 없음 | 10년 | `semi_new_10y` 10년(계획서 15 대신 기존 값) | 켬 |
| `school_near` | 배정 초등학교 가까움(A05-0 D298) | `summary.school.dist_m`(통학구역 학교, 직선) | ≤ 600m | > 600m | 값 없음 | 600m | 없음 — 기존 '초등학교 가까움'(500m)은 가장 가까운 학교라 뜻이 다름(영현 님 확인) | 켬 |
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

### 3-1. 가격 묶음 `priceGroup`(A05-0, D296)

| 값 | 조건 | 화면(A05 `/list`) |
|---|---|---|
| `known_fit` | 가격을 아는 평형대 중 **하나 이상**이 최대 매입가 구간 상한 이하 | 위쪽 "예산 안에서 맞는 단지" |
| `unknown_only` | 가격을 아는 평형대가 **모두 상한 초과**이거나 **하나도 없고**, 가격을 모르는 평형대(또는 평형 자료 없음)만 남음 | 아래쪽 "가격 자료가 없는 단지"(접힘) |
| `no_budget` | 확인된 돈 구간이 없음(가격 판정 안 함) | 묶음 나누지 않음 |

- 아는 평형이 모두 초과 + 모르는 평형 있음 → `price_margin` 미충족(`note`·`priceNote: known_areas_over_budget`, 값 = 가장 싼 아는 평형의 기준 값), `unknownAreas`에 모르는 평형대. 빼지 않는다.
- 정렬은 묶음 안에서만(`known_fit` → `unknown_only`), `counts.knownFit`·`counts.unknownOnly`.
- 완화 제안 기준: `opts.relaxBasis`(`all` 기본 · `known_fit` — 돈 구간이 있으면 known_fit 수가 0~2곳일 때, 다시 센 수도 known_fit). 화면은 `known_fit`.
- 화면 유형 탭(아파트·오피스텔)은 엔진이 아니라 화면 규칙(src/app/listup/defaultTab.ts, D297).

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

## 5. 정렬(G)

1. 충족(✓) 많은 순 → 2. 미충족(✗) 적은 순 → 3. 보조 기준 하나(기본 `commute` 통근 짧은 순 · `price_margin` 구간 하한 − 가격 기준 큰 순 · `households` 세대수 많은 순 · `newish` 준공 최근 순, 모르면 뒤로) → 4. 단지 이름 가나다순(마지막은 id).
확인 불가(?) 개수는 정렬에 쓰지 않는다. 기본 `commute`인데 통근 값이 있는 단지가 하나도 없으면(지금) `price_margin`으로 바꾸고 `sortNote` "통근 자료가 없어 가격 여유 순으로 나눴어요."
`describeSort` 예: "충족한 조건이 많은 순이에요. 같으면 못 맞춘 조건이 적은 순, 그다음 가격 여유가 큰 순이에요." — 금지어·순위 표현 없음(테스트). 번호를 붙이지 않는다.

## 6. 완화 제안(H)

남은 단지가 0~2곳일 때만. 한 번에 하나씩 한 단계: `commute_plus10`(통근 값이 있을 때만 — 지금은 안 함) · `area_one_step:down`/`up`(평형대 경계 49.5·82.5·115.5㎡) · `must_to_optional:<칩>` · `add_officetel` · `add_apt`.
**돈 조건은 풀지 않는다.** 늘어나는 것만, 많이 늘어나는 순(같으면 이 순서) 최대 3개. 문장 "필수 조건 '대단지'를 선택으로 바꾸면 7곳이 나와요."(숫자는 다시 센 결과).
늘어나는 것이 없으면 `relaxNote` "돈 조건 말고는 풀어도 늘어나지 않아요."

## 7. 색 `toFitColor`(color.ts — A07 미니 지도·리스트 공용, /pro fit.ts는 그대로)

| 순서 | 조건 | 색 |
|---|---|---|
| 1 | 빠진 단지 | 빨강 |
| 2 | 가격 기준을 모름(평형 자료 없음 포함) 또는 판정 조건이 모두 ? | 회색 |
| 3 | 필수 조건 ?, 가격 범위가 구간 상한에 걸침, 돈 구간 없음 | 노랑 |
| 4 | 대출을 쓰고 가격 기준 값 > 대출 없이 쓸 돈 | 파랑 |
| 5 | 그 밖 | 초록 |

선택 조건의 ✗는 색을 바꾸지 않는다(기본 판정 조건은 사용자가 고른 것이 아니라서 — fit.ts도 고른 조건만 색에 씀).

## 8. 지금 작동하지 않는 것

- 통근(`commute`, 하드 필터 `COMMUTE`, 완화 `commute_plus10`, 보조 기준 통근): 목적지별 파일이 모두 `empty` — 오디세이 저장 허용(H-66) 전(D295). 직선거리로 대신하지 않는다.
- 관리비(`fee_level`): 기준 미정(threshold null) + 값 0곳(공공데이터포털 코드 30) → `no_threshold`.
- 실거래 대체 가격 기준(D293): 해제·직거래를 빼면 해당 평형대 0개 — 지금은 추정 범위가 없는 평형대가 모두 '가격 확인 불가'.
- 정비사업·토지거래허가구역 밖: 기본 꺼짐(필수 조건이나 A05 조건 칩으로 켬).

## 9. 검토·기대 결과

`npm run review:listup` → docs/review/LISTUP_PRESETS.md + tests/listup/expected/<N1~N4, N1c~N4c>.json(`human_checked: null` — 영현 님 확인, 관문 H-68). verify의 `review:listup --check`가 다르면 실패.
강남구 전체 실행 중앙값 약 6.6ms(목표 50ms, 실패 기준 200ms — tests/listup/perf).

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
