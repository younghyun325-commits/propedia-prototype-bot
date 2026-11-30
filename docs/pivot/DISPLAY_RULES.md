# 화면 표시 규칙 (A03b B — 사실 묶음을 화면에 보일 때)

A05(리스트 카드)·A07(단지 상세) 화면 지시문이 이 파일을 읽는다. 사실 하나는 `{id, value, unit, source, as_of, status, rule_id?, reason?}`(src/engine/facts/types.ts, D283)이고,
값은 사실 묶음이 정한 그대로 보인다 — 화면에서 다시 계산하지 않는다.

| 사실 / 상태 | 화면 표시 규칙 | 기존 부품 경로(비슷한 규칙) |
|---|---|---|
| `status: unknown` | '확인 불가 ?' 회색 칩. 0·빈칸·"-"로 보이면 안 됨 | 신호등 회색 "판단할 자료가 없어요 ?" — src/components/fit/FitBadge.tsx · 문구 src/lib/fitView.ts (새 칩 부품은 아직 없음) |
| `status: partial` | 값 + "(최근 n개월 기준)" | 없음(새로) |
| `status: stale` | 값 + "○개월 전 자료" | 데이터 기준일 60일 경고 — src/lib/dataDates.ts |
| `status: unverified`(규칙) | '확인 전' 배지, **숫자 숨김**(H-55와 같음) | src/components/RuleMark.tsx(배지 문구 lib/termCopy.ts), 출처 배지 src/components/dash/SourceBadge.tsx |
| `status: sample` | 화면에 쓰지 않음(개발 화면에서만) | 없음 |
| `edu.school.dist_m` | **"직선거리 ○m"**. "걸어서"·"도보"·"분" 금지 | 역 직선거리 문구 — src/config/station.ts, src/components/transit/TransitSection.tsx("걸어서 재는 거리가 아니에요") |
| `fee.*` | 기준 월 + "단지 공개 자료(K-apt)" + "세대·면적마다 다를 수 있어요" | 출처 줄 — src/components/SourceChip.tsx |
| `pub_price.*` | 출처 "국토교통부 공동주택가격(브이월드)" + 기준연도. 호 단위 값은 어디에도 표시하지 않음 | 공시지가 카드 — src/components/landPrice/(문구 src/lib/landPriceCopy.ts) |
| `transit.commute.*` | "대중교통 추정 ○분 · 환승 n회" + 출처 "ODsay" + 계산일. `status: sample`이면 보이지 않음 | 없음(새로, 읽는 함수 src/engine/facts/commute.ts — A03b-3) |
| 금액 표기 | 억 단위는 소수 1자리("약 9.4억"), 만 원 단위는 천 단위 쉼표("월 23만 4천 원") | 기존 함수 src/lib/money.ts `formatMan`("1억 2,000만 원")·`formatManShort`("1억 2천만 원")는 만 원 입력·만 원까지 표기라 "약 9.4억" 표기는 없음 → A05에서 새 함수를 money.ts 옆에 더하고 이 표의 규칙을 따른다 |

공통:
- 사실마다 출처(`source`)와 기준일(`as_of`)을 같은 카드 안에 둔다(원칙 3).
- `flags: ["outlier"]`(관리비 ㎡당이 강남구 중앙값의 5배 넘음 등)는 값을 고치지 않고 그대로 보이되, 리스트 조건 판정에는 A04 지시에 따른다.
- 점수·순위·추천 말을 쓰지 않는다(0-2 원칙 1).
