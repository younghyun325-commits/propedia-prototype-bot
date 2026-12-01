/**
 * A11a-1 F 통화 지표(운영자 지표 패널·A13 P0 관문 보고가 같은 함수). 정의는 docs/pivot/METRICS.md. 순수.
 *  - 응답·협조율 = 응답(answered) 통화 수 ÷ 시도 통화 수
 *  - 매물 유무 확보율 = 매물 유무를 yes/no로 답 얻은 단지 수 ÷ 요청 단지 수
 *  - 통화당 평균 시간 = duration_sec 합 ÷ 시도 통화 수(초)
 *  - 거부 수 = refused + opt_out 통화 수
 * 비율은 분모가 0이면 null(0%로 만들지 않음). P0 관문 기준 = 응답·협조율 60% · 확보율 80%(METRICS_GATE).
 */
import type { CallOutcome } from './resultSchema';

export const METRICS_GATE = { responseRate: 0.6, availabilityRate: 0.8 } as const;

export interface MetricCall {
  item_id: string;
  outcome: CallOutcome;
  listing_exists: 'yes' | 'no' | 'unknown';
  duration_sec: number;
}

export interface CallMetrics {
  calls: number;
  answered: number;
  responseRate: number | null;
  items: number;
  itemsKnown: number;
  availabilityRate: number | null;
  avgDurationSec: number | null;
  refusals: number;
  meetsGate: { responseRate: boolean | null; availabilityRate: boolean | null };
}

const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

/** requestedItems = 요청에 들어간 단지 id(통화를 못 건 단지도 분모에 들어간다) */
export function callMetrics(calls: readonly MetricCall[], requestedItems: readonly string[]): CallMetrics {
  const items = new Set(requestedItems);
  const answered = calls.filter((c) => c.outcome === 'answered').length;
  const known = new Set(calls.filter((c) => c.outcome === 'answered' && c.listing_exists !== 'unknown' && items.has(c.item_id)).map((c) => c.item_id));
  const responseRate = ratio(answered, calls.length);
  const availabilityRate = ratio(known.size, items.size);
  return {
    calls: calls.length,
    answered,
    responseRate,
    items: items.size,
    itemsKnown: known.size,
    availabilityRate,
    avgDurationSec: calls.length ? calls.reduce((s, c) => s + c.duration_sec, 0) / calls.length : null,
    refusals: calls.filter((c) => c.outcome === 'refused' || c.outcome === 'opt_out').length,
    meetsGate: {
      responseRate: responseRate === null ? null : responseRate >= METRICS_GATE.responseRate,
      availabilityRate: availabilityRate === null ? null : availabilityRate >= METRICS_GATE.availabilityRate,
    },
  };
}
