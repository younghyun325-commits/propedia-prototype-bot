# P40 B 조건 항목 조사(고치기 전, 2026-11-21, 커밋 f9a7ef9 기준)

조건 프로필 필드는 `src/engine/conditions/fields.ts` `FIELD_DEFS` **34개**(선호 조건 15개 포함)다. 아래 표는 고치기 전 코드를 읽은 결과다.
B-5 숫자는 시나리오 4개(src/dev/presets.ts)를 실제 public/data로 `classifyAll`에 넣어 센 값이다(읽기만, 저장소 밖 임시 스크립트).

## 1. 조건 항목 전체

열: 판정 = `fit.ts`가 프로필 값으로 읽음(섹션 경유는 "섹션"), 질문 = P31 질문 3개, 칩 = P31 칩 바, 설정 = 설정(S02~S11 감싼 화면)에서 정해짐, `#c=` = `serializeForShare`에 들어감.

| 키 | 화면 이름(화면마다) | 타입 | 단위 | 선택지 | 판정 | 질문 | 칩 | 설정 | #c= |
|---|---|---|---|---|---|---|---|---|---|
| listing.use | 활용 방식(필드·칩) / "매수 후 …"(값) / 질문 "집을 사서 어떻게 쓸 건가요?" | choice | - | live·jeonse·wolse | O | O | O | S01 | O |
| listing.assetTypes | 집 종류 | multi | - | apartment·officetel | O | O | O | S01 | O |
| regions.band | 평형대 | multi | - | 10·20·30·40평대+ | O | O | O(평형대 칩에 합침) | S01·S12 | O |
| regions.officetelBand | 면적 구간(오피스텔)(필드) / 평형대(칩) | multi | - | O1~O4 | O | O | O(평형대 칩에 합침) | S12 | O |
| conditions.dongs | 관심 동 | multi | - | 법정동 14 | 개수만 | - | O | - | O |
| pref.*(15개) | 선호 조건(칩 묶음) / 항목 이름(config/preferences) | choice | - | 꼭·있으면 좋음·안 고름 | O(교육 '꼭') | - | O(묶음 하나) | S01 | O |
| conditions.moveIn | 입주 시기 | choice | - | 4개 | - | - | 값 있을 때 | - | O |
| funding.totalAssetsMan | 보유 자산(합계) | number | 만원 | 질문 3개 구간 5개 | 섹션(예산) | O | O | S02·[조건에 반영] | - |
| funding.cashMan | 보유 현금·예금 | number | 만원 | - | 섹션 | - | - | S02 | - |
| funding.disposableAssetsMan | 처분할 자산 | number | 만원 | - | 섹션 | - | - | S02 | - |
| funding.returningDepositMan | 돌려받을 보증금(필드) / 기존 집을 팔거나 보증금을 돌려받을 금액(S02) | number | 만원 | - | 섹션 | - | - | S02 | - |
| funding.loanChoice | 대출(필드·칩) / 대출을 함께 볼지(S02) / 질문 "대출도 같이 볼까요?" | choice | - | use·none | 섹션(최대 매입가) | O | O | S02 | - |
| funding.loanTypes | 대출 종류 | multi | - | mortgage·credit·unknown | 섹션 | - | (대출 칩 값) | S02 | - |
| loanCommon.annualIncomeMan | 연소득(필드) / 세전 연 소득(S03) | number | 만원 | - | 섹션(DSR) | - | - | S03 | - |
| loanCommon.existingMortgageMan | 기존 주택담보대출 / ① 주택담보대출 잔액(S03) | number | 만원 | - | 섹션 | - | - | S03 | - |
| loanCommon.existingCreditLimitMan | 기존 신용대출 한도 / ② 신용대출 + 마이너스통장 총 한도(S03) | number | 만원 | - | 섹션 | - | - | S03 | - |
| loanCommon.existingOtherMan | 기타 대출 / ③ 기타 대출 잔액(S03) | number | 만원 | - | 섹션 | - | - | S03 | - |
| loanCommon.creditScoreBand | 신용점수 구간 | choice | - | 900+ 등 4개 | 섹션(신용 금리) | - | - | S03 | - |
| price.limit | 가격 기준(필드·기록) / 최대 매입가·필요한 내 돈 기준(칩) | number | 만원 | - | O(고정했을 때) | - | O | [조건에 반영] | - |
| funding.chosen | 검토 가격 | number | 만원 | - | O(고정했을 때) | - | - | S09 도우미 | - |

## 2. 이름이 화면마다 다른 항목(P39 A-4에서 맞춘 출처·활용 방식 말고 남은 것)

| 키 | 섞인 이름 | P40 처리 |
|---|---|---|
| price.limit | 필드·기록 '가격 기준' ↔ 칩 '최대 매입가' / '필요한 내 돈 기준' | 이름은 '가격 기준' 하나, 칩·패널 값 글에 "최대 매입가 n" / "보유 자산 n 이내" |
| regions.officetelBand | 필드 '면적 구간(오피스텔)' ↔ 칩 '평형대' | 이름 '오피스텔 면적'(conditionForm), 칩은 두 항목을 합친 묶음 칩이라 '평형대' 그대로 |
| funding.loanChoice | 칩 값 '함께 봄(…)'·'없이 봄'·'아직 안 넣음' ↔ 기록 값 '대출 함께 봄'·'대출 없이 봄' | valueLabels 하나('대출도 봄'·'대출 없이 봄') |
| funding.returningDepositMan·loanCommon.* | 필드 짧은 이름 ↔ 설정 입력 칸 긴 이름(S02·S03) | 설정 입력 칸은 숨긴 화면 문구라 그대로(레거시 문구를 지우지 않음), 칩·패널·팝업은 conditionForm 이름 |
| 출처 'derived' | '자료로 계산'(칩) ↔ '답에서 정함'(SourceBadge 'answer_rule') | 0-C 표대로 '답에서 정함' 하나 |

## 3. 출처 값 대응표(지금 저장값 → 0-C)

| 지금 값 | 지금 화면 이름 | 새 값 | 새 이름 | 비고 |
|---|---|---|---|---|
| user_edited | 내가 입력 | user | 내가 고름 | 잠금(locked) 그대로 |
| user_stated(근거가 "질문 3개에서 고른 구간의 아래쪽 값") | 질문 3개에서 고름 | user | 내가 고름 | 질문에 사용자가 직접 답한 값(새 팝업 답과 같은 출처) |
| user_stated(그 밖) | 내가 말함 | said | 내가 말함 | AI 대화에서 말한 값(지금은 만드는 곳 없음) |
| llm_inferred | AI가 채움 | llm | AI가 채움 | 지금은 만드는 곳 없음 |
| derived | 자료로 계산 | derived | 답에서 정함 | 보유 자산 세부의 합·가격 기준(최대 매입가)·[조건에 반영] |
| default | 기본값 | default | 기본값 | 앱 기본값이 있는 항목(활용 방식 'live'·집 종류 아파트·평형대 30평대 등)과 빈 칸 |
| 그 밖(알 수 없음) | - | llm(값은 그대로) | AI가 채움 | 사용자가 고른 것처럼 보이지 않게 |

우선순위가 바뀐다: 지금은 필수 조건에서 derived(2) > llm_inferred(1), 선호 조건은 AI 값이 사용자 말(user_stated)도 덮었다. 0-C는 user > said > llm > derived > default, 선호 조건 예외 없음.

## 4. 조건을 쓰는 곳

| 곳 | 대시보드 | 쓰는 방법 |
|---|---|---|
| 첫 방문 카드 → 질문 3개 모달(DashboardPage QuestionModal + Quick3Flow) | O | quick3Changes → applyConditionChanges(via quick3) |
| 상단 바 '내 조건 n' → P31 조건 칩 바 팝오버 | O | 칩 → ConditionEditor → applyConditionChanges(via chip) |
| 지도 범례 "예산 없음 [넣기]"(chipEditorRequest) | O | 칩 바가 받아 보유 자산 칩 편집 창 |
| '동별' 탭 [질문으로 채우기](appLayer.openQuestions) | O | 첫 방문과 같은 질문 3개 모달 |
| 설정 '조달 가능한 금액 조회' [조건에 반영](dashCopy applyPlan) | O | derived(보유 자산(합계)·가격 기준), 잠긴 칸 안 바꿈 |
| 설정 S02~S09 입력(setSection) | O | reconcileProfile → user_edited(via detail) |
| AI 대화 붙여넣기 | - | **없음**(S01 '준비 중' 단추만, V4 계획상 P41). 'ai' via·llm_inferred는 타입·합치기 규칙·테스트만 있음 |
| S12·S14 맨 위 칩 바, S01~S11·S15~S17 요약 패널 작은 칩 | S14만 | 칩 바 그대로 |
| 레거시 홈 S01 질문 3개(`?quick=`) | -(VITE_LEGACY_HOME) | 그대로 |

## 5. 판정에 필요한 항목(비면 노랑·회색)

필드 하나씩(보유 자산은 합계·세부 4칸을 함께) 비운 뒤 다시 판정해, 다른 색에서 노랑·회색으로 바뀐 단지 수.

| 항목 | 시나리오 1 기준 | 시나리오 2 한양7 전세 | 시나리오 3 오피스텔 월세 | 시나리오 4 경계값 | 판정 필요 |
|---|---:|---:|---:|---:|---|
| 보유 자산(합계 + 세부 3칸) | 0(대출 기준이라 모두 빨강 423) | 0 | **38** | 0 | O(실거주·대출 없음·전세·월세에서 '예산 없음' 노랑) |
| 대출 여부(loanChoice) | **158** | 0 | 0 | 0 | O(비면 최대 매입가를 못 구해 가격 unknown 노랑) |
| 연소득(대출을 볼 때) | **158** | 0 | 0 | 0 | O(DSR 한도를 못 구해 최대 매입가 없음) |
| 그 밖 31개(활용 방식·집 종류·평형대·관심 동·선호·입주 시기·대출 종류·기존 대출·신용점수·가격 기준·검토 가격) | 0 | 0 | 0 | 0 | X(기본값이 늘 있거나 판정이 읽지 않음) |

시나리오 1 기준 상태(바꾸기 전) 초록 2 · 노랑 25 · 빨강 396 · 회색 290 = 713.

## 6. 한 답이 다른 항목을 확실히 정하는 관계(C-3 후보)

| 후보 | 확실한가 | 판단 |
|---|---|---|
| 집 종류에 아파트가 없음 → 평형대(아파트) 해당 없음 | O | fit.ts `fitBandsOf`가 고른 유형만 읽는다 → 규칙 |
| 집 종류에 오피스텔이 없음 → 오피스텔 면적 해당 없음 | O | 같음 → 규칙 |
| 대출 없이 봄 → 대출 종류·연소득·기존 대출 3칸·신용점수 해당 없음 | O | 대출이 없으면 최대 매입가 = 보유 자산(regionsModel computedMaxPurchase), DSR·금리를 계산하지 않음 → 규칙 |
| 보유 자산 세부(현금·처분 자산·돌려받을 보증금) → 보유 자산(합계) = 세부의 합 | O | P31부터 있는 파생 계산(engine/conditions/derive deriveProfile, 'assets.detail_sum')이 이미 함. 같은 칸을 두 곳이 정하지 않게 새 규칙표에는 넣지 않고 표에 "기존 파생"으로 적음 |
| 보유 자산·대출 → 가격 기준(최대 매입가) | O | P31 파생 계산('maxPrice.withSelectedLoans')이 이미 함. 같은 이유로 새 규칙표에 넣지 않음 |
| 설정 '조달 가능한 금액 조회'를 마침 → 예산 = 그 결과 | △ | 설정 결과는 프로필 값이 아니라 S02 입력에서 계산한 값이고, 같은 값이 위 세부의 합으로 이미 정해진다. 사람이 [조건에 반영]을 누르는 길(P38)도 있어 새 규칙으로 넣지 않음 |
| 활용 방식 '직접 살 집' → 전세 관련 조건 해당 없음 | - | 프로필에 전세 조건 칸이 없음(보증금은 자료로 계산) |
| 자녀 '없음' → 학교 거리 해당 없음 | - | 프로필에 자녀 칸이 없음 |
| 실거주 → 가격 기준이 최대 매입가 / 전세·월세 → 필요한 내 돈 | - | 이름·계산 방법이 바뀌는 것이지 값을 정하지 않음(이미 limitTargetOf) |
