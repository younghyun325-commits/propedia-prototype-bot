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
import { FIT_STATUSES, type FitAll, type FitResult, type FitStatus, type FitVerdict } from './fit';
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
    rows.push({ complexId: id, name: meta.name, bjd: meta.bjd, assetType: meta.assetType, status: r.status, ...coverageOf(r, meta.assetType) });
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

/** 단지 하나(목록과 같은 계산) */
export function coverageFor(all: FitAll, complexId: string): Coverage | null {
  const r = all.byId[complexId];
  const meta = all.meta[complexId];
  return r && meta ? coverageOf(r, meta.assetType) : null;
}
