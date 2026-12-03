/**
 * A03 B-2·B-4 단지 마스터 만들기(순수 함수 — 파일 읽기·쓰기는 build-master.ts).
 *
 * 새 매칭을 만들지 않는다: 단지 묶음(아파트 complexes.json의 kapt:·aptseq: 단지, 오피스텔 officetels-complexes.json)과 그 연결(apt_seqs·PNU)은
 * 기존 매칭(scripts/gangnam/match — P5) 결과를 그대로 쓰고, 마스터는 그 위에 PNU 목록·2D 영역·대표점·사실 요약을 엮는다.
 * 이름만 같은 후보는 잇지 않고 보고서(report.ts)에만 올린다. 예외는 overrides.ts(두 파일 합침).
 */
import type { ComplexMasterFile, MasterRow, MasterSummary } from '../../src/data/complexMaster';
import type { ComplexFactsFile } from '../../src/engine/facts/types';
import { factOf } from '../../src/engine/facts/build';
import { toUrlId } from '../../src/domain/complexId';
import type { MergedOverride } from './overrides';
import { lastTradeOf, priceGapOf, type GapPoint } from '../../src/domain/priceGap';

/** PNU 19자리 → 지번 글("540", "1014-3", "산12") */
export function jibunOfPnu(pnu: string | null | undefined): string | null {
  if (!pnu || !/^\d{19}$/.test(pnu)) return null;
  const san = pnu[10] === '2' ? '산' : '';
  const bon = Number(pnu.slice(11, 15));
  const bu = Number(pnu.slice(15, 19));
  return `${san}${bon}${bu ? `-${bu}` : ''}`;
}

/** 사실 묶음 → 마스터 요약 칸(값을 그대로 옮김) */
/** A03b F-5 관리비 요약 3칸(+ partial·stale이면 fee_status) — 사실 값을 그대로 옮김 */
/** DS5-4 C 카드 배지(사실 redev.self 읽기만) */
export function redevBadgeOf(f: ComplexFactsFile): Pick<MasterSummary, 'redev_badge'> {
  const v = f.facts.find((x) => x.id === 'redev.self')?.value as { kind?: unknown; stage?: unknown } | null | undefined;
  return v && typeof v.kind === 'string' ? { redev_badge: { kind: v.kind, stage: typeof v.stage === 'string' ? v.stage : null } } : {};
}

export function feeSummaryOf(f: ComplexFactsFile): Pick<MasterSummary, 'fee_per_m2' | 'fee_ltrf_rate' | 'fee_as_of' | 'fee_status'> {
  const pm = factOf(f, 'fee.per_m2');
  const rate = factOf(f, 'fee.ltrf.rate');
  const asOf = factOf(f, 'fee.as_of');
  const num = (x: typeof pm) => (x && x.status !== 'unknown' && typeof x.value === 'number' ? x.value : null);
  const st = pm?.status === 'partial' || pm?.status === 'stale' ? pm.status : asOf?.status === 'stale' ? 'stale' : null;
  return {
    fee_per_m2: num(pm),
    fee_ltrf_rate: num(rate),
    fee_as_of: asOf && typeof asOf.value === 'string' ? asOf.value : null,
    ...(st ? { fee_status: st } : {}),
  };
}

/** A03b K-4 공시가격 요약 2칸 — 사실 값 그대로(호 수가 가장 많은 평형대, 같으면 평형대 코드 순) */
export function pubPriceSummaryOf(f: ComplexFactsFile): Pick<MasterSummary, 'pubprice_year' | 'pubprice_median_main'> {
  const year = factOf(f, 'pub_price.year');
  const bands = f.facts.filter((x) => /^pub_price\.(?!year$)/.test(x.id) && typeof x.value === 'number' && x.status === 'ok');
  bands.sort((a, b) => (b.n ?? 0) - (a.n ?? 0) || (a.id < b.id ? -1 : 1));
  return {
    pubprice_year: year && typeof year.value === 'number' ? year.value : null,
    pubprice_median_main: (bands[0]?.value as number | undefined) ?? null,
  };
}

export function summaryOf(f: ComplexFactsFile): MasterSummary {
  const est: MasterSummary['est'] = {};
  for (const x of f.facts) {
    const m = /^price\.est\.([^.]+)\.p50$/.exec(x.id);
    if (!m) continue;
    const band = m[1]!;
    const range = factOf(f, `price.est.${band}.range80`)?.value as { low: number; high: number } | null | undefined;
    const grade = (factOf(f, `price.est.${band}.grade`)?.value as 'A' | 'B' | 'C' | null | undefined) ?? null;
    est[band] = { p50: (x.value as number | null) ?? null, low: range?.low ?? null, high: range?.high ?? null, grade };
  }
  // A04 D293 추정 범위가 없는 평형대만 36개월 매매 기록을 옮긴다(값 그대로)
  const trades36: Record<string, [string, number][]> = {};
  for (const x of f.facts) {
    const m = /^trade\.([^.]+)\.sales_36m$/.exec(x.id);
    if (!m || !Array.isArray(x.value) || !x.value.length) continue;
    const e = est[m[1]!];
    if (e && e.p50 !== null && e.low !== null && e.high !== null) continue;
    trades36[m[1]!] = x.value as unknown as [string, number][];
  }
  // DS5-1(D448) 최근 12개월 매매 요약(값 그대로 — 카드 첫 줄 가격·지도 핀)
  const tradeRecent: NonNullable<MasterSummary['trade_recent']> = {};
  for (const x of f.facts) {
    const m = /^trade\.([^.]+)\.recent\.1$/.exec(x.id);
    const t = x.value as { contract_date?: string; area_m2?: number; price_man?: number } | null;
    if (!m || !t?.contract_date || typeof t.price_man !== 'number') continue;
    const band = m[1]!;
    const n = factOf(f, `trade.${band}.count_12m`)?.value;
    const r = factOf(f, `trade.${band}.range_12m`)?.value as { low: number; high: number } | null | undefined;
    tradeRecent[band] = { d: t.contract_date, p: t.price_man, m2: t.area_m2 ?? 0, n: typeof n === 'number' ? n : 1, ...(r ? { lo: r.low, hi: r.high } : {}) };
  }
  // DS5-3 A(D486) 최근 1년 매매가 없을 때만 36개월 거래 점에서 가장 최근 매매(직거래 뺌)
  const tradeLast: NonNullable<MasterSummary['trade_last']> = {};
  const asOfYm = (f.data_as_of?.trades ?? '').slice(0, 7);
  if (!Object.keys(tradeRecent).length && /^\d{4}-\d{2}$/.test(asOfYm)) {
    for (const x of f.facts) {
      const m = /^trade\.([^.]+)\.points_36m$/.exec(x.id);
      if (!m || !Array.isArray(x.value)) continue;
      const t = lastTradeOf(x.value as unknown as GapPoint[], asOfYm);
      if (t) tradeLast[m[1]!] = t;
    }
  }
  const stName = factOf(f, 'transit.station.nearest')?.value as string | null | undefined;
  const stM = factOf(f, 'transit.station.dist_m')?.value as number | null | undefined;
  const school = factOf(f, 'edu.school.assigned')?.value as string | null | undefined;
  const schoolM = factOf(f, 'edu.school.dist_m')?.value as number | null | undefined;
  const coverage = factOf(f, 'gosi.coverage')?.value as 'in' | 'out' | null | undefined;
  const inside = f.facts.some((x) => /^gosi\.[^.]+\.stage$/.test(x.id) && x.id !== 'gosi.coverage');
  return {
    est: Object.keys(est).length ? est : null,
    ...(Object.keys(trades36).length ? { trades_36m: trades36 } : {}),
    ...(Object.keys(tradeRecent).length ? { trade_recent: tradeRecent } : {}),
    ...(Object.keys(tradeLast).length ? { trade_last: tradeLast } : {}),
    station: stName && typeof stM === 'number' ? { name: stName, dist_m: stM } : null,
    ...(factOf(f, 'transit.station.beyond_2km')?.value === true ? { station_beyond_2km: true as const } : {}),
    academy_r1km: (factOf(f, 'edu.academy.r1km')?.value as number | null | undefined) ?? null,
    school: school ? { name: school, dist_m: schoolM ?? null } : null,
    redevelopment: inside ? 'notice' : coverage === 'in' ? 'none' : coverage === 'out' ? 'out' : null,
    ...redevBadgeOf(f),
    regulation_ids: f.facts.filter((x) => x.id.startsWith('reg.') && x.value === true).map((x) => x.id.slice(4)),
    pub_price: f.facts.some((x) => x.id.startsWith('pub_price.') && x.value !== null),
    ...feeSummaryOf(f),
    ...pubPriceSummaryOf(f),
  };
}

/** 마스터 한 줄을 만들 재료(기존 파일에서 단지마다 모은 값) */
export interface MasterSeed {
  cx_id: string;
  type: 'apt' | 'officetel';
  name: string;
  aliases: string[];
  bjd_code: string;
  dong_name: string;
  pnu: string | null;
  pnus: string[];
  kapt_code: string | null;
  apt_seqs: string[];
  area_source: 'parcel' | 'building' | null;
}

const uniqSorted = (xs: readonly string[]) => [...new Set(xs)].sort();

export function masterRowOf(seed: MasterSeed, facts: ComplexFactsFile, ov: MergedOverride | undefined): MasterRow {
  const pnu = ov?.pnu ?? seed.pnu;
  const pnus = uniqSorted([...(pnu ? [pnu] : []), ...seed.pnus]);
  const center = factOf(facts, 'complex.center')?.value as { lat: number; lng: number; basis: 'map_origin' | 'gis_center' } | null | undefined;
  const num = (id: string) => (factOf(facts, id)?.value as number | null | undefined) ?? null;
  const areas = factOf(facts, 'complex.area_types_m2')?.value as number[] | null | undefined;
  return {
    cx_id: seed.cx_id,
    url_id: toUrlId(seed.cx_id)!,
    type: seed.type,
    name: seed.name,
    aliases: uniqSorted([...seed.aliases, ...(ov?.aliases ?? [])].filter((a) => a !== seed.name)),
    bjd_code: seed.bjd_code,
    dong_name: seed.dong_name,
    jibun: jibunOfPnu(pnu),
    pnu_list: pnus,
    kapt_code: seed.kapt_code ?? ov?.kapt_code ?? null,
    households: num('complex.households'),
    approved_ym: (factOf(facts, 'complex.approved_ym')?.value as string | null | undefined) ?? null,
    approved_date: (factOf(facts, 'complex.approved_date')?.value as string | null | undefined) ?? null,
    approved_year: num('complex.approved_year'),
    dong_count: num('complex.dong_count'),
    parking: num('complex.parking'),
    center: center ? { lat: center.lat, lng: center.lng, source: center.basis } : null,
    area_types_m2: areas ?? null,
    trade_keys: { apt_seqs: uniqSorted(seed.apt_seqs), bjd_jibun: uniqSorted(pnus.map((p) => `${p.slice(0, 10)}:${jibunOfPnu(p)}`)) },
    area_source: seed.area_source,
    summary: withPriceGap(summaryOf(facts), seed, facts),
  };
}

/** DS5-3 A(D487) 36개월 안 매매가 하나도 없으면 까닭 칸(마스터 재료 = 단지 종류·이어진 단지 번호·준공 달) */
export function withPriceGap(s: MasterSummary, seed: Pick<MasterSeed, 'type' | 'cx_id' | 'apt_seqs'>, facts: ComplexFactsFile): MasterSummary {
  if (s.trade_recent || s.trade_last) return s;
  const asOfYm = (facts.data_as_of?.[seed.type === 'officetel' ? 'officetel_trades' : 'trades'] ?? facts.data_as_of?.trades ?? '').slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(asOfYm)) return s;
  const approvedYm = (factOf(facts, 'complex.approved_ym')?.value as string | null | undefined) ?? null;
  const directOnly = facts.facts.some((x) => /^trade\.[^.]+\.points_36m$/.test(x.id) && Array.isArray(x.value) && x.value.length > 0);
  return { ...s, price_gap: priceGapOf({ type: seed.type, cxId: seed.cx_id, approvedYm, aptSeqs: seed.apt_seqs, asOfYm, directOnly }) };
}

/**
 * B-4 id 안정성: 이전 빌드의 단지가 새 빌드에 없으면
 *   - 별칭(complex-id-aliases.json)에 새 id가 있으면 → 괜찮음(옛 id로 들어와도 찾아짐)
 *   - 그 단지의 실거래 키(aptSeq)나 대표 PNU가 다른 새 단지에 있으면 → id가 바뀐 것(실패)
 *   - 아니면 → 줄을 지우지 않고 retired: true로 남긴다
 */
export function applyIdStability(
  prev: ComplexMasterFile | null,
  next: MasterRow[],
  aliases: Readonly<Record<string, string>>,
): { rows: MasterRow[]; changed: string[]; retired: string[] } {
  if (!prev) return { rows: next, changed: [], retired: [] };
  const ids = new Set(next.map((r) => r.cx_id));
  const bySeq = new Map<string, string>();
  const byPnu = new Map<string, string>();
  for (const r of next) {
    for (const s of r.trade_keys.apt_seqs) bySeq.set(s, r.cx_id);
    if (r.pnu_list[0]) byPnu.set(`${r.type}:${r.pnu_list.join(',')}`, r.cx_id);
  }
  const changed: string[] = [];
  const retired: string[] = [];
  const rows = [...next];
  for (const p of prev.complexes) {
    if (ids.has(p.cx_id)) continue;
    if (aliases[p.cx_id] && ids.has(aliases[p.cx_id]!)) continue;
    const moved = p.trade_keys.apt_seqs.map((s) => bySeq.get(s)).find(Boolean) ?? byPnu.get(`${p.type}:${p.pnu_list.join(',')}`);
    if (moved) {
      changed.push(`${p.cx_id} → ${moved}(같은 단지의 id가 바뀌었어요 — complex-id-aliases.json에 적거나 매칭을 되돌려 주세요)`);
      continue;
    }
    retired.push(p.cx_id);
    rows.push({ ...p, retired: true });
  }
  return { rows, changed, retired };
}
