# 통화 지표 정의 (A11a-1 F)

계산 함수: `src/engine/calls/metrics.ts callMetrics(calls, requestedItems)` — 운영자 지표 패널(A11)과 A13 P0 관문 보고가 같은 함수를 쓴다. 순수 함수, 서버 없음.

| 지표 | 정의 | 분모가 0이면 |
|---|---|---|
| 응답·협조율 | 응답(`outcome: answered`) 통화 수 ÷ 시도한 통화 수(무응답·통화 중·거부·없는 번호·수신 거부·다시 연락 모두 시도) | null |
| 매물 유무 확보율 | 응답에서 매물 유무를 `yes`/`no`로 얻은 단지 수 ÷ 요청에 들어간 단지 수(통화를 못 건 단지도 분모) | null |
| 통화당 평균 시간 | `duration_sec` 합 ÷ 시도한 통화 수(초) | null |
| 거부 수 | `refused` + `opt_out` 통화 수 | 0 |

- **P0 관문 기준(계획서 A13)**: 응답·협조율 **60%** 이상, 매물 유무 확보율 **80%** 이상(`METRICS_GATE`). 결과의 `meetsGate`가 기준 비교(분모 0이면 null — 0%로 만들지 않음).
- 같은 단지에서 여러 사무소가 답해도 확보한 단지는 1곳으로 센다. 단지 하나를 끝내는 규칙(응답 2곳·시도 4곳)은 `itemProgress`·`canPlaceCall ITEM_DONE`과 같다.
- 통화 결과 칸은 `src/engine/calls/resultSchema.ts`(zod)를 통과한 것만 센다.
