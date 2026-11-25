/**
 * P47 B-1 조건 맞춤순(D125·D126). 신호등 판정(classifyAll)이 이미 낸 **조건별 결과를 그대로 센다** — 다시 판정하지 않는다.
 * 이 숫자는 우리가 매긴 값이 아니라 "사용자가 고른 조건 중 맞는 개수"라는 사실이다(원칙 4). 이름에 '점수'를 쓰지 않는다.
 *
 * 셀 조건: 가격 · 집 종류 · 평형대(오피스텔이면 오피스텔 면적) · 선호 조건('꼭'·'있으면 좋음', 교육 항목 포함).
 * 관심 동은 목록 범위(분모 밖), 규제·추정 등급·예산 줄은 사용자 조건이 아니라 분모 밖(규제는 빨강 점으로 보임).
 * 결과 넷: 맞음(met) / 확인 필요(check) / 안 맞음(unmet) / 판정 못함(unknown).
 *   가격: pass(초록·파랑) = 맞음, partial = 확인 필요, fail = 안 맞음, 예산 없음·추정 없음·거래 없는 평형대 = 판정 못함.
 * 분자 = 맞음, 분모 = 맞음 + 확인 필요 + 안 맞음(판정 못함은 따로). 백분율은 내림 정수, 분모 0이면 null.
 * 모든 조건 같은 무게(가중치·'꼭' 가산 없음).
 */
import { FIT_STATUSES, NO_ESTIMATE_FACT, type FitAll, type FitResult, type FitStatus, type FitVerdict } from './fit';
import { PREFERENCES } from '../config/preferences';
import type { AssetType } from './areaBand';

export type CoverageResult = 'met' | 'check' | 'unmet' | 'unknown';
export interface CoverageItem {
  key: string;
  label: string;
  result: CoverageResult;
}
export interface Coverage {
  met: number;
  check: number;
  unmet: number;
  unknown: number;
  /** 분모 = met + check + unmet */
  total: number;
  /** 내림 정수 백분율. 분모 0이면 null */
  percent: number | null;
  items: CoverageItem[];
}
export interface CoverageRow extends Coverage {
  complexId: string;
  name: string;
  bjd: string;
  assetType: AssetType;
  status: FitStatus;
  /** P48 D128 가격 결과(신호등 가격 줄 그대로) — 묶음 나누기에 쓴다 */
  price?: PriceResult;
  /** P49 D135 맨 아래 까닭(가격 묶음 단지면 없음) */
  bottom?: BottomReason | null;
}

export const COVERAGE_LABELS = {
  price: '가격',
  assetType: '집 종류',
  band: '평형대',
  officetelBand: '오피스텔 면적',
} as const;

const OF: Record<FitVerdict, CoverageResult> = { pass: 'met', partial: 'check', fail: 'unmet', unknown: 'unknown' };

/** 단지 하나의 조건별 결과(FitResult.items에서 그대로) */
export function coverageOf(r: FitResult, assetType: AssetType): Coverage {
  const items: CoverageItem[] = [];
  const noBudget = r.items.some((i) => i.key === 'budget');
  const price = r.items.find((i) => i.key === 'price');
  items.push({ key: 'price', label: COVERAGE_LABELS.price, result: noBudget || !price ? 'unknown' : OF[price.verdict] });
  // 목록에 있는 단지는 모두 고른 집 종류다(판정이 집 종류별로 돈다)
  items.push({ key: 'assetType', label: COVERAGE_LABELS.assetType, result: 'met' });
  const band = r.items.find((i) => i.key === 'band');
  items.push({
    key: 'band',
    label: assetType === 'officetel' ? COVERAGE_LABELS.officetelBand : COVERAGE_LABELS.band,
    result: band ? OF[band.verdict] : 'unknown',
  });
  for (const i of r.items) {
    if (!i.key.startsWith('pref.')) continue;
    const id = i.key.slice('pref.'.length);
    items.push({ key: i.key, label: PREFERENCES.find((p) => p.id === id)?.label ?? id, result: OF[i.verdict] });
  }
  const n = (k: CoverageResult) => items.filter((i) => i.result === k).length;
  const met = n('met');
  const check = n('check');
  const unmet = n('unmet');
  const total = met + check + unmet;
  return { met, check, unmet, unknown: n('unknown'), total, percent: total ? Math.floor((met * 100) / total) : null, items };
}

const cache = new WeakMap<FitAll, Map<string, CoverageRow[]>>();
const RANK: Record<FitStatus, number> = Object.fromEntries(FIT_STATUSES.map((s, i) => [s, i])) as Record<FitStatus, number>;
const collator = new Intl.Collator('ko-KR');

/**
 * D126 정렬(P47 영현 보완): ① 백분율 높은 순(판정할 조건 없음은 맨 뒤) ② 판정 못함 적은 순 ③ 신호등 순서 ④ 맞음 수 많은 순 ⑤ 가나다.
 * 신호등 회색 단지는 화면에서 따로 묶는다(splitCoverage) — 묶음 안도 이 정렬 그대로.
 */
export function compareCoverage(a: CoverageRow, b: CoverageRow): number {
  const pa = a.percent ?? -1;
  const pb = b.percent ?? -1;
  if (pa !== pb) return pb - pa;
  if (a.unknown !== b.unknown) return a.unknown - b.unknown;
  if (a.status !== b.status) return RANK[a.status] - RANK[b.status];
  if (a.met !== b.met) return b.met - a.met;
  return collator.compare(a.name, b.name) || a.complexId.localeCompare(b.complexId);
}

/** 범위(관심 동, 비면 강남구 전체)의 단지를 D126 순서로. 같은 FitAll·같은 범위면 다시 계산하지 않는다 */
export function coverageList(all: FitAll, dongs?: readonly string[] | null): CoverageRow[] {
  const set = dongs && dongs.length ? new Set(dongs) : null;
  const key = set ? [...set].sort().join(',') : '*';
  let m = cache.get(all);
  if (!m) {
    m = new Map();
    cache.set(all, m);
  }
  const hit = m.get(key);
  if (hit) return hit;
  const rows: CoverageRow[] = [];
  for (const [id, r] of Object.entries(all.byId)) {
    const meta = all.meta[id];
    if (!meta) continue;
    if (set && !set.has(meta.bjd)) continue;
    rows.push({ complexId: id, name: meta.name, bjd: meta.bjd, assetType: meta.assetType, status: r.status, price: priceResultOfFit(r), bottom: bottomReasonOfFit(r), ...coverageOf(r, meta.assetType) });
  }
  rows.sort(compareCoverage);
  m.set(key, rows);
  return rows;
}

/** 본 목록(회색 아닌 단지)과 회색 묶음("가격을 판정할 자료가 없는 단지")으로 나눈다. 순서는 그대로 */
export function splitCoverage(rows: readonly CoverageRow[]): { main: CoverageRow[]; gray: CoverageRow[] } {
  const main: CoverageRow[] = [];
  const gray: CoverageRow[] = [];
  for (const r of rows) (r.status === 'gray' ? gray : main).push(r);
  return { main, gray };
}

/**
 * P48 D128 가격 묶음. 영현 원칙 "가격이 가장 중요"(V5 F1)에 따라 본 목록을 신호등 판정의 **가격 결과 그대로** 세 묶음으로 나눈다
 * (다시 계산하지 않음 — 가중치·점수가 아니라 사용자가 가장 중요하다고 한 조건으로 나눈 사실 묶음).
 *   met   "가격이 맞아요"        = 가격 pass(내 돈으로 맞음 + 대출을 더하면 맞음 — 초록·파랑의 가격 결과)
 *   check "가격 확인이 필요해요" = 가격 partial + 판정 못함(예산 없음 등)
 *   unmet "가격이 안 맞아요"      = 가격 fail
 * 충족률 분모·계산(D125)은 그대로(가격도 분모의 한 조건). 묶음 안 정렬은 D126 그대로.
 */
export type PriceGroup = 'met' | 'check' | 'unmet';
export const PRICE_GROUPS: readonly PriceGroup[] = ['met', 'check', 'unmet'];
/**
 * 가격 결과 넷: 세 묶음 + 'nodata'(가격을 판정할 자료가 없음 — 추정 시세가 없거나 고른 평형대에 거래가 없어 신호등에 가격 줄이 없음).
 * 'nodata'는 맨 아래 접힌 "가격을 판정할 자료가 없는 단지" 묶음(신호등 회색과 같은 묶음)으로 간다. 예산이 비었거나 가격 기준이 아직 없는
 * 판정 못함은 사용자가 채우면 판정되므로 '확인이 필요해요'(check).
 */
export type PriceResult = PriceGroup | 'nodata';

/** 신호등 결과 → 가격 결과(가격 줄 그대로, 다시 계산하지 않음) */
export function priceResultOfFit(r: FitResult): PriceResult {
  const price = r.items.find((i) => i.key === 'price');
  if (!price) return 'nodata';
  if (price.verdict === 'pass') return 'met';
  if (price.verdict === 'fail') return 'unmet';
  if (price.verdict === 'partial') return 'check';
  return price.fact === NO_ESTIMATE_FACT ? 'nodata' : 'check';
}

/** 한 줄의 가격 결과(줄에 담긴 값, 없으면 조건별 결과의 '가격' 줄로 — 그때는 판정 못함을 '확인 필요'로 본다) */
export function priceGroupOf(c: Pick<Coverage, 'items'> & { price?: PriceResult }): PriceResult {
  if (c.price) return c.price;
  const r = c.items.find((i) => i.key === 'price')?.result ?? 'unknown';
  return r === 'met' ? 'met' : r === 'unmet' ? 'unmet' : 'check';
}

/** 단지 하나의 가격 결과(신호등 결과에서). 없는 단지면 null */
export function priceGroup(all: FitAll, complexId: string): PriceResult | null {
  const r = all.byId[complexId];
  return r ? priceResultOfFit(r) : null;
}

/**
 * P49 D135 맨 아래 까닭 묶음(D128 보완). 가격 세 묶음 밖으로 보낸 단지를 까닭별로 나눈다(신호등 결과를 그대로 읽음 — 다시 판정하지 않음).
 * 한 단지는 한 묶음에만, 우선순위는 이 순서:
 *   no_band_trades "고른 평형대 거래가 없는 단지" = 평형대 줄 fail(최근 3년 거래 기록에 고른 평형대가 없음 — 평형대 조건의 사실)
 *   no_estimate    "시세 추정이 없는 단지"       = 고른 평형대 거래는 있는데 추정 시세가 없음(가격 줄 = 추정 없음)
 *   no_data        "판단할 자료가 없는 단지"     = 그 밖(최근 3년 이 단지 거래 기록이 아예 없음 등 — 신호등 회색, '꼭' 조건이 안 맞으면 빨강)
 */
export type BottomReason = 'no_band_trades' | 'no_estimate' | 'no_data';
export const BOTTOM_REASONS: readonly BottomReason[] = ['no_band_trades', 'no_estimate', 'no_data'];

/** 신호등 결과 → 맨 아래 까닭(가격 세 묶음에 들어가는 단지면 null) */
export function bottomReasonOfFit(r: FitResult): BottomReason | null {
  const p = priceResultOfFit(r);
  if (r.status !== 'gray' && p !== 'nodata') return null;
  const band = r.items.find((i) => i.key === 'band');
  if (band?.verdict === 'fail') return 'no_band_trades';
  if (band?.verdict === 'pass' && r.items.find((i) => i.key === 'price')?.fact === NO_ESTIMATE_FACT) return 'no_estimate';
  return 'no_data';
}

/** 단지 하나의 맨 아래 까닭(신호등 결과에서). 없는 단지·가격 묶음 단지면 null */
export function bottomReason(all: FitAll, complexId: string): BottomReason | null {
  const r = all.byId[complexId];
  return r ? bottomReasonOfFit(r) : null;
}

export interface CoverageGroups {
  met: CoverageRow[];
  check: CoverageRow[];
  unmet: CoverageRow[];
  /** P49 D135 맨 아래 까닭 묶음(각 기본 접힘) */
  bottom: Record<BottomReason, CoverageRow[]>;
  /** 맨 아래 묶음 셋을 순서대로 합친 것(옛 "가격을 판정할 자료가 없는 단지" — 합계 확인용) */
  gray: CoverageRow[];
}

/** 목록을 가격 묶음 + 까닭 묶음으로. 각 묶음 안 순서는 D126 정렬 그대로 */
export function groupByPrice(rows: readonly CoverageRow[]): CoverageGroups {
  const out: CoverageGroups = { met: [], check: [], unmet: [], bottom: { no_band_trades: [], no_estimate: [], no_data: [] }, gray: [] };
  for (const r of rows) {
    const g = priceGroupOf(r);
    if (r.status === 'gray' || g === 'nodata') out.bottom[r.bottom ?? 'no_data'].push(r);
    else out[g].push(r);
  }
  out.gray = BOTTOM_REASONS.flatMap((k) => out.bottom[k]);
  return out;
}

/** 범위의 단지를 가격 묶음별 배열로(coverageList + groupByPrice) */
export function coverageGroups(all: FitAll, dongs?: readonly string[] | null): CoverageGroups {
  return groupByPrice(coverageList(all, dongs));
}

/** 단지 하나(목록과 같은 계산) */
export function coverageFor(all: FitAll, complexId: string): Coverage | null {
  const r = all.byId[complexId];
  const meta = all.meta[complexId];
  return r && meta ? coverageOf(r, meta.assetType) : null;
}
