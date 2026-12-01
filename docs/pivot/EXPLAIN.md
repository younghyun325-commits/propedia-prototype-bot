# EXPLAIN — 리스트 카드 설명 문장과 숫자 가드 (A06)

리스트 카드의 설명 자리(`data-slot="explain"`)에 2~3문장을 넣는다. 문장은 **정해 둔 문장 틀에 사실 값만 넣어** 만들고(LLM 없음), 모든 문장은 **숫자 가드**를 통과해야 한다.
LLM 2단계(원칙 1 개정 H-62 승인 뒤)는 [EXPLAIN_LLM_PLAN.md](EXPLAIN_LLM_PLAN.md) — 같은 가드를 그대로 쓴다.

## 1. 기존 장치 확인 (A06-2 D-1에서 채움)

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
