/**
 * DS3-3·DS3-5 "지금 맞는 단지 N곳" — 리스트 화면과 같은 계산(리스트업 엔진 listupRun, 확인된 칸만 거름 · 돈은 lib/useListupMoney).
 * N = 남은 단지 수(result.counts.items). 답이 바뀌면 200ms 뒤 한 번 다시 센다(D402). 받는 것은 같은 출처 정적 파일(/data/…)뿐 —
 * 조건 값을 주소·로그·서버로 보내지 않는다. 마스터·금리 자료를 받는 동안은 null.
 */
import { useEffect, useState } from 'react';
import type { IntakeFields } from '../../domain/intakeStored';
import { useListupData, useListupMoney, useListupResult } from '../listup/useListup';

export const LIVE_COUNT_DEBOUNCE_MS = 200;

/** 마지막 값이 ms 동안 그대로면 그 값 */
export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    if (Object.is(v, value)) return;
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms, v]);
  return v;
}

/** 확인된 통근 목적지(통근 파일을 받을 때 씀) */
export function confirmedHubId(fields: IntakeFields): string | null {
  const c = fields.commute;
  return c?.confirmed && c.value && 'hubId' in c.value ? c.value.hubId : null;
}

export function useLiveCount(fields: IntakeFields): number | null {
  const settled = useDebounced(fields, LIVE_COUNT_DEBOUNCE_MS);
  const { load } = useListupData(confirmedHubId(settled));
  const money = useListupMoney(settled);
  const result = useListupResult(settled, money, load.status === 'ready' ? load.data : null, null, []);
  return result ? result.counts.items : null;
}
