# 확인 수준 규칙 표 (A12a J)

계산 함수: `src/engine/verification/level.ts verifyItem({ results, estimate, now })` — 리포트 화면(`/report/:id`)과 서버(A08 뒤)가 같은 함수를 쓴다. 순수 함수.
입력 통화 결과는 `src/engine/calls/resultSchema.ts`를 통과한 것 + 사무소 등록번호(`reg_no`). 시험: tests/engine/verification/level.test.ts(26개).

## 먼저 하는 정리

- 같은 사무소가 여러 번 답하면 **가장 최근 것만** 본다(`called_at` 비교).
- '응답' = `outcome: answered`. 무응답·통화 중·거절·없는 번호·수신 거부·다시 연락은 응답이 아니다.
- 호가 대표값 = 그 응답의 호가 범위 가운데(아래쪽 = 위쪽이면 그 값). 금액은 원, 가격 기준(PriceBasis)은 만 원이라 원으로 맞춰 비교한다.

## 수준

| 결과 | 규칙 |
|---|---|
| L1 | '있음' 1곳 이상 |
| L2 | **같은 평형대**에서 '있음' 2곳 이상, 그중 두 곳의 호가 차이가 10% 이내 — (큰 값 − 작은 값) ÷ 작은 값, **정확히 10%는 안** |
| L3 | L2 + 그 단지 '있음' 응답 중 방문 가능 시간(`visit_slots`) 1곳 이상 |
| L1 + 방문 시간 | L1 그대로, `notes: visit_without_l2` |
| L0 | '있음' 0곳 |

- 호가 없이 '있음'만 답한 곳은 L1까지만 만든다(가격대를 몰라 L2가 될 수 없음, `notes: yes_without_asking`).

## 일치 여부(consistency)

| 값 | 규칙 |
|---|---|
| none | 응답 0곳 |
| mixed_availability | 있음·없음이 섞임 — 수준은 '있음' 응답 기준 |
| price_gap | 같은 평형대 '있음' 호가 전체 폭이 10% 넘음 — 수준은 '있음' 응답 기준(10% 안 짝이 있으면 L2) |
| single | 있음·없음 답이 1곳 |
| consistent | 그 밖 |

## 오래됨·가격 위치·다음 행동

| 항목 | 규칙 |
|---|---|
| 오래됨 | 가장 최근 **응답** 시각에서 72시간을 넘으면 stale(정확히 72시간 0분은 fresh). 무응답 통화는 세지 않음 |
| 가격 위치 | '있음' 호가 대표값의 중앙값 vs 가격 기준. 상한보다 높으면 above · 하한보다 **15% 넘게** 낮으면 below_15(정확히 15%는 in_range) · 그 밖 in_range. 가격 기준이 unknown이거나 호가가 없으면 unknown. 실거래 기준(trades)은 중앙값 하나를 하한·상한으로 |
| 모두 없음 | L0 + "현재 확인된 매물 없음(시각)" + 2주 뒤 다시 확인 |
| 응답 0곳 | L0 + `refund: true`(크레딧 자동 환원) |
| 다음 행동 | refund(응답 0곳) · call_directly('있음' 1곳 이상 — 연락처 전달 동의 시) · visit_memo(방문 시간) · recheck_condition(below_15) · recheck_2w(응답은 있는데 '있음' 0곳 · 오래됨 · below_15) |

## 화면(리포트)

- 배지는 "L2 · 2곳 이상이 같은 평형·비슷한 가격으로 있다고 답했어요"처럼 **글자 + 기호(○◔◑●) + 테두리 모양(점선·파선·실선·이중선)** — 색만으로 구분하지 않는다(흑백 인쇄에서도 구분).
- 호가 vs 추정 범위 막대의 글은 S17 `lib/callLog pricePosition`(만 원) 결과 그대로("추정 범위(…) 안" · "…보다 n% 아래").
- 문구는 `src/app/report/reportCopy.ts` 한 곳. '보장'·'확실'·'틀림없'·추천·순위·대표자명·전화번호 없음.
