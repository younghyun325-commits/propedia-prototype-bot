# P40 조건 항목 한 파일 · 자동 채움 규칙표 · 빈 칸 팝업 · 내 조건 패널

기준: 수정 계획 v4(docs/plan/V4_PLAN-excerpt.md), P40 작업 지시, 조사 docs/plan/P40-condition-survey.md. 결정 D54~D61(docs/review/DECISIONS.md).
판정(`engine/fit.ts`)·신호등·나이 기준·규칙 숫자는 바꾸지 않았다(tests/p40-counts-unchanged: 시나리오 4개 수가 P39와 같음).

## 1. 항목 정의(`src/domain/conditionForm.ts` 요약)

| 묶음 | 키 | 이름 | 종류 | 판정 필요 | 팝업 질문 | AI가 채움 |
|---|---|---|---|---|---|---|
| 활용 | listing.use | 활용 방식 | choice | - | "이 집을 어떻게 쓸 건가요?"(order 10) | O |
| 활용 | conditions.moveIn | 입주 시기 | choice | - | - | O |
| 집 | listing.assetTypes | 집 종류 | multi | - | "어떤 집을 찾나요?"(20) | O |
| 집 | regions.band | 평형대 | multi | - | "아파트는 몇 평대를 찾나요?"(30) | O |
| 집 | regions.officetelBand | 오피스텔 면적 | multi | - | "오피스텔은 어느 면적을 찾나요?"(31) | O |
| 집 | conditions.dongs | 관심 동 | multi | - | - | O |
| 집 | pref.new_5y·semi_new_10y·large_complex | 선호(단지·건물) 3개 | choice | - | - | O |
| 입지·교육 | pref.* 12개 | 선호(입지·교육) | choice | - | - | O |
| 자산 | funding.totalAssetsMan | 보유 자산(합계) | number | **O** | "지금 쓸 수 있는 돈은 얼마쯤인가요?"(40, 구간 5개) | - |
| 자산 | funding.cashMan·disposableAssetsMan·returningDepositMan | 보유 현금·예금 / 처분할 자산 / 돌려받을 보증금 | number | - | - | - |
| 자산 | price.limit | 가격 기준 | number | - | - | - |
| 자산 | funding.chosen | 검토 가격 | number | - | - | - |
| 대출 정보 | funding.loanChoice | 대출 | choice | **O** | "대출도 같이 볼까요?"(50) | - |
| 대출 정보 | funding.loanTypes | 대출 종류 | multi | - | - | - |
| 대출 정보 | loanCommon.annualIncomeMan | 연소득 | number | **O** | -(알맞은 구간이 config에 없음) | - |
| 대출 정보 | loanCommon.existing* 3개·creditScoreBand | 기존 주택담보대출 / 기존 신용대출 한도 / 기타 대출 / 신용점수 구간 | number·choice | - | - | - |

- 질문 40자·선택지 12자·5개 이하, '잘 모르겠어요'는 늘 있음. 숫자 질문은 이미 있는 구간(lib/quickStart `ASSET_RANGES`, 1·7·10·20·35억 — 규칙 숫자와 겹치지 않음)만 쓴다.
- '대출도 볼래요'는 P31 질문 3개와 같은 뜻: 먼저 대출 없이 보고 칩에 "아직 안 넣음 [대출 넣기]"(연소득이 없어 대출 한도를 못 구함).
- `toFormSchema()`: AI가 채울 수 있는 항목만(돈·대출 제외) 키·이름·묶음·종류·선택지·설명. 화면·주소에서 부르지 않는다(P42).

## 2. 출처와 덮어쓰기(`src/domain/conditionSources.ts`, D55)

| 값 | 화면 이름 | 덮어쓸 수 있는 출처 | 잠금 |
|---|---|---|---|
| user | 내가 고름 | 모두 | O |
| said | 내가 말함 | llm·derived·default(+ 같은 출처) | - |
| llm | AI가 채움 | derived·default(+ 같은 출처) | - |
| derived | 답에서 정함 | default(+ 같은 출처) | - |
| default | 기본값 | (같은 출처만) | - |

- 쓰기 함수 하나 `setCondition(key, value, source, via)` — 덮을 수 없거나 형식이 틀리면 아무것도 바꾸지 않고 false. 프로필을 바꾸는 곳은 lib/conditionProfileStore뿐(초기화 제외, tests/p40-sources가 검색으로 고정).
- persist v10 대응표: 조사 3절. 시나리오 4개 v9 저장본을 옮긴 개수(tests/p40-persist-v10 로그, 필드 34개): 기준 user_edited 8·derived 2·default 24 / 한양7 전세 user_edited 10·derived 2·default 22 / 오피스텔 월세 user_edited 6·derived 2·default 26 / 경계값 user_edited 10·derived 2·default 22, 알 수 없는 값 0(시나리오 저장본에는 user_stated·llm_inferred가 없음 — 대응은 단위 테스트로 확인).

## 3. 규칙표(`src/domain/deriveConditions.ts`, D56)

| id | 근거 | 정하는 칸 | 값 | 이유(화면 문장) |
|---|---|---|---|---|
| no-apartment | 집 종류 | 평형대 | 해당 없음 | 집 종류에 아파트가 없어 아파트 평형대는 쓰지 않아요. |
| no-officetel | 집 종류 | 오피스텔 면적 | 해당 없음 | 집 종류에 오피스텔이 없어 오피스텔 면적은 쓰지 않아요. |
| no-loan | 대출 | 대출 종류·연소득·기존 주택담보대출·기존 신용대출 한도·기타 대출·신용점수 구간 | 해당 없음 | '대출 없이 봄'을 고르셔서 대출 한도에 쓰는 칸은 묻지 않아요. |

- 근거는 채워진 답만(기본값이면 돌지 않음). 기본값·빈 칸·같은 규칙이 정한 칸만 채우고 user·said·llm은 바꾸지 않는다. 근거가 바뀌면 다시 정하고 근거가 사라지면 빈 칸(앱 기본값이 있는 칸은 기본값).
- 한 바퀴씩 최대 2바퀴(근거 칸은 어느 규칙의 대상도 아니라 1바퀴면 멈춘다), 같은 칸을 두 규칙이 정하지 않음, P31 파생 칸(보유 자산 합계·가격 기준)과 겹치지 않음(tests/p40-derive).
- 도는 때: setCondition·묶음 바꾸기 뒤, AI 붙여넣기 뒤, persist·화면 맞추기(resolveProfile) 뒤, 팝업 답 하나마다.

## 4. 빈 칸 팝업이 열리는 때와 문항 수(D57·D59)

| 때 | 저절로 | 문항 |
|---|---|---|
| 첫 방문(사람·AI가 채운 조건 0개, [나중에]로 닫지 않음) | O | 보유 자산 → 대출(2문항) |
| AI 붙여넣기 뒤 판정에 필요한 빈 칸이 남음 | O | 예: 활용 방식·집 종류를 붙여 넣으면 보유 자산 → 대출(2문항), 보유 자산·대출을 이미 채웠으면 0(열지 않음) |
| 설정 '조달 가능한 금액 조회'를 마친 상태(시나리오 1~4) | - | 판정에 필요한 빈 칸이 없어 0문항 |
| '동별' 탭 [질문으로 채우기]·패널 [빈 칸 질문으로 채우기] | 수동 | 남은 빈 칸(넘긴 항목도 다시 묻는다), 없으면 "채울 빈 칸이 없어요" |

끝 화면: "조건 n개를 채웠어요"(n = 내가 답함 + 답에서 정함), 접힌 "답에서 정한 것 보기"(이유 문장), [지도 보기]·[내 조건 전부 보기]. 판정에 필요한 빈 칸이 남으면 "아직 비어 있는 조건 k개" + [나중에 채우기]만.

## 5. 내 조건 패널 구조(D58)

- 큰 시트(role="dialog", aria-modal), 주소 cp=1(열 때 push·닫으면 뒤로 가기·새로 고침하면 지움), 지도 주소 합치기(mergeAppSearch)가 cp를 남긴다.
- 맨 위 StatTile 4개(채운 조건 n/전체 · AI가 채움 · 답에서 정함 · 빈 칸) + [빈 칸 질문으로 채우기](물을 빈 칸이 있을 때만) · [모두 지우기](확인).
- 1100px 이상 두 칸(묶음 + "채움 n/m" + 빈 칸 점 / 항목 줄), 그보다 좁으면 한 칸(묶음 탭). 줄 = 이름 · 값 · SourceBadge(누르면 출처 설명, 답에서 정함은 이유 문장) · [바꾸기](빈 칸은 [채우기]).
- [바꾸기]는 줄 안 편집 칸, 저장 = 내가 고름. 답에서 정함의 근거면 "이 값을 바꾸면 '답에서 정함' k개도 다시 정해져요", 저장 뒤 다시 정해진 칸을 2.5초 강조.
- 바뀐 기록·조건 넓혀 보기·제안은 아래 접힌 섹션(P31 칩 바 도구, `ConditionChipTools`).

## 6. 글자 예산 결과(review:screens P40 절, docs/review/COND_P40.md)

- question-popup(한도 120자, 이름·숫자 제외): 문항·끝 화면 × 900·1280·1440 × 글자 3단계 18건 통과.
- condition-panel(한도 200자, 이름·값·숫자 제외): 9건 통과, 1280·1440 두 칸·900 한 칸.
- left-panel: P39 값(구 전체 68자 · 동 범위 103자 · 나이 기준 107자) 그대로(DONG_P39.md).
