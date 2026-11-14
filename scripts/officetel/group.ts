/**
 * P10 B-1 오피스텔 단지 묶기. 순수 함수(파일은 build-officetels.ts가 읽고 쓴다).
 *
 * - 식별: 법정동 + 정규화 이름. 아파트 이름 정규화(brand-map.yaml·name-aliases.yaml, normalizeName)를 그대로 쓰고
 *   '오피스텔'이라는 말만 더 뺀다. K-apt·건축물대장에는 없어 실거래(매매·전월세)만 쓴다.
 * - 같은 이름이라도 법정동이 다르면 다른 단지다.
 * - 같은 법정동 안에서 정규화 이름이 포함 관계면 아파트 규칙(namesCompatible: 짧은 쪽 3글자 이상, 나머지에 숫자·차·단지·
 *   로마자 차수 없음)으로 판단해 합친다. 건축연도 최빈값이 둘 다 있고 1년 넘게 다르면 합치지 않는다. 합친 건을 merges로 남긴다.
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
}

/** 합칠 때 건축연도 최빈값 차이 허용(년) */
export const MERGE_BUILD_YEAR_TOLERANCE = 1;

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
  merges: { bjd_code: string; officetel_id: string; into: string; names: string[] }[];
  directDeals: number;
}

export function groupOfficetels(
  trades: readonly OffiTradeRecord[],
  rents: readonly OffiRentRecord[],
  rules: readonly NameAlias[] = [],
): GroupResult {
  type Name = {
    bjd: string;
    norm: string;
    raw: string[];
    dong: string;
    years: number[];
    n: number;
  };
  const names = new Map<string, Name>();
  const add = (bjd: string, raw: string, dong: string, year: number | null) => {
    const norm = officetelNorm(raw, rules);
    if (!norm) return;
    const k = `${bjd}|${norm}`;
    const v = names.get(k) ?? { bjd, norm, raw: [], dong, years: [], n: 0 };
    v.raw.push(raw);
    if (year !== null) v.years.push(year);
    v.n++;
    names.set(k, v);
  };
  for (const t of trades)
    if (!t.cancelled) add(t.bjd_code, t.building_name, t.dong_name, t.build_year);
  for (const r of rents) add(r.bjd_code, r.name, r.dong_name, r.build_year);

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
        if (!namesCompatible(c.norm, v.norm)) return false;
        const cy = mode(c.years);
        return cy === null || vy === null || Math.abs(cy - vy) <= MERGE_BUILD_YEAR_TOLERANCE;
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
  };
  const acc = new Map<string, Acc>();
  const get = (id: string) => {
    const a = acc.get(id) ?? { trades: [], direct: 0, rents: [] };
    acc.set(id, a);
    return a;
  };
  let directDeals = 0;
  for (const t of trades) {
    if (t.cancelled) continue;
    const id = idOf(t.bjd_code, t.building_name);
    if (!id) continue;
    if (isDirect(t)) {
      get(id).direct++;
      directDeals++;
    } else get(id).trades.push(t);
  }
  for (const r of rents) {
    const id = idOf(r.bjd_code, r.name);
    if (id) get(id).rents.push(r);
  }

  const complexes: OfficetelComplex[] = [];
  const merges: GroupResult['merges'] = [];
  for (const [canon, ms] of members) {
    const id = officetelId(canon.bjd, canon.norm);
    const a = acc.get(id) ?? { trades: [], direct: 0, rents: [] };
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
    });
    if (ms.length > 1)
      merges.push({
        bjd_code: canon.bjd,
        officetel_id: id,
        into: canon.norm,
        names: ms.map((m) => m.norm),
      });
  }
  complexes.sort(
    (a, b) => a.bjd_code.localeCompare(b.bjd_code) || a.name.localeCompare(b.name, 'ko'),
  );
  return { complexes, idOf, merges, directDeals };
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
