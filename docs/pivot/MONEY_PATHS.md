# MONEY_PATHS — 최대 매입가 구간을 만드는 곳 (A06-0 A-1, D301)

최대 매입가 구간(만 원)은 확인된 돈 칸(현금·대출·소득·지금 집·처분 구간)으로 A02 `deriveMaxPriceBand`(lib/intakeMaxPrice — 지금 자금 모델을 구간 양 끝으로 두 번)가 만든다. 새 공식은 없다.

## 1. A05 끝(고치기 전)

| 쓰는 곳 | 함수 | 입력 칸 | 금리 자료 | 상품 자료(주담대·신용) | 프리셋 N1c~N4c 구간 |
|---|---|---|---|---|---|
| `/profile` 최대 매입가 카드 | `deriveMaxPriceBand` 직접 | **확인 안 된 칸까지** 모든 값 | 받은 뒤(실패면 없이) | 없음(`products: null`) | 아래 표 2절 "상품 없음" |
| `/list` | `src/lib/listupMoney.ts listupMoneyOf` | 확인된 칸 | 받은 뒤(실패면 없이) | 없음(`products: null`) | 같음 |
| `review:listup`(H-68 검토 문서·기대 결과) | `listupMoneyOf`(scripts/listup/presets) | 확인된 칸 | 파일 | **있음**(mortgage·credit) | 아래 표 "상품 있음" |
| A02 `deriveMaxPriceBand` 테스트(tests/pivot/intake-maxprice) | `deriveMaxPriceBand` 직접 | 원래 판 N1~N4 모든 값 | 파일 | 있음 | (엔진 직접 호출과 대조하는 시험 — 화면 경로가 아님) |

## 2. 프리셋 4개 — 상품 있음/없음 (금리 파일 있음, 만 원)

| 프리셋 | 상품 있음 | 상품 없음 | 차이 | 금리 파일도 없을 때(참고) |
|---|---|---|---|---|
| N1c 신혼 실거주 | 76,500 ~ 94,400 | 76,500 ~ 94,400 | 0억 | 77,000 ~ 95,100 |
| N2c | 161,200 ~ 184,700 | 161,200 ~ 184,700 | 0억 | 161,800 ~ 185,300 |
| N3c | 20,000 ~ 30,000 | 20,000 ~ 30,000 | 0억 | 20,000 ~ 30,000 |
| N4c | 10,000 ~ 20,000 | 10,000 ~ 20,000 | 0억 | 10,000 ~ 20,000 |

- 상품 자료는 사용자가 `/pro` 설정에서 상품을 **골랐을 때만**(selectedProducts) 금리·금융권·고정형 여부로 결과를 바꾼다. 프리셋은 고른 상품이 없어 차이가 0이다.
  `/pro`에서 상품을 고른 사용자라면 A05의 `/list`·`/profile`(상품 없음)과 검토 문서(상품 있음)가 달라질 수 있었다.
- 금리 파일을 못 받으면(오류) 규칙 가정 금리로 계산해 0.05~0.07억 달라진다 — 그래서 금리도 받은 뒤 계산한다.

## 3. A06-0 이후(한 곳)

| 쓰는 곳 | 부르는 것 |
|---|---|
| `/profile` 카드 | `src/lib/useListupMoney.ts useListupMoneyCalc` → `computeListupMoney` |
| `/list` | `src/app/listup/useListup.ts useListupMoney` → `useListupMoneyCalc` → `computeListupMoney` |
| `review:listup` | `scripts/listup/presets.ts` → `computeListupMoney`(rules·rates·products 파일) |

- `computeListupMoney(fields, sections, { rules, asOf, rates, products })` — 확인된 칸만, 상품은 늘 배열.
- 화면은 규칙·금리·상품을 **모두 받은 뒤** 계산하고, 받는 동안은 '계산 중'(상품 없이 계산한 값을 잠깐 보여 주지 않음). 금리·상품 파일 오류면 없는 것으로 계산.
- 고른 방식: **상품 자료를 쓰는 방식**. 상품 파일은 화면 묶음이 아니라 정적 데이터라 `/list`·`/profile` 묶음 상한(D303)에 들지 않는다.
- 기대 결과(tests/listup/expected)·LISTUP_PRESETS.md는 바뀌지 않았다(프리셋 값이 같음).
- 구간 끝 금액 표기는 두 화면 모두 소수 한 자리 **내림**(`formatBudgetEdge` — 76,500 → 7.6억).
- 시험: tests/listup/money-single-path(호출 지점 + 프리셋 4개 `/profile` 글 = `/list` 훅 값 = review 값).
