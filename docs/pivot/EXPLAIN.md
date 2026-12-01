# EXPLAIN — 리스트 카드 설명 문장과 숫자 가드 (A06)

리스트 카드의 설명 자리(`data-slot="explain"`)에 2~3문장을 넣는다. 문장은 **정해 둔 문장 틀에 사실 값만 넣어** 만들고(LLM 없음), 모든 문장은 **숫자 가드**를 통과해야 한다.
LLM 2단계(원칙 1 개정 H-62 승인 뒤)는 [EXPLAIN_LLM_PLAN.md](EXPLAIN_LLM_PLAN.md) — 같은 가드를 그대로 쓴다.

## 1. 기존 장치 확인 (A06-2 D-1)

P54 '나에게 중요한 것' 한 줄 요약(`src/domain/purposeView.ts summaryTemplateOf` + 문구 `src/lib/purposeViewCopy.ts SUMMARY_TEMPLATE_TEXT`):
- 문장 틀 = 번호 → **고정 문장** 표(문구 파일 한 곳), 고르기 = 코드의 "위에서부터 처음 맞는 줄"(if 사슬), 2문장째만 함수(`summarySecond(이름)`)로 이름 하나를 넣음.
- 자리 채우기 문법·계산 값 자리가 없다(숫자를 넣지 않는 문장). 금지어는 `lib/wording forbiddenIn`(목적 문구는 `forbiddenInPurpose`)으로 시험이 본다.

이번 A06은 **같은 방식**을 쓴다 — 틀 글은 한 곳(data-src/explain-templates.yaml → explainSpec.json), 언제 쓰는지는 코드 표(`src/engine/explain/templates.ts WHEN`), 위에서부터 고름(`pick.ts`), 금지어는 `forbiddenIn`.
기존 장치에 숫자 자리가 없어서 그 위에 **얇은 층**만 더했다: `{자리}` 채우기(사실 id·변수·계산 자리 + 형식 7가지)와 정해 둔 계산 함수 4개. 글을 실행하지 않는다(eval 없음). P54 문구·장치는 바꾸지 않았다.

## 2. 한국어 금액·수치 읽기 — `src/engine/shared/krw.ts` (D305)

| 함수 | 하는 일 |
|---|---|
| `formatMan`·`formatManShort`·`formatEokApprox` | 기존 lib/money 그대로 다시 내보냄(화면마다 금액 모양이 같게) |
| `formatKrw(원)` | `formatEokApprox(원 ÷ 1만)` — "약 15.5억" |
| `parseKrw(글)` | 금액 하나 → `{ won, approx, raw }` 또는 null |
| `parseKrwRange(글)` | "15억~16억"·"15~16억"·"15억에서 16억" → `{ low, high }` |
| `parseQuantity(문장)` | 문장 속 모든 수치(원·%·㎡·평·m·분·세대·연도·년 차·개수·층·날짜·맨 숫자) |

읽기 규칙: 억 다음 큰 단위 없는 숫자는 만 원 단위("3억5000"), 한 자리 숫자 하나면 천만 단위("15억 5" = 15억 5천만 — 통화 관행), 만 다음은 원 단위("23만 4천 원").
'약'·'정도·쯤·안팎·가량·내외'면 approx. 맨 숫자·음수·1조 이상은 null. 한국어 수사는 원 계열에서만(일~구는 뒤에 십·백·천·만·억이 올 때만).
시험: tests/engine/shared/krw.test.ts — 지시 B-2 표 25줄, 범위 5가지, 단위별, 무작위 1만 개 왕복(±500만 원, 시드 고정).

## 3. 숫자 가드 — `src/engine/explain/guard.ts`

`guardSentences({ sentences, facts, listupItem?, budgetBand?, today?, templates?, vars? }) → { ok, failures[{ index, code, detail }] }` — 결과만 돌려준다(대체는 부르는 쪽).
순수 함수(파일·fetch·Date·eval 없음)라 브라우저·서버가 같이 쓴다. 사실 id 틀·막는 말·문장 틀은 `src/data/explain/explainSpec.json`(`npm run build:explain`, 원본 data-src/fact-ids.yaml·explain-banned.yaml·explain-templates.yaml).

검사 순서:
1. 문장 수 2~3개(`SENTENCE_COUNT`, D306)
2. 문장 하나 60자 이하(`TOO_LONG`)
3. 말: 기존 금지어 `forbiddenIn`(`FORBIDDEN_WORD`) · 순위·최상급(`RANK_WORD`, 기존 금지어와 겹치면 기존 쪽) · 도보·걸어서·'○분 거리'(`WALK_WORD`)
4. 사실 id: 문장마다 1개 이상(`MISSING_FACT_ID`), 목록에 있음(`UNKNOWN_FACT_ID`). 엔진 결과는 `listup.*`(fact-ids.yaml "엔진 결과" 묶음 — price_margin·price_group·price_note·unknown_count)
5. 확인 전 규칙(`rule.*` unverified)이 근거인데 문장에 숫자가 있으면 `UNVERIFIED_RULE_NUMBER`
6. 숫자 대조(parseQuantity로 모두 꺼냄) — 후보: 근거 사실 값(ok·partial·stale만) · 계산 값(문장 틀 정의로 **다시 계산**한 값 — 다르면 `NUMBER_MISMATCH`) · 고정 숫자(문장 틀 글 · 근거 id 속 평형대 이름 · 조건 기준값)
   - 맞는 후보가 있으면 통과 → 근거 사실이 쓸 수 없는 상태면 `FACT_NOT_OK` → 같은 종류의 사실·계산 값이 있는데 다르면 `NUMBER_MISMATCH` → 헷갈리기 쉬운 단위 짝이면 `UNIT_MISMATCH` → 그 밖 `NUMBER_NOT_IN_FACTS`

허용 오차(D307):

| 단위 | 오차 |
|---|---|
| 원(1억 이상) | ±500만 원(억 소수 1자리 반올림) |
| 원(1억 미만) | ±5천 원(만 원 단위) |
| m | 10의 배수로 쓴 값 ±5m, 아니면 같음 |
| %·㎡ | ±0.05 |
| 세대·개수·층·연도·년 수·분·평 | 같음 |
| 날짜 | 연·월(·쓴 일)까지 같음 |

**지시 표와 다른 한 곳**: "억 소수 1자리 → ±5천만 원"이면 사례 1("약 16억" vs 15.8억)이 통과해 지시 기대(NUMBER_MISMATCH)와 어긋난다 — 0.1억의 반올림 범위인 ±500만 원으로 정했다.
'약'이 붙어도 오차는 같다. '도보·걸어서' 문장의 '분'은 걸어서 재는 시간 주장이라 `NUMBER_NOT_IN_FACTS`(단위 틀림 아님).

계산 함수 목록(문장 틀 `compute`는 이것만 — `src/engine/explain/spec.ts COMPUTE_FNS`): `yearsSince(연월, 오늘)` 만 년 수 · `marginBelowLow(구간 아래쪽, 가격)` · `overLow(가격, 구간 아래쪽)` · `round10m(m)`.

실패했을 때: 화면은 그 카드의 설명 자리를 비우고 개발 모드에서만 콘솔에 코드를 남긴다(사용자에게는 아무것도 안 보임). 이번 단계 문장은 모두 문장 틀에서 나오므로 문장 틀 결과가 가드를 못 넘으면 **시험 실패**.

공격 사례(tests/engine/explain/guard-attacks.test.ts): 지시 표 34개 + 6개 = 40개, 모두 기대대로(통과해야 할 16개 통과 · 막아야 할 24개 기대 코드).

A06-2에서 더한 대조 후보: 리스트업 항목의 조건 기준값(통근처럼 프로필에서 온 기준 포함), 사실 id 뜻에 든 숫자(`transit.station.beyond_2km` = 2km — config/station `TRANSIT_MAX_M`),
엔진 결과 `listup.price_basis`(실거래 대체 가격 중앙값·건수).

## 4. 문장 틀 — data-src/explain-templates.yaml (24개)

| id | 묶음 | 언제 | 문장(견본) |
|---|---|---|---|
| T01_price_in_band | price | known_fit · 추정 · 추정 중심 ≤ 구간 위쪽 | 시세 추정(30평대) 약 16.4억으로 예산 구간 안에 들어와요. |
| T02_price_margin | price | known_fit · 가격 기준 값 ≤ 구간 아래쪽(T01이 맞으면 2번째 후보) | 예산 구간 아래쪽보다 약 6천만 원 낮아요. |
| T03_range_overlap | price | 주의 range_overlap | 예산이 시세 추정 범위 안에 걸려 있어 여유가 없어요. |
| T04_known_over_budget | price | 주의 known_areas_over_budget | 아는 평형은 예산을 넘고, 40평대 이상은 가격 자료가 없어요. |
| T05_trades | price | 실거래 대체 가격 | 최근 실거래 중앙값(30평대, 5건) 약 16.1억이에요. |
| T06_price_unknown | price | 가격 기준 모름 | 시세 추정과 최근 실거래가 부족해 가격을 판단하지 못했어요. |
| T07_no_budget | price | 돈 구간 없음 | 현금·소득 구간을 확인하면 예산과 비교해 드려요. |
| T22_price_estimate | price | 그 밖 추정(더함 — 중심이 구간 위쪽보다 높은데 주의 표시가 없을 때) | 시세 추정(30평대)은 약 16.4억이에요. |
| T13_commute | strength | 통근 맞음(지금 자료 없음 — 견본으로만) | 강남역까지 대중교통 약 24분이에요. |
| T10_station | strength | 역 가까움 맞음 | 가장 가까운 역까지 직선거리 320m예요. |
| T11_school | strength | 배정 초등학교 가까움 맞음 | 배정 초등학교까지 직선거리 410m예요. |
| T08_large_complex | strength | 대단지 맞음 | 2,123세대 대단지예요. |
| T09_newish | strength | 새 아파트 맞음 | 2018년 준공, 준공 후 8년이에요. (준공 후 n년 = yearsSince(사용승인 연월, 오늘) 지난 해 수 — A07-0 D311) |
| T12_academy | strength | 학원가 맞음 | 반경 1km 안에 학원이 120곳 있어요. |
| T14_redevelopment | strength | 정비사업(켠 경우) 맞음 | 계획 사업 구역 안 단지예요(3/9단계 정비구역 지정·정비계획 결정). |
| T21_pub_price | strength | 공시가격 있음(다른 강점이 없을 때만) | 2026년 공시가격은 30평대 약 12.1억이에요. |
| T23_households · T24_approved | strength(채우기, 더함) | 2번째 문장이 없을 때 사실만 | 2,123세대 단지예요. · 2018년 준공, 준공 후 8년이에요. |
| T17_land_permit_live | caution | 엔진이 토지거래허가를 본 단지(ruleStatus) + 실거주 — 카드 주의 줄과 같은 규칙 | 토지거래허가구역이라 실거주 조건으로 허가가 필요해요. |
| T18_grade_cap | caution | 오피스텔 등급 상한 B | 오피스텔 시세 추정은 정확도 등급 B까지만 제공해요. |
| T15_unmet | weakness | 가장 중요한 ✗(필수 먼저, 그다음 조건 표 순서, 가격 제외, 기준값이 있는 조건만) | '대단지' 기준(1,000세대 이상)에 맞지 않아요(742세대). |
| T16_must_unknown | weakness | 필수 조건 ? | 꼭 필요한 조건 '대단지' 자료가 없어 판단하지 못했어요. |
| T19_unknown_many | unknown | ? 3개 이상 | 조건 4개는 자료가 없어 판단하지 못했어요. |
| T20_commute_unknown | unknown | 통근 조건 + 자료 없음 | 통근 시간은 자료를 준비하고 있어요. |

- 지시 표 T01~T21은 모두 있다. 더한 것: T22(추정 일반)·T23·T24(채우기) — 모든 단지가 2문장 이상이 되게.
- T04는 가격 모르는 평형대 **첫 번째**만 문장에 넣는다(근거 id가 그 평형대 하나 — 여러 개면 카드 주의 줄에 모두 있음).
- 개인 돈 값(구간 아래쪽·위쪽 금액·현금·소득)은 문장에 쓰지 않는다(T02는 차이만). 대출·세금 규칙 숫자도 쓰지 않는다(T17은 규칙 이름만).

## 5. 고르는 규칙 — src/engine/explain/pick.ts

1. 1번째: price(T01 → T02 → T03 → T04 → T05 → T06 → T07 → T22 중 처음 맞는 것)
2. 2번째: strength — 필수로 고른 조건의 틀을 맨 앞으로, 그다음 통근 > 역 > 배정 초등 > 대단지 > 새 아파트 > 학원 > 정비사업 > 공시가격. 없으면 T02(1번째가 T02가 아닐 때).
3. 3번째(있을 때만): caution(T17 → T18) > weakness(T15 → T16) > unknown(T19 → T20). 2번째가 없으면 3번째 후보를 당기고, 그래도 2문장이 안 되면 채우기(T23 → T24).
4. 같은 사실 id를 두 문장이 쓰지 않는다.
4-1. (A07-0, D312) 카드·상세에 보이는 주의 줄과 같은 뜻의 틀은 고르지 않는다(`opts.suppress` = `suppressForCautions(주의 줄 종류)`): 예산 넘음 → T04 · 범위 걸림 → T03 · 등급 B → T18 · 토지거래허가 + 실거주 → T17. 그러고도 2문장이 안 되면 채우기(T23 → T24).
5. `explainCard`가 가드까지 부르고 실패면 빈 목록 — 카드는 설명 자리를 비우고 개발 모드에서만 `[explain]` 콘솔 한 줄.

설명 엔진은 `/list` 지연 묶음(`src/app/listup/explainRun.ts` ← `useExplain`, D310 — 카드가 처음 그려진 뒤 세션에 한 번, gzip 12.7KB / 상한 15KB, check:dist).
카드(`ComplexCard`): 처음에는 단지 마스터로 만든 사실(engine/explain/facts `masterFacts` — 마스터 요약 칸은 사실 묶음 값을 옮긴 것)로, 사실 파일을 받으면 그 값으로 다시 만든다.
설명 자리 최소 높이 3줄(`min-h-[3lh]`), 문장마다 한 줄(`<p>` 안 버튼 — 누르면 조건별 보기를 펴고 근거 조건 줄로), 묶음 `aria-label="요약 설명"`. 오늘 = 마스터 built_at(엔진 today와 같음).

## 6. 시험

| 파일 | 본 것 |
|---|---|
| tests/engine/shared/krw.test.ts | 읽기 표·범위·단위·왕복 |
| tests/engine/explain/guard-attacks.test.ts | 공격 사례 40개 |
| tests/engine/explain/spec.test.ts | explainSpec.json = 원본, 순수 함수 |
| tests/engine/explain/templates.test.ts | 틀마다 견본 → 글자 그대로 + 가드 통과, 정의 검사, 가장 긴 값 60자 이하 |
| tests/engine/explain/pick.test.ts | 고르는 규칙 1~5 |
| tests/engine/explain/all-complexes-guard.test.ts | 프리셋 N1c~N4c × 남은 단지 전부 × (마스터만 · 사실 파일) 가드 통과(약 1초 — verify에 그대로) |
| tests/app/listup/explain-card.test.tsx | `/list` 카드 2~3줄·요약 설명·누르면 근거 |

