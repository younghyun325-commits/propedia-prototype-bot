/**
 * A04 G 정렬 — 충족(✓) 많은 순 → 미충족(✗) 적은 순 → 보조 기준 하나 → 단지 이름 가나다순(같은 입력이면 늘 같은 순서).
 * 확인 불가(?) 개수는 정렬에 쓰지 않는다(자료가 없는 단지가 불리하지도 유리하지도 않게). 번호·순위를 붙이지 않는다 — 기준은 describeSort 문장으로 보여 준다.
 */
import type { ListupItem, SecondaryKey, SortSpec } from './types';
import { priceValue } from './priceBasis';

/** 보조 기준 값(클수록 앞). 모르면 null → 뒤로 */
export interface SortKeys {
  commuteMin: number | null;
  /** 최대 매입가 구간 하한 − 가격 기준 값(만 원) */
  priceMargin: number | null;
  households: number | null;
  /** 사용승인일(YYYY-MM-DD 또는 연도) — 최근일수록 앞 */
  approved: string | null;
}

export const sortSpecOf = (secondary: SecondaryKey): SortSpec => ({ primary: 'met_desc', then: 'unmet_asc', secondary, last: 'name' });

const SECONDARY_TEXT: Record<SecondaryKey, string> = {
  commute: '통근 시간이 짧은',
  price_margin: '가격 여유가 큰',
  households: '세대수가 많은',
  newish: '준공이 최근인',
};

export const AUTO_SECONDARY_NOTE = '통근 자료가 없어 가격 여유 순으로 나눴어요.';
export const NO_RELAX_NOTE = '돈 조건 말고는 풀어도 늘어나지 않아요.';

/** 화면 문장 — 순위·추천 표현 없음(tests/listup/describeSort) */
export function describeSort(spec: SortSpec, sortNote?: string): string {
  const main = `충족한 조건이 많은 순이에요. 같으면 못 맞춘 조건이 적은 순, 그다음 ${SECONDARY_TEXT[spec.secondary]} 순이에요.`;
  return sortNote ? `${main} ${sortNote}` : main;
}

const nullsLast = (a: number | null, b: number | null, desc: boolean): number => {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return desc ? b - a : a - b;
};

/** 보조 기준 비교 */
function bySecondary(k: SecondaryKey, a: SortKeys, b: SortKeys): number {
  switch (k) {
    case 'commute':
      return nullsLast(a.commuteMin, b.commuteMin, false);
    case 'price_margin':
      return nullsLast(a.priceMargin, b.priceMargin, true);
    case 'households':
      return nullsLast(a.households, b.households, true);
    case 'newish':
      if (a.approved === b.approved) return 0;
      if (a.approved === null) return 1;
      if (b.approved === null) return -1;
      return a.approved < b.approved ? 1 : -1;
  }
}

const collator = new Intl.Collator('ko');

export function sortItems<T extends ListupItem>(items: readonly T[], keys: ReadonlyMap<string, SortKeys>, secondary: SecondaryKey): T[] {
  return [...items].sort(
    (a, b) =>
      b.metCount - a.metCount ||
      a.unmetCount - b.unmetCount ||
      bySecondary(secondary, keys.get(a.cx_id)!, keys.get(b.cx_id)!) ||
      collator.compare(a.name, b.name) ||
      (a.cx_id < b.cx_id ? -1 : a.cx_id > b.cx_id ? 1 : 0),
  );
}

/** 보조 기준 자동 바꿈: 통근인데 통근 값이 있는 단지가 하나도 없으면 가격 여유로 */
export function effectiveSecondary(want: SecondaryKey, keys: ReadonlyMap<string, SortKeys>): { secondary: SecondaryKey; note?: string } {
  if (want !== 'commute') return { secondary: want };
  for (const k of keys.values()) if (k.commuteMin !== null) return { secondary: 'commute' };
  return { secondary: 'price_margin', note: AUTO_SECONDARY_NOTE };
}

/** 단지 한 곳의 보조 기준 값 */
export function sortKeysOf(item: ListupItem, households: number | null, approved: string | null, priceMargin: number | null): SortKeys {
  const c = item.conds.find((x) => x.id === 'commute');
  return {
    commuteMin: c && c.state !== 'unknown' && typeof c.value === 'number' ? c.value : null,
    priceMargin: priceValue(item.priceBasis) === null ? null : priceMargin,
    households,
    approved,
  };
}
