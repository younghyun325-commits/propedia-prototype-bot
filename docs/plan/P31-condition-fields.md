# P31 조건 프로필 필드 대응표 · 마이그레이션 규칙 · 개수 세기 정의

작성 2026-11-20(P31). 코드 원본: `src/engine/conditions/`(types·fields·merge·profile·derive·relax·share·notice·schema), `src/engine/matchCount.ts`,
store 연결 `src/lib/conditionProfileStore.ts`, 계산 묶음 `src/lib/conditionProfileModel.ts`·`useConditionCalc.ts`.

## 1. 구조 한 줄

계산 원본은 **지금처럼 store 섹션**이다. 조건 프로필(`conditionProfile`, persist v9)은 같은 값에 **출처·잠금·확인·이력**을 붙인다.
값은 섹션과 늘 같게 둔다(칩·질문 3개는 섹션에 쓰고, 자세히 입력(setSection)으로 바뀐 값은 프로필이 따라간다 — `reconcileProfile`).
그래서 기존 저장값을 옮겨도 화면 숫자가 바뀌지 않는다(tests/p31-migration "옮기기 전후 숫자 같음").

첫 화면 묶음에는 엔진·zod를 넣지 않으려고 store는 저장만 하고(v8 → v9 migrate는 `conditionProfile: null` = 옮기기 전),
처음 쓰는 화면(칩 바·요약 패널 칩·질문 3개)이 `ensureProfile`/`useConditionProfile`로 섹션에서 만든다.

## 2. 필드 대응표

키는 지금 store 키 그대로다. 새로 생긴 값만 새 키(모두 선택 필드라 v8 저장값에는 없다).

| 조건 | 지금 store 키(섹션 값) | 조건 키 | 종류(kind) | allowAi | allowLink | sensitive | v8 기본값 |
|---|---|---|---|---|---|---|---|
| 활용 방식 | `listing.use` | `listing.use` | required | 예 | 예 | 아니오 | `'live'` |
| 집 종류 | `listing.assetTypes` | `listing.assetTypes` | required | 예 | 예 | 아니오 | `['apartment']` |
| 평형대(아파트, 여러 개) | `regions.band`(S12 표 기준) + **새** `regions.bands`(2개 이상일 때) | `regions.band` | required | 예 | 예 | 아니오 | 없음(자동: S06 고른 단지 → 30평대) |
| 면적 구간(오피스텔, 여러 개) | `regions.officetelBand` + **새** `regions.officetelBands` | `regions.officetelBand` | required | 예 | 예 | 아니오 | 없음(자동: S06 → O2) |
| 관심 동 | **새** `conditions.dongs`(법정동 10자리) | `conditions.dongs` | required | 예 | 예 | 아니오 | 없음(= 강남구 전체) |
| 선호 조건(항목마다) | `conditions.preferences`(교육 밖)·`preferences.education`(교육, 기준 포함) + **새** `preferences.levels`('있으면 좋음'만 저장) | `pref.<id>` 값 `{selected, level}` | preference | 예 | 예 | 아니오 | `{selected:false, level:'must'}` |
| 입주·매입 시기 | **새** `conditions.moveIn` | `conditions.moveIn` | reference | 예 | 예 | 아니오 | 없음 |
| 보유 자산(합계) | **새** `funding.totalAssetsMan`(질문 3개·칩 값) / 없으면 세부의 합 | `funding.totalAssetsMan` | money | 아니오 | 아니오 | 예 | 없음 |
| 보유 현금·예금 | `funding.cashMan` | `funding.cashMan` | money | 아니오 | 아니오 | 예 | 없음 |
| 처분할 자산 | `funding.disposableAssetsMan` | 같음 | money | 아니오 | 아니오 | 예 | 없음 |
| 돌려받을 보증금 | `funding.returningDepositMan` | 같음 | money | 아니오 | 아니오 | 예 | 없음 |
| 대출 사용 여부 | `funding.loanChoice` | 같음 | money | 아니오 | 아니오 | 예 | 없음 |
| 대출 종류 | `funding.loanTypes` | 같음 | money | 아니오 | 아니오 | 예 | 없음 |
| 연소득 | `loanCommon.annualIncomeMan` | 같음 | money | 아니오 | 아니오 | 예 | 없음 |
| 기존 대출(주담대·신용 한도·기타) | `loanCommon.existingMortgageMan`·`existingCreditLimitMan`·`existingOtherMan` | 같음 | money | 아니오 | 아니오 | 예 | 없음 |
| 신용 구간 | `loanCommon.creditScoreBand` | 같음 | money | 아니오 | 아니오 | 예 | 없음 |
| 가격 기준(실거주·아파트: 최대 매입가 / 그 밖: 보유 자산) | 계산값(`regionsModel.computedMaxPurchase` = `maxPrice.withSelectedLoans`, 또는 `fundingModel.equityMan`). 고정하면 **새** `regions.limitOverrideMan` | `price.limit` | computed | 아니오 | 아니오 | 예 | 자료로 계산(derived) |
| 검토 가격(S09에서 고름) | `funding.chosen.price` | `funding.chosen` | choice | 아니오 | 아니오 | 예 | 없음 |

- 보유 자산 계산: `funding.totalAssetsMan`이 있으면 그 값, 없으면 세부(현금·처분 자산·돌려받을 보증금)의 합(`engine/conditions/fields.ts assetsTotalOf`, `fundingModel.equityMan`도 같은 순서 — v8 저장값에는 합계 값이 없어 지금과 같다).
  S02에서 세부를 고치면 잠기지 않은 합계(질문 3개 구간)는 지우고 세부의 합을 쓴다(`fundingDetailPatch`). 잠긴 합계는 그대로 두고 "자세히 넣은 보유 자산을 더하면 ○○이에요. 바꿀까요?" 제안.
- 선호 조건 '있으면 좋음'은 지역 판정(S12·S13·개수)에 넣지 않는다(`regionsModel.mustEduPrefsOf`). 옮긴 값은 모두 '꼭'이라 숫자가 그대로다.
- 가격 기준 고정값(`limitOverrideMan`)은 아파트 실거주면 `maxPriceMan` 자리, 그 밖이면 `equityMan` 자리에 들어간다(`regionsModel.limitTargetOf`). 고정하지 않으면 지금 계산 그대로.
- 화면 설정(글자 크기·패널 너비·앞으로의 2D/3D)은 조건 프로필에 넣지 않는다(`uiPrefs`).

## 3. 마이그레이션 규칙(v8 → v9)

`profileFromSections(sections)`(engine/conditions/profile.ts):

1. raw(store에 실제로 저장된 값)가 없거나 v8 기본값과 같으면 → `default`, 잠금·확인 없음(점선).
2. 다르면(사용자가 넣은 값) → `user_edited` + 잠금 + 확인(실선).
3. 고른 선호 조건 → `{selected: true, level: 'must'}`(`user_edited`).
4. S09 검토 가격을 골라 두었으면 → `funding.chosen` `user_edited` + 잠금.
5. 보유 자산 세부가 있으면 → 합계는 `derived`(세부의 합, `calcRef: 'assets.detail_sum'`).
6. 평형대를 비워 두었고 S06에서 단지를 골랐으면 → `derived`(그 단지 평형대).
7. 가격 기준 → `derived`(값은 다음 계산에서 `deriveProfile`이 채움).
8. 이력은 "이전 저장값을 새 형식으로 옮겼어요" 한 묶음만(`via: 'migration'`, 줄 없음).

손상 복구(P20 그대로): 큰 틀(fields 객체·history 배열)은 store `salvageState`가, 자세한 형식은 처음 쓸 때 zod(`ConditionProfileSchema`)가 본다.
틀리면 섹션에서 다시 만들고(옮김 기록 없이) 원본은 `propedia-backup-손상-<시각>` 하나, 안내 한 번.

시나리오 4개 옮긴 결과(필드 34개):

| 시나리오 | default | user_edited | derived |
|---|---|---|---|
| baseline(기준) | 24 | 8 | 2 |
| hanyang7_jeonse | 22 | 10 | 2 |
| officetel_wolse | 26 | 6 | 2 |
| boundary(경계값) | 22 | 10 | 2 |

## 4. 합치기 규칙(mergeField·applyChanges)

1. 잠긴 값은 `user_edited`만 바꾼다. 다른 출처는 덮지 않고 suggestion("바꿀까요?").
2. 필수 조건에서는 `derived`가 `llm_inferred`보다 우선. 선호 조건에서는 `llm_inferred`를 그대로 쓴다.
3. 우선순위(user_edited > user_stated > derived > llm_inferred > default)가 같거나 높으면 바꾼다.
4. 값이 바뀌면 잠기지 않은 파생 필드만 다시 계산 대상(`recompute`), zod 형식 검사, 이력 한 줄. 여러 필드는 한 묶음(되돌리기는 묶음 단위, 이력 최대 100묶음).

P39(AI 붙여 넣기·`#c=` 링크)는 이 함수와 `serializeForShare`(돈 필드는 늘 뺌)를 그대로 쓴다.

## 5. `countMatchingComplexes` 정의(P32 약속: 이름·인자·반환 모양 유지)

`countMatchingComplexes(profile, data): Calc<{ total: number; byDong: Record<string, number> }>`(src/engine/matchCount.ts).

지금 `src/engine/regions.ts`의 "가격·교육 모두 만족"을 그대로 쓴다 — `assetRows`(1152행)의 `matches`:

```ts
// src/engine/regions.ts:1152 assetRows
const limit = dep ? (x.equityMan ?? null) : x.maxPriceMan;
...
      const basis = dep ? m.funds_needed : r.mid_man;
      const ge = isGeMatch(m);
      const eduOk = eduPass(m);          // :1062  !m.education || m.education.status === 'pass'
      ...
        matches: ge
          ? false
          : limit === null
            ? m.education && m.education.status === 'fail' ? false : null
            : basis !== null && basis <= limit && eduOk,
```

- 유형(아파트·오피스텔) × 평형대마다 `assetRows(input)`에서 `matches === true`인 단지를 세고, 같은 단지가 여러 평형대에서 맞으면 한 번만 센다.
- 선호 조건 '꼭'만 교육 판정에 넣는다('있으면 좋음'은 세지 않음). 관심 동이 있으면 그 동만.
- 기준 금액이 없으면 0곳 + warning `limit_unknown`(S12 "자금 계획을 먼저" 상태, S13 '이 동' 탭도 "판정 없음").
- 평형대 하나(기존 저장값 모두)에서는 S13 '이 동' 탭 숫자(`dongSummaryOf().matches` = `computeRegions` `mid_basis`, 689행)와 동별로 같다(tests/p31-match-count, 시나리오 4개).

시나리오별 개수: baseline 13곳(역삼 5·논현 3·자곡 2·청담 1·세곡 1·도곡 1) · hanyang7_jeonse 35곳 · officetel_wolse 74곳 · boundary 0곳(limit_unknown).
