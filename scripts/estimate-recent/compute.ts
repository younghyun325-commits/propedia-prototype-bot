/**
 * DS14-C 최근 거래가 없는 단지·평형의 추정가(순수 함수 — 자료 만드는 스크립트와 되돌려 맞추기 시험이 같이 씀). 화면·서버는 다시 계산하지 않는다.
 *  - 방법(D634): M2 시간 감쇠 다중 사례(사례 1건이면 M1 시점수정) · M3 같은 단지 다른 평형 비율 · M4 같은 동 공시가격 배율.
 *    M5(현실화율 역산)는 현실화율 69%를 국토교통부 발표로 확인했지만(D642) 되돌려 맞추기에서 오차가 나빠져(7.0% → 8.1%) 빼고, M6(전세가율)은 전세가율 출처가 없어 다음으로.
 *  - 지수 = P6 자체 지수(index.json — 같은 단지·같은 면적 묶음의 월 효과, 해제 제외) smoothed. R-ONE은 키가 없어 쓰지 않음(D635).
 *  - 입력에서 해제(사실 파일이 이미 뺌)·직거래를 뺀다. 결과 = 방법 값의 중앙값, 범위 = 최솟값~최댓값, 2개 미만이면 없음, 차이 30% 넘으면 없음·10% 넘으면 경고.
 *  - M1·M2는 같은 자료라 한 표만(M2, 사례 1건이면 M1).
 *  - 호 단위·㎡당 공시가격은 결과에 넣지 않는다(H-67) — M4는 평형 묶음 공시가격 중위값만 쓴다.
 */

/** 거래 한 건(해제는 이미 빠짐) */
export interface Pt {
  /** 달 번호(연 × 12 + 월 − 1) */
  ym: number;
  /** 만 원 */
  p: number;
  m2: number;
  direct: boolean;
}

export interface ComplexIn {
  cx: string;
  type: 'apt' | 'officetel';
  /** 법정동 코드(M4 이웃) */
  bjd: string;
  /** 묶음(칩 또는 평형대) → 거래 */
  groups: Map<string, Pt[]>;
  /** 묶음 → 공동주택 공시가격 중위값(만 원, 가장 최근 해) — 없으면 없음 */
  pub: Map<string, number>;
}

export interface EstimateParams {
  /** 시간 감쇠 λ(월마다) */
  lambda: number;
  /** "최근" 창(달 수 — 기준 달 포함) */
  recentMonths: number;
  /** 과거 사례 창의 가장 오래된 달(기준 달에서 몇 달 전까지) */
  pastMonths: number;
  /** 방법 최소 개수 */
  minMethods: number;
  /** 경고 문턱·버림 문턱((최대 − 최소) ÷ 중앙값) */
  warnSpread: number;
  dropSpread: number;
  /** M4 이웃 최소 단지 수 */
  m4MinNeighbors: number;
  /** 표시 반올림(만 원) */
  roundMan: number;
}

export type MethodId = 'M1' | 'M2' | 'M3' | 'M4';
export interface MethodValue {
  id: MethodId;
  /** 만 원 */
  v: number;
  /** 쓴 사례 수(거래 또는 이웃 단지) */
  n: number;
}
export type EstimateResult =
  | { ok: true; v: number; raw: number; lo: number; hi: number; spread: number; warn: boolean; methods: MethodValue[] }
  | { ok: false; reason: 'few' | 'spread'; methods: MethodValue[] };

export const ymOf = (d: string): number => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1;
export const ymText = (n: number): string => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;

export function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** 지수(달 번호 → 값) */
export type IndexFn = (ym: number) => number | null;

const recentOf = (pts: readonly Pt[], now: number, P: EstimateParams) => pts.filter((t) => t.ym > now - P.recentMonths && t.ym <= now);
const pastOf = (pts: readonly Pt[], now: number, P: EstimateParams) => pts.filter((t) => !t.direct && t.ym <= now - P.recentMonths && t.ym >= now - P.pastMonths);

/** 최근 창 안 거래(해제 제외 — 직거래 포함)가 있는 묶음 = 추정하지 않음(실거래를 씀) */
export const hasRecent = (pts: readonly Pt[] | undefined, now: number, P: EstimateParams): boolean => !!pts && recentOf(pts, now, P).length > 0;

/** 시점수정한 ㎡당 가격(지수가 없는 달이면 null) */
function adjPerM2(t: Pt, now: number, idx: IndexFn): number | null {
  const a = idx(t.ym);
  const b = idx(now);
  return a && b ? (t.p / t.m2) * (b / a) : null;
}

/** M2(사례 1건이면 M1) — 같은 묶음 과거 사례 시점수정 × 시간 감쇠 가중평균 × 대상 면적 */
export function methodM2(past: readonly Pt[], tm2: number, now: number, idx: IndexFn, P: EstimateParams): MethodValue | null {
  let sw = 0;
  let s = 0;
  let n = 0;
  for (const t of past) {
    const a = adjPerM2(t, now, idx);
    if (a === null) continue;
    const w = Math.exp(-P.lambda * (now - t.ym));
    sw += w;
    s += w * a;
    n += 1;
  }
  if (!n) return null;
  return { id: n === 1 ? 'M1' : 'M2', v: (s / sw) * tm2, n };
}

/** M3 — 같은 단지 다른 묶음의 최근 ㎡당 중위값 × 과거 두 묶음 ㎡당 비율(시점수정) × 대상 면적. 다른 묶음이 여럿이면 그 값들의 중앙값 */
export function methodM3(c: ComplexIn, band: string, past: readonly Pt[], tm2: number, now: number, idx: IndexFn, P: EstimateParams): MethodValue | null {
  const own = past.map((t) => adjPerM2(t, now, idx)).filter((x): x is number => x !== null);
  if (!own.length) return null;
  const A = median(own);
  const vals: number[] = [];
  let n = 0;
  for (const [b, pts] of c.groups) {
    if (b === band) continue;
    const rec = recentOf(pts, now, P).filter((t) => !t.direct);
    const pa = pastOf(pts, now, P)
      .map((t) => adjPerM2(t, now, idx))
      .filter((x): x is number => x !== null);
    if (!rec.length || !pa.length) continue;
    vals.push(median(rec.map((t) => t.p / t.m2)) * (A / median(pa)) * tm2);
    n += rec.length;
  }
  return vals.length ? { id: 'M3', v: median(vals), n } : null;
}

/** M4 — 같은 동(같은 종류) 이웃 단지들의 같은 묶음 "최근 거래 중위값 ÷ 공시가격 중위값" 배율 중위값 × 대상 공시가격 중위값 */
export function methodM4(c: ComplexIn, band: string, all: readonly ComplexIn[], now: number, P: EstimateParams): MethodValue | null {
  const mine = c.pub.get(band);
  if (!mine) return null;
  const ratios: number[] = [];
  for (const o of all) {
    if (o.cx === c.cx || o.bjd !== c.bjd || o.type !== c.type) continue;
    const pub = o.pub.get(band);
    const rec = recentOf(o.groups.get(band) ?? [], now, P).filter((t) => !t.direct);
    if (!pub || !rec.length) continue;
    ratios.push(median(rec.map((t) => t.p)) / pub);
  }
  return ratios.length >= P.m4MinNeighbors ? { id: 'M4', v: median(ratios) * mine, n: ratios.length } : null;
}

/** 방법 값 → 결과(중앙값 · 범위 · 경고/버림) */
export function combine(methods: MethodValue[], P: EstimateParams): EstimateResult {
  if (methods.length < P.minMethods) return { ok: false, reason: 'few', methods };
  const vs = methods.map((m) => m.v);
  const raw = median(vs);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const spread = (hi - lo) / raw;
  if (spread > P.dropSpread) return { ok: false, reason: 'spread', methods };
  const r = (x: number) => Math.round(x / P.roundMan) * P.roundMan;
  return { ok: true, v: r(raw), raw, lo: r(lo), hi: r(hi), spread, warn: spread > P.warnSpread, methods: methods.map((m) => ({ ...m, v: r(m.v) })) };
}

/** 단지 한 묶음의 추정(과거 사례만 씀 — 운영·되돌려 맞추기 같은 함수) */
export function estimateGroup(c: ComplexIn, band: string, all: readonly ComplexIn[], now: number, idx: IndexFn, P: EstimateParams): EstimateResult {
  const pts = c.groups.get(band) ?? [];
  const past = pastOf(pts, now, P);
  // 대상 면적 = 과거 사례 면적 중앙값(최근 거래는 쓰지 않음)
  const tm2 = past.length ? median(past.map((t) => t.m2)) : 0;
  const methods = [tm2 ? methodM2(past, tm2, now, idx, P) : null, tm2 ? methodM3(c, band, past, tm2, now, idx, P) : null, methodM4(c, band, all, now, P)].filter((m): m is MethodValue => m !== null);
  return combine(methods, P);
}

/** 되돌려 맞추기 — 최근 창 거래가 있는 묶음에서 그 거래를 숨기고(과거만 쓰는 같은 함수) 추정 → 최근 중위 거래가와 비교 */
export interface BacktestRow {
  cx: string;
  band: string;
  actual: number;
  est: number | null;
  reason: 'few' | 'spread' | null;
  err: number | null;
  warn: boolean;
  methods: MethodValue[];
}
export function backtest(all: readonly ComplexIn[], now: number, idx: IndexFn, P: EstimateParams): BacktestRow[] {
  const out: BacktestRow[] = [];
  for (const c of all)
    for (const [band, pts] of c.groups) {
      const rec = recentOf(pts, now, P).filter((t) => !t.direct);
      if (!rec.length) continue;
      const actual = median(rec.map((t) => t.p));
      const r = estimateGroup(c, band, all, now, idx, P);
      out.push({ cx: c.cx, band, actual, est: r.ok ? r.raw : null, reason: r.ok ? null : r.reason, err: r.ok ? Math.abs(r.raw - actual) / actual : null, warn: r.ok && r.warn, methods: r.methods });
    }
  return out;
}

export interface BacktestSummary {
  groups: number;
  estimated: number;
  medianErr: number | null;
  within10: number | null;
  warnShare: number | null;
  byMethod: Partial<Record<MethodId, { n: number; medianErr: number }>>;
  noEstimate: { few: number; spread: number };
}
export function summarizeBacktest(rows: readonly BacktestRow[]): BacktestSummary {
  const ok = rows.filter((r) => r.err !== null);
  const errs = ok.map((r) => r.err!);
  const byMethod: BacktestSummary['byMethod'] = {};
  for (const id of ['M1', 'M2', 'M3', 'M4'] as const) {
    const e = rows.flatMap((r) => r.methods.filter((m) => m.id === id).map((m) => Math.abs(m.v - r.actual) / r.actual));
    if (e.length) byMethod[id] = { n: e.length, medianErr: median(e) };
  }
  return {
    groups: rows.length,
    estimated: ok.length,
    medianErr: errs.length ? median(errs) : null,
    within10: errs.length ? errs.filter((e) => e <= 0.1).length / errs.length : null,
    warnShare: ok.length ? ok.filter((r) => r.warn).length / ok.length : null,
    byMethod,
    noEstimate: { few: rows.filter((r) => r.reason === 'few').length, spread: rows.filter((r) => r.reason === 'spread').length },
  };
}
