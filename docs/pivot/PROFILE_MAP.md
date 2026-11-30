# PROFILE_MAP — 계획서 조건 프로필 칸 ↔ 지금 코드 (A02)

**기준:** 계획서 `docs/pivot/PLAN.pdf` 9절 A02(11~13쪽), 코드 `propedia-prototype-bot` A02. 결정 D275~D278(`docs/review/DECISIONS.md`).
코드 위치: 새 칸·값·출처 규칙 `src/domain/intakeProfile.ts`, 추론 `src/domain/intakeInfer.ts`, 붙여넣기 블록 `src/domain/intakeImport.ts`(경로는 `domain/aiAnswer parseAiAnswer` 하나),
최대 매입가 구간 `src/lib/intakeMaxPrice.ts`, 원본 `data-src/profile-bands.yaml`·`inference-rules.yaml`·`commute-hubs.yaml` → `npm run build:intake-data` → `src/data/intake/intakeData.json`.

## 1. 칸 대응

| 계획서 칸 | 뜻 | 값 | 지금 코드 | 처리 |
|---|---|---|---|---|
| `use` | 활용 방식 | live / later / rent | `listing.use`(live·jeonse·wolse, 조건 프로필에 있음) | **이름·값이 다름** — 새 칸 `use`는 store `profile`, `/pro` 쪽으로는 live → live, later·rent → jeonse(`LISTING_USE_OF`). `/pro`에서 바꾸면 jeonse·wolse → rent로 읽음 |
| `cash_band` | 쓸 수 있는 현금 | 1억 단위 구간 | `funding.totalAssetsMan`(만 원 숫자, 돈 칸 — 링크·AI로 안 받음) | **없음 → 새로 더함**(구간 id `c0`~`c10`, 원값 없음) |
| `loan` | 대출 쓸 생각 | 예 / 아니오 | `funding.loanChoice`(설정 계산 화면용, P46부터 묻지 않음) | **없음 → 새로 더함** |
| `income_band` | 세전 연소득 | 8구간 | `loanCommon.annualIncomeMan`(만 원 숫자) | **없음 → 새로 더함**(`i0`~`i7`) |
| `homes` | 지금 집 | none / one_sell / one_keep / two_plus | `mortgage.homes`(엔진 3값 none_or_disposal·first_buyer·keep_one_or_more) | **이름·값이 다름 → 새로 더함**(계산 때 `ENGINE_HOMES`로 바꿈) |
| (처분 금액) | 팔 집에서 들어올 돈 | 1억 단위 구간 | `funding.disposableAssetsMan`(숫자) | **새로 더함** `sell_band`(`one_sell`일 때만) |
| `commute` | 통근 | 목적지 id + 허용 분 | 없음 | **새로 더함**(목적지는 `commute-hubs.yaml` 초안 목록에서만, H-64) |
| `household` | 가구 | 1인 / 부부 / 부부+자녀(수·나이대) / 기타 | 없음("더 알려 주기"에도 없음) | **새로 더함** |
| `move_in_by` | 입주 시기 | 연-월 | `conditions.moveIn`(구간 4개, 참고 칸) | **새로 더함**(연-월, `/pro` 칸은 그대로) |
| `property_types` | 매물 유형 | 아파트 / 오피스텔 | `listing.assetTypes` | **이미 있음**(같은 칸을 읽음) |
| `area_m2` | 전용면적 | 구간 | `regions.bands`·`regions.band`(평형대) | **이름·값이 다름** — 평형대 ↔ ㎡ 범위(`areaOfBands`·`bandsOfArea`, areaBand 경계 49.5·82.5·115.5) |
| `must[]` | 꼭 필요한 조건 | 칩 id 목록 | `pref.*` 중 '꼭'(levels에 없음) | **이미 있음**(같은 칸을 읽음) |
| (추론) | INF-03·04·05 결과 | 분·질문 순서·REG | 없음 | **새로 더함** `commute_cutoff_min`·`call_question_order`·`reg_exclude`(지금은 값만) |

값 모양(계획서 `{value, source, confirmed, rule_id?, at}`): 지금 조건 필드(`engine/conditions/types ConditionField`)에는 `value`·`source`·`confirmed`·`updatedAt`가 있고 `rule_id`가 없다.
새 칸(`IntakeField`)은 `{ value, source, confirmed, rule_id?, at, basis?, why?, needsCheck? }`. 같은 칸을 읽을 때 `at` = `updatedAt`.

**새 칸을 `domain/conditionForm`·`FIELD_DEFS`에 넣지 않은 까닭(D278):** 두 목록이 `/pro` 내 조건 패널 줄·"내 조건 n/m" 수·조건 링크 짧은 키·MCP 양식을 함께 만든다.
넣으면 `/pro` 화면 숫자와 MCP 응답이 바뀐다(지시 "`/pro` 판정·옛 화면 바꾸지 않음"). 그래서 같은 칸은 조건 프로필을 읽고, 새 칸만 store `profile`에 둔다.

## 2. 출처 대응(지금 5종 → 계획서 4종)

| 지금 출처 | 화면 이름(/pro) | 계획서 4종 | 새 흐름 배지(A02-2) | 처음 확인 여부 |
|---|---|---|---|---|
| `user` | 내가 고름 | 사용자 | 직접 입력 | 확인됨 |
| `said` | 내가 말함 | **사용자**(AI 대화에서 사용자가 직접 말한 값 — 남는 1종) | 직접 입력 | 확인 안 됨(맞아요 전) |
| `llm` | AI가 추론 | LLM 메모리 | AI 기억 | 확인 안 됨 |
| `derived` | 답에서 정함 | 추론 | 추론 | 확인 안 됨 |
| `default` | 기본값 | 기본값 | 기본값 | 확인 안 됨 |

남는 1종 `said`는 계획서의 '사용자'에 들어간다(사용자가 말했지만 AI를 거쳐 왔으므로 확인 전으로 둠). `/pro` 조건 프로필의 같은 칸은 출처가 `user`면 확인됨, 그 밖은 확인 안 됨으로 읽는다(저장값은 바꾸지 않음 — `sharedFieldsFrom`).

## 3. 목적 4종 계산(질문 1·4 → `purpose`)

| 질문 1 `use` | 질문 4 `homes` | 목적 | `/pro` 활용 방식 |
|---|---|---|---|
| rent | (무엇이든·빈 칸) | `remote_investor` 원정 투자자 | jeonse |
| live / later | none | `first_home` 무주택 실수요자 | live / jeonse |
| live / later | one_sell · one_keep · two_plus | `move_up` 갈아타기 | live / jeonse |
| 빈 칸 | 무엇이든 | `unset` | 그대로 |
| live / later | 빈 칸 | `unset` | — |

함수 `purposeFromIntake`. 목적은 판정을 바꾸지 않는다(D171·D221 그대로) — MCP·공유 링크의 `purpose`와 같은 값.

## 4. 추론 규칙 5개와 기존 코드

| rule_id | 결과 칸 | 기존 코드와 겹침 |
|---|---|---|
| INF-01 자녀 → 59㎡ 이상(2명↑ 84㎡ 이상) | `area_m2` | 없음(평형대 자동값은 S06 단지 → 30평대 기본값뿐) |
| INF-02 1인 → 오피스텔 포함 | `property_types` | 없음 |
| INF-03 통근 허용 + 10분 | `commute_cutoff_min` | 없음 |
| INF-04 입주 6개월 이내 → 세입자·입주일 먼저 | `call_question_order` | 통화 대본 기본 질문(lib/callScript defaultQuestions)은 순서를 받지 않음 — A09에서 연결 |
| INF-05 실거주 아님 → REG | `reg_exclude` | **겹침**: 신호등 규제 판정(P30 regulationImpact — 전세·월세면 토지거래허가 'block')이 같은 사실을 쓴다. 새 흐름은 값만 두고 A04에서 그 판정을 부르도록 |

목적이 활용 방식을 미리 고르는 P53 규칙(purposeStore)은 추론이 아니라 목적 계산(3절)으로 연결했다. P40 규칙표(deriveConditions '해당 없음')·P47 선호 판정과는 겹치지 않는다.

## 5. 화면(A02-2)

| 화면 | 파일 | 쓰는 출처 | `/pro`로 쓰는 것 |
|---|---|---|---|
| `/start` 질문 7개 | `src/app/intake/QuestionsPage.tsx` | 내가 고름(확인됨) | 확인된 같은 칸(활용 방식·…) + 목적(질문 1·4) — D279 |
| `/import` 가져오기 | `src/app/intake/ImportPage.tsx` | AI가 추론(블록·링크), 링크의 '내가 말함'은 그대로 — 모두 확인 전 | [맞아요] 뒤 확인된 같은 칸만 |
| `/profile` 조건 프로필 | `src/app/intake/ProfilePage.tsx` | [수정] = 내가 고름, [확인] = 출처 그대로 확인됨 | 확인된 같은 칸만 |
| 상단 '내 조건' 칩 | `src/app/shell/ConditionChip.tsx`(지연 묶음, D281) | 읽기만 | 없음 |

다리 한 곳: `src/lib/intakeStore.ts`(보이는 프로필 = 새 칸 + `/pro` 같은 칸, 저장 → 추론 → `/pro` → 목적). 돈 구간은 `/pro` 숫자 칸으로 옮기지 않는다(D276). 화면 문구는 `src/app/intake/intakeCopy.ts` 한 곳.
