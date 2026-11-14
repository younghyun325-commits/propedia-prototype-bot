/**
 * 실거래 aptSeq ↔ K-apt 단지 ↔ PNU 묶기, 오피스텔 건물 id, 분양권 단지 연결. 순수 함수.
 *
 * aptSeq 규칙(순서대로, 처음 맞는 것 채택):
 *   1 pnu_name       같은 PNU(K-apt 대표 또는 pnu_alt) + 이름 정규화가 같거나 한쪽이 다른 쪽을 포함
 *                    (P5.3: 짧은 쪽 3글자 이상, 나머지에 숫자·차·단지·로마자 차수가 없을 때만. names.ts)
 *   2 pnu_only       같은 PNU에 K-apt 단지가 하나뿐
 *   2b pnu_buildyear 1·2에서 같은 PNU 후보가 둘 이상이라 막힌 경우에만: 실거래 건축연도와 K-apt 사용승인
 *                    연도 차이가 1년 이내인 후보가 정확히 하나면 연결. 차수(“11차”)가 다르면 후보에서 뺀다.
 *   3 bjd_name       같은 법정동에서 이름 정규화 결과가 같음
 *   4 미매칭          (리뷰 목록으로. 이름 유사도로 억지로 붙이지 않는다)
 * 어느 단계에서든 후보가 둘 이상이면(재건축 등) 둘 다 후보로 남기고 미매칭으로 보낸다.
 */
import type { MatchMethod } from '../../src/data/gangnam';
import {
  namesCompatible,
  namesLooselyRelated,
  normalizeName,
  phaseOf,
  type NameAlias,
} from './names';

export interface SeqInfo {
  apt_seq: string;
  /** 실거래에 나온 이름들(많이 나온 순) */
  names: string[];
  bjd_code: string;
  jibun: string;
  pnu: string | null;
  /** 실거래 건축연도(가장 많이 나온 값). 없으면 null */
  build_year: number | null;
  trade_count: number;
  rent_count: number;
}

export interface KaptLite {
  kapt_code: string;
  name: string;
  bjd_code: string;
  pnu: string | null;
  pnu_alt: string[];
  /** 사용승인일의 연도. 없으면 null */
  approved_year: number | null;
}

/** 건축연도 차이 허용 폭(년) */
export const BUILD_YEAR_TOLERANCE = 1;

/** 같은 PNU 후보 여럿 → 건축연도·차수로 하나만 남는지 본다(pnu_buildyear) */
export function pickByBuildYear(
  seqBuildYear: number | null,
  seqNorms: readonly string[],
  cands: readonly KaptLite[],
  aliases: readonly NameAlias[] = [],
): { hit: KaptLite | null; hits: KaptLite[] } {
  if (seqBuildYear === null) return { hit: null, hits: [] };
  const seqPhase = seqNorms.map(phaseOf).find((x) => x !== null) ?? null;
  const hits = cands.filter(
    (k) =>
      k.approved_year !== null &&
      Math.abs(k.approved_year - seqBuildYear) <= BUILD_YEAR_TOLERANCE &&
      phaseOf(normalizeName(k.name, aliases)) === seqPhase,
  );
  return { hit: hits.length === 1 ? hits[0]! : null, hits };
}

export interface SeqMatch {
  apt_seq: string;
  complex_id: string;
  kapt_code: string | null;
  match_method: MatchMethod | null;
  /** 미매칭일 때 검토할 K-apt 후보(코드) */
  candidates: string[];
  reason: string;
}

export function kaptComplexId(code: string): string {
  return `kapt:${code}`;
}

export function matchAptSeq(
  seq: SeqInfo,
  kapts: readonly KaptLite[],
  aliases: readonly NameAlias[] = [],
  /** buildYear: false면 P5.1 규칙(2b 없음). 전후 비교용 */
  opts: { buildYear?: boolean } = {},
): SeqMatch {
  const useBuildYear = opts.buildYear !== false;
  const norms = [...new Set(seq.names.map((n) => normalizeName(n, aliases)).filter(Boolean))];
  const kNorm = (k: KaptLite) => normalizeName(k.name, aliases);
  const unmatched = (reason: string, cands: readonly KaptLite[]): SeqMatch => ({
    apt_seq: seq.apt_seq,
    complex_id: `aptseq:${seq.apt_seq}`,
    kapt_code: null,
    match_method: null,
    candidates: cands.map((k) => k.kapt_code),
    reason,
  });
  const matched = (k: KaptLite, method: MatchMethod): SeqMatch => ({
    apt_seq: seq.apt_seq,
    complex_id: kaptComplexId(k.kapt_code),
    kapt_code: k.kapt_code,
    match_method: method,
    candidates: [],
    reason: method,
  });

  const pnuCands = seq.pnu
    ? kapts.filter((k) => k.pnu === seq.pnu || k.pnu_alt.includes(seq.pnu!))
    : [];
  // 1) 같은 PNU + 이름
  const nameHits = pnuCands.filter((k) => norms.some((n) => namesCompatible(n, kNorm(k))));
  // 2b) 같은 PNU 후보가 여럿일 때만 건축연도로 한 번 더
  const byYear = (cands: readonly KaptLite[], reason: string): SeqMatch => {
    if (!useBuildYear) return unmatched(reason, cands);
    const { hit, hits } = pickByBuildYear(seq.build_year, norms, cands, aliases);
    if (hit) return matched(hit, 'pnu_buildyear');
    const why =
      seq.build_year === null
        ? '실거래 건축연도 없음'
        : hits.length > 1
          ? `건축연도 ${BUILD_YEAR_TOLERANCE}년 이내 단지도 ${hits.length}개`
          : `건축연도 ${BUILD_YEAR_TOLERANCE}년 이내·같은 차수 단지 없음`;
    return unmatched(`${reason}; ${why}`, cands);
  };
  if (nameHits.length === 1) return matched(nameHits[0]!, 'pnu_name');
  if (nameHits.length > 1) return byYear(nameHits, '같은 PNU·이름에 K-apt 단지가 둘 이상');
  // 2) 같은 PNU에 단지가 하나뿐
  if (pnuCands.length === 1) return matched(pnuCands[0]!, 'pnu_only');
  if (pnuCands.length > 1) return byYear(pnuCands, '같은 PNU에 K-apt 단지가 둘 이상(이름 불일치)');
  // 3) 같은 법정동 + 이름 정규화 같음
  const bjdHits = kapts.filter((k) => k.bjd_code === seq.bjd_code && norms.includes(kNorm(k)));
  if (bjdHits.length === 1) return matched(bjdHits[0]!, 'bjd_name');
  if (bjdHits.length > 1) return unmatched('같은 법정동·같은 이름의 K-apt 단지가 둘 이상', bjdHits);
  // 4) 미매칭. 검토용 후보: 같은 법정동에서 이름이 포함 관계인 단지
  const loose = kapts.filter(
    (k) => k.bjd_code === seq.bjd_code && norms.some((n) => namesLooselyRelated(n, kNorm(k))),
  );
  return unmatched(seq.pnu ? '규칙에 맞는 K-apt 단지 없음' : '지번을 읽지 못함(PNU 없음)', loose);
}

export interface MatchStats {
  apt_seq_total: number;
  apt_seq_matched: number;
  trades_total: number;
  trades_matched: number;
  trade_weighted_rate: number;
  complex_rate: number;
  by_method: Record<string, number>;
}

export function matchStats(seqs: readonly SeqInfo[], results: readonly SeqMatch[]): MatchStats {
  const bySeq = new Map(results.map((r) => [r.apt_seq, r]));
  let matched = 0;
  let tradesTotal = 0;
  let tradesMatched = 0;
  const byMethod: Record<string, number> = {
    pnu_name: 0,
    pnu_only: 0,
    pnu_buildyear: 0,
    bjd_name: 0,
    unmatched: 0,
  };
  for (const s of seqs) {
    const r = bySeq.get(s.apt_seq);
    tradesTotal += s.trade_count;
    if (r?.kapt_code) {
      matched++;
      tradesMatched += s.trade_count;
      byMethod[r.match_method!] = (byMethod[r.match_method!] ?? 0) + 1;
    } else byMethod.unmatched = (byMethod.unmatched ?? 0) + 1;
  }
  return {
    apt_seq_total: seqs.length,
    apt_seq_matched: matched,
    trades_total: tradesTotal,
    trades_matched: tradesMatched,
    trade_weighted_rate: tradesTotal ? tradesMatched / tradesTotal : 0,
    complex_rate: seqs.length ? matched / seqs.length : 0,
    by_method: byMethod,
  };
}

// ── 골드셋 표본(시드 고정) ────────────────────────────────────

/** mulberry32: 시드가 같으면 같은 순서 */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 거래 수 상위 topN은 반드시 넣고, 나머지는 시드 고정 무작위로 채워 total개 */
export function pickGoldset<T extends { apt_seq: string; trade_count: number }>(
  matched: readonly T[],
  total = 50,
  topN = 20,
  seed = 20261114,
): T[] {
  const byTrades = [...matched].sort(
    (a, b) => b.trade_count - a.trade_count || (a.apt_seq < b.apt_seq ? -1 : 1),
  );
  const top = byTrades.slice(0, topN);
  const rest = byTrades.slice(topN).sort((a, b) => (a.apt_seq < b.apt_seq ? -1 : 1));
  const rnd = seededRandom(seed);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [rest[i], rest[j]] = [rest[j]!, rest[i]!];
  }
  return [...top, ...rest.slice(0, Math.max(0, total - top.length))];
}

// ── 오피스텔 건물 id ─────────────────────────────────────────

export interface OfficetelRef {
  building_name: string;
  bjd_code: string;
  jibun: string;
  pnu: string | null;
  build_year: number | null;
}

export interface OfficetelBuilding {
  building_id: string;
  name: string;
  name_variants: string[];
  pnu: string;
  bjd_code: string;
  jibun: string;
  build_year: number | null;
}

/**
 * 같은 PNU의 정규화 이름이 하나면 offi:{PNU}, 둘 이상이면 offi:{PNU}:{정규화 이름}으로 나눈다.
 * PNU를 못 만든 거래(지번 없음)는 묶지 않는다(buildingIdOf가 null).
 */
export function indexOfficetels(
  refs: readonly OfficetelRef[],
  aliases: readonly NameAlias[] = [],
): { buildings: OfficetelBuilding[]; buildingIdOf: (r: OfficetelRef) => string | null } {
  const byPnu = new Map<string, Map<string, OfficetelRef[]>>();
  for (const r of refs) {
    if (!r.pnu) continue;
    const n = normalizeName(r.building_name, aliases) || '_';
    const m = byPnu.get(r.pnu) ?? new Map<string, OfficetelRef[]>();
    m.set(n, [...(m.get(n) ?? []), r]);
    byPnu.set(r.pnu, m);
  }
  const idMap = new Map<string, string>();
  const buildings: OfficetelBuilding[] = [];
  for (const [pnu, names] of [...byPnu].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const split = names.size > 1;
    for (const [norm, rows] of [...names].sort(([a], [b]) => (a < b ? -1 : 1))) {
      const id = split ? `offi:${pnu}:${norm}` : `offi:${pnu}`;
      idMap.set(`${pnu}|${norm}`, id);
      const variants = mostFrequent(rows.map((r) => r.building_name));
      buildings.push({
        building_id: id,
        name: variants[0]!,
        name_variants: variants,
        pnu,
        bjd_code: rows[0]!.bjd_code,
        jibun: rows[0]!.jibun,
        build_year:
          mostFrequent(rows.map((r) => r.build_year).filter((y): y is number => y !== null))[0] ??
          null,
      });
    }
  }
  return {
    buildings,
    buildingIdOf: (r) =>
      r.pnu
        ? (idMap.get(`${r.pnu}|${normalizeName(r.building_name, aliases) || '_'}`) ?? null)
        : null,
  };
}

/** 많이 나온 순으로 중복 없는 목록 */
export function mostFrequent<T>(xs: readonly T[]): T[] {
  const c = new Map<T, number>();
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c]
    .sort((a, b) => b[1] - a[1] || (String(a[0]) < String(b[0]) ? -1 : 1))
    .map(([x]) => x);
}

// ── 분양권 단지 연결 ─────────────────────────────────────────

export interface PresaleRef {
  apt_name: string;
  bjd_code: string;
}

export interface PresaleLink {
  id: string;
  linked: boolean;
  kapt_code: string | null;
  match_method: 'bjd_name' | null;
}

/**
 * 같은 법정동에서 K-apt 단지와 이름 정규화가 같으면 그 complex_id(bjd_name).
 * 아니면 신축 예정 단지 presale:{bjd_code}:{정규화 이름}. 재건축 전후로 이름이 달라도 억지로 붙이지 않는다.
 */
export function linkPresale(
  ref: PresaleRef,
  kapts: readonly KaptLite[],
  aliases: readonly NameAlias[] = [],
): PresaleLink {
  const n = normalizeName(ref.apt_name, aliases);
  const hits = kapts.filter(
    (k) => k.bjd_code === ref.bjd_code && normalizeName(k.name, aliases) === n,
  );
  if (hits.length === 1) {
    return {
      id: kaptComplexId(hits[0]!.kapt_code),
      linked: true,
      kapt_code: hits[0]!.kapt_code,
      match_method: 'bjd_name',
    };
  }
  return {
    id: `presale:${ref.bjd_code}:${n || '_'}`,
    linked: false,
    kapt_code: null,
    match_method: null,
  };
}
