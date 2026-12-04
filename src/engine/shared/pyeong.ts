/**
 * DS12-B B2(D590) 평 계산 한 곳 — 1평 = 3.3058㎡, 소수점 아래는 버림. 목록 카드·장바구니·찜·상세 머리줄·상세 평수 줄이 같이 쓴다.
 * 기준은 공급면적 평. 공급면적이 없고 전용면적만 있으면 앞에 '전용'. 둘 다 없으면 '평수 확인 불가 ?'.
 */
export const PYEONG_M2 = 3.3058;
export const PYEONG_UNKNOWN = '평수 확인 불가 ?';

/** ㎡ → 평(버림). 0 이하·숫자 아님이면 null */
export function pyeongOf(m2: number): number | null {
  if (!Number.isFinite(m2) || m2 <= 0) return null;
  return Math.floor(m2 / PYEONG_M2);
}

/** 평 범위 글 — "25~34평"·"34평"(공급), "전용 25~34평"·"전용 25평"(전용만), 없으면 null */
export function pyeongRange(m2s: readonly number[] | null | undefined, kind: 'supply' | 'exclusive'): string | null {
  const ps = (m2s ?? []).map(pyeongOf).filter((p): p is number => p !== null && p > 0);
  if (!ps.length) return null;
  const lo = Math.min(...ps);
  const hi = Math.max(...ps);
  const body = lo === hi ? `${lo}평` : `${lo}~${hi}평`;
  return kind === 'exclusive' ? `전용 ${body}` : body;
}

/** 공급면적 먼저, 없으면 전용, 둘 다 없으면 '평수 확인 불가 ?' */
export function pyeongText(supply: readonly number[] | null | undefined, exclusive: readonly number[] | null | undefined): string {
  return pyeongRange(supply, 'supply') ?? pyeongRange(exclusive, 'exclusive') ?? PYEONG_UNKNOWN;
}
