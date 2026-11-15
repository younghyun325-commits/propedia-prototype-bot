/**
 * P10 B-1 오피스텔 단지 묶기. 순수 함수(파일은 build-officetels.ts가 읽고 쓴다).
 *
 * - 식별: 법정동 + 정규화 이름. 아파트 이름 정규화(brand-map.yaml·name-aliases.yaml, normalizeName)를 그대로 쓰고
 *   '오피스텔'이라는 말만 더 뺀다. K-apt·건축물대장에는 없어 실거래(매매·전월세)만 쓴다.
 * - 같은 이름이라도 법정동이 다르면 다른 단지다.
 * - 같은 법정동 안에서 정규화 이름이 포함 관계면 아파트 규칙(namesCompatible: 짧은 쪽 3글자 이상, 나머지에 숫자·차·단지·
 *   로마자 차수 없음)으로 판단해 합친다. 건축연도 최빈값이 둘 다 있고 2년 넘게 다르면 합치지 않는다(P11 A-2, P10은 1년).
 *   합친 건을 merges로 남긴다(근거: 이름별 건축연도 최빈값·거래 수·전용면적 범위·지번 최빈값).
 * - P11 A-2 사람이 정한 결정(data-src/officetel-overrides.yaml, decision split | merge)이 자동 규칙보다 우선한다.
 *   decision null이면 자동 규칙을 따른다.
 * - P11 B-3 대표 PNU = 묶음 실거래(해제 제외) PNU 최빈값(pnu, 지도 대시보드에 넘길 지번 주소). 좌표는 쓰지 않는다.
 * - officetel_id = OF-{법정동 10자리}-{정규화 이름 sha1 앞 8자리}(합친 묶음은 대표 이름 기준). 아파트 id(kapt:·aptseq:)와 겹치지 않는다.
 */
import { createHash } from 'node:crypto';
import { officetelBand, OFFICETEL_BANDS, type OfficetelBand } from '../../src/engine/areaBand';
import { median } from '../../src/engine/stats';
import type { OfficetelComplex } from '../../src/data/officetel';
import { namesCompatible, normalizeName, type NameAlias } from '../gangnam/names';

export interface OffiTradeRecord {
  building_name: string;
  bjd_code: string;
  dong_name: string;
  build_year: number | null;
  area_m2: number;
  floor: number;
  price_man: number;
  contract_date: string;
  deal_type: string;
  cancelled: boolean;
  jibun?: string | null;
  pnu?: string | null;
}

export interface OffiRentRecord {
  name: string;
  bjd_code: string;
  dong_name: string;
  build_year: number | null;
  area_m2: number;
  floor: number;
  deposit_man: number;
  monthly_man: number;
  contract_date: string;
  contract_kind?: string | null;
  jibun?: string | null;
  pnu?: string | null;
}

/** 합칠 때 건축연도 최빈값 차이 허용(년). 2년 넘게 다르면 합치지 않는다(P11 A-2) */
export const MERGE_BUILD_YEAR_TOLERANCE = 2;

/** P11 A-2 사람이 정한 합치기 결정(data-src/officetel-overrides.yaml). null이면 자동 규칙 */
export interface OfficetelOverride {
  names: string[];
  bjd_code: string;
  decision: 'split' | 'merge' | null;
  note?: string;
}

/** 합침 근거(이름별) */
export interface MergeEvidence {
  name: string;
  build_year_mode: number | null;
  /** 실거래 건수(매매 해제 제외 + 전월세) */
  records: number;
  area_m2: { min: number; max: number } | null;
  jibun_mode: string | null;
}

export function officetelNorm(name: string, rules: readonly NameAlias[] = []): string {
  const n = normalizeName(name.replace(/오피스텔/g, ' '), rules).replace(/오피스텔/g, '');
  if (n) return n;
  // 이름 자리에 지번만 괄호로 온 거래("(96)", "(143-19)"): 괄호를 빼면 비므로 지번으로 묶는다
  const jibun = name.normalize('NFKC').replace(/[^0-9-]/g, '');
  return jibun ? `지번${jibun}` : '';
}

export function officetelId(bjdCode: string, norm: string): string {
  return `OF-${bjdCode}-${createHash('sha1').update(norm).digest('hex').slice(0, 8)}`;
}

const isDirect = (t: Pick<OffiTradeRecord, 'deal_type'>) => t.deal_type.trim() === '직거래';

function mode<T>(xs: readonly T[]): T | null {
  const c = new Map<T, number>();
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
  let best: T | null = null;
  let n = 0;
  for (const [k, v] of c) if (v > n) [best, n] = [k, v];
  return best;
}

export interface GroupResult {
  complexes: OfficetelComplex[];
  /** (법정동, 원래 이름) → officetel_id */
  idOf: (bjdCode: string, rawName: string) => string | null;
  merges: {
    bjd_code: string;
    officetel_id: string;
    into: string;
    names: string[];
    /** auto = 자동 규칙, override = officetel-overrides.yaml decision merge */
    decided_by: 'auto' | 'override';
    evidence: MergeEvidence[];
  }[];
  /** override로 나눈 쌍(자동 규칙이면 합쳤을 것) */
  splits: { bjd_code: string; names: string[]; evidence: MergeEvidence[] }[];
  directDeals: number;
}

/** 두 정규화 이름에 대한 사람의 결정(같은 법정동, 두 이름이 모두 names에 있을 때) */
export function overrideDecision(
  overrides: readonly OfficetelOverride[],
  bjd: string,
  a: string,
  b: string,
  rules: readonly NameAlias[] = [],
): 'split' | 'merge' | null {
  for (const o of overrides) {
    if (o.bjd_code !== bjd || o.decision === null) continue;
    const ns = new Set(o.names.map((n) => officetelNorm(n, rules)));
    if (ns.has(a) && ns.has(b)) return o.decision;
  }
  return null;
}

/** 자동 규칙: 이름 포함 관계(namesCompatible) + 건축연도 최빈값 차이 ≤ 2년(둘 중 하나라도 없으면 이름만) */
export function autoMergeable(
  aNorm: string,
  aYear: number | null,
  bNorm: string,
  bYear: number | null,
): boolean {
  if (!namesCompatible(aNorm, bNorm)) return false;
  return aYear === null || bYear === null || Math.abs(aYear - bYear) <= MERGE_BUILD_YEAR_TOLERANCE;
}

export function groupOfficetels(
  trades: readonly OffiTradeRecord[],
  rents: readonly OffiRentRecord[],
  rules: readonly NameAlias[] = [],
  overrides: readonly OfficetelOverride[] = [],
): GroupResult {
  type Name = {
    bjd: string;
    norm: string;
    raw: string[];
    dong: string;
    years: number[];
    n: number;
    areas: number[];
    jibuns: string[];
  };
  const names = new Map<string, Name>();
  const add = (
    bjd: string,
    raw: string,
    dong: string,
    year: number | null,
    area: number,
    jibun: string | null | undefined,
  ) => {
    const norm = officetelNorm(raw, rules);
    if (!norm) return;
    const k = `${bjd}|${norm}`;
    const v = names.get(k) ?? {
      bjd,
      norm,
      raw: [],
      dong,
      years: [],
      n: 0,
      areas: [],
      jibuns: [],
    };
    v.raw.push(raw);
    if (year !== null) v.years.push(year);
    v.areas.push(area);
    if (jibun) v.jibuns.push(jibun);
    v.n++;
    names.set(k, v);
  };
  for (const t of trades)
    if (!t.cancelled)
      add(t.bjd_code, t.building_name, t.dong_name, t.build_year, t.area_m2, t.jibun);
  for (const r of rents) add(r.bjd_code, r.name, r.dong_name, r.build_year, r.area_m2, r.jibun);
  const evidence = (v: Name): MergeEvidence => ({
    name: v.norm,
    build_year_mode: mode(v.years),
    records: v.n,
    area_m2: v.areas.length ? { min: Math.min(...v.areas), max: Math.max(...v.areas) } : null,
    jibun_mode: mode(v.jibuns),
  });
  const splits: GroupResult['splits'] = [];
  const mergedByOverride = new Set<Name>();

  // 같은 법정동에서 거래 많은 이름부터 대표로, 포함 관계면 합친다
  const byDong = new Map<string, Name[]>();
  for (const v of names.values()) byDong.set(v.bjd, [...(byDong.get(v.bjd) ?? []), v]);
  const canonOf = new Map<string, Name>();
  const members = new Map<Name, Name[]>();
  for (const list of byDong.values()) {
    const sorted = [...list].sort((a, b) => b.n - a.n || a.norm.localeCompare(b.norm));
    const canons: Name[] = [];
    for (const v of sorted) {
      const vy = mode(v.years);
      const target = canons.find((c) => {
        const d = overrideDecision(overrides, v.bjd, c.norm, v.norm, rules);
        if (d === 'split') {
          if (autoMergeable(c.norm, mode(c.years), v.norm, vy))
            splits.push({
              bjd_code: v.bjd,
              names: [c.norm, v.norm],
              evidence: [evidence(c), evidence(v)],
            });
          return false;
        }
        if (d === 'merge') {
          mergedByOverride.add(c);
          return true;
        }
        return autoMergeable(c.norm, mode(c.years), v.norm, vy);
      });
      if (target) {
        canonOf.set(`${v.bjd}|${v.norm}`, target);
        members.get(target)!.push(v);
      } else {
        canons.push(v);
        canonOf.set(`${v.bjd}|${v.norm}`, v);
        members.set(v, [v]);
      }
    }
  }
  const idOf = (bjd: string, raw: string): string | null => {
    const c = canonOf.get(`${bjd}|${officetelNorm(raw, rules)}`);
    return c ? officetelId(c.bjd, c.norm) : null;
  };

  type Acc = {
    trades: OffiTradeRecord[];
    direct: number;
    rents: OffiRentRecord[];
    /** 해제 아닌 매매(직거래 포함)·전월세의 PNU(대표 지번 최빈값) */
    pnus: string[];
  };
  const acc = new Map<string, Acc>();
  const get = (id: string) => {
    const a = acc.get(id) ?? { trades: [], direct: 0, rents: [], pnus: [] };
    acc.set(id, a);
    return a;
  };
  const okPnu = (p: string | null | undefined): p is string => !!p && /^\d{19}$/.test(p);
  let directDeals = 0;
  for (const t of trades) {
    if (t.cancelled) continue;
    const id = idOf(t.bjd_code, t.building_name);
    if (!id) continue;
    if (okPnu(t.pnu)) get(id).pnus.push(t.pnu);
    if (isDirect(t)) {
      get(id).direct++;
      directDeals++;
    } else get(id).trades.push(t);
  }
  for (const r of rents) {
    const id = idOf(r.bjd_code, r.name);
    if (!id) continue;
    get(id).rents.push(r);
    if (okPnu(r.pnu)) get(id).pnus.push(r.pnu);
  }

  const complexes: OfficetelComplex[] = [];
  const merges: GroupResult['merges'] = [];
  for (const [canon, ms] of members) {
    const id = officetelId(canon.bjd, canon.norm);
    const a = acc.get(id) ?? { trades: [], direct: 0, rents: [], pnus: [] };
    const raws = ms.flatMap((m) => m.raw);
    const areas = [...a.trades.map((t) => t.area_m2), ...a.rents.map((r) => r.area_m2)];
    const floors = [...a.trades.map((t) => t.floor), ...a.rents.map((r) => r.floor)];
    const bands = new Set<OfficetelBand>(areas.map(officetelBand));
    const years = a.trades.length
      ? a.trades.flatMap((t) => (t.build_year === null ? [] : [t.build_year]))
      : ms.flatMap((m) => m.years);
    const variants = [...new Set(raws)].sort();
    complexes.push({
      officetel_id: id,
      name: mode(raws)!,
      name_norm: canon.norm,
      name_variants: variants,
      bjd_code: canon.bjd,
      dong_name: canon.dong,
      build_year: mode(years),
      trade_count_36m: a.trades.length,
      rent_count_36m: a.rents.length,
      direct_deal_36m: a.direct,
      area_m2: areas.length
        ? {
            min: Math.min(...areas),
            max: Math.max(...areas),
            median: Math.round(median(areas) * 100) / 100,
          }
        : { min: 0, max: 0, median: 0 },
      floor: floors.length ? { min: Math.min(...floors), max: Math.max(...floors) } : null,
      area_bands: OFFICETEL_BANDS.filter((b) => bands.has(b)),
      pnu: a.pnus.length ? modeSorted(a.pnus) : null,
      pnu_distinct: new Set(a.pnus).size,
    });
    if (ms.length > 1)
      merges.push({
        bjd_code: canon.bjd,
        officetel_id: id,
        into: canon.norm,
        names: ms.map((m) => m.norm),
        decided_by: mergedByOverride.has(canon) ? 'override' : 'auto',
        evidence: ms.map(evidence),
      });
  }
  complexes.sort(
    (a, b) => a.bjd_code.localeCompare(b.bjd_code) || a.name.localeCompare(b.name, 'ko'),
  );
  return { complexes, idOf, merges, splits, directDeals };
}

/** 최빈값(같으면 사전 순 앞) */
function modeSorted(xs: readonly string[]): string | null {
  const c = new Map<string, number>();
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
  let best: string | null = null;
  let n = 0;
  for (const [k, v] of [...c.entries()].sort((p, q) => p[0].localeCompare(q[0])))
    if (v > n) [best, n] = [k, v];
  return best;
}

/** 평형대 구간별 매매 거래 분포(B-2): 중개거래·해제 아님 */
export function bandDistribution(
  trades: readonly Pick<OffiTradeRecord, 'area_m2' | 'cancelled' | 'deal_type'>[],
): { band: OfficetelBand; n: number; share: number }[] {
  const used = trades.filter((t) => !t.cancelled && !isDirect(t));
  return OFFICETEL_BANDS.map((band) => {
    const n = used.filter((t) => officetelBand(t.area_m2) === band).length;
    return { band, n, share: used.length ? Math.round((n / used.length) * 10000) / 10000 : 0 };
  });
}

/** 한 구간에 70% 넘게 몰렸는지(보고만, 구간을 바꾸지 않는다) */
export const BAND_CONCENTRATION_LIMIT = 0.7;
