/**
 * P21 B 목록 React key. 화면용 실거래·비교 사례 행에는 거래 id·동 번호가 없어(trades.json·estimates.json) 계약일·층·가격·면적을 key로 쓴다.
 * 국토교통부 원자료에 이 값이 모두 같은 거래가 두 번 오는 경우가 있어(파생 trades.json trade_id '-2', 같은 단지 다른 동으로 보임)
 * 같은 조합이 다시 나오면 몇 번째인지(#2, #3…)를 붙인다. 행 순서 번호(index)는 쓰지 않는다.
 */
export function occurrenceKeys<T>(items: readonly T[], baseKey: (item: T) => string): string[] {
  const seen = new Map<string, number>();
  return items.map((it) => {
    const base = baseKey(it);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}#${n}`;
  });
}

/** 실거래·비교 사례 행의 기본 조합(계약일·층·가격·면적, 다른 단지 사례면 그 단지 id) */
export const tradeKeyBase = (t: {
  contract_date: string;
  floor: number;
  price_man: number;
  area_m2: number;
  complex_id?: string;
}): string => `${t.contract_date}-${t.floor}-${t.price_man}-${t.area_m2}${t.complex_id ? `-${t.complex_id}` : ''}`;
