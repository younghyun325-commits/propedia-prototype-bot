/**
 * 실거래 ↔ K-apt 단지 묶기(+ 오피스텔 건물 id, 분양권 단지 연결)
 *   npm run match:complexes
 *   npm run match:complexes -- --reset-goldset   (골드셋을 새로 뽑는다. 사람이 검수한 값이 지워진다)
 *
 * 입력: data-src/derived/complexes-kapt.json, trades.json, rents.json,
 *       officetel-trades.json, officetel-rents.json, presale-trades.json,
 *       data-src/brand-map.yaml(브랜드 표기), data-src/name-aliases.yaml(단지 별칭)
 *
 * 단지 범위(P5.2):
 *   - K-apt 단지는 source 'kapt'. K-apt와 묶이지 않은 실거래 aptSeq는 단지 aptseq:{aptSeq}(source 'rtms_only')로
 *     만든다(K-apt는 의무관리 대상 위주라 소규모 단지가 빠진다). 이름은 실거래에서 가장 많이 쓰인 표기.
 *   - 매칭률은 전후 비교를 위해 P5.1 규칙(브랜드 표기 없음, pnu_buildyear 없음)으로도 한 번 더 계산한다.
 * 결과: data-src/derived/complex-index.json, trades-matched.json, rents-matched.json,
 *       officetel-index.json, officetel-trades-matched.json, officetel-rents-matched.json,
 *       presale-index.json, presale-matched.json,
 *       data-src/review/complex-unmatched.csv, presale-unlinked.csv, evals/goldset/complexes.yaml
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  goldsetAccuracy,
  goldsetToYaml,
  type GoldsetContext,
  type GoldsetItem,
} from '../src/data/goldset';
import { markUnlinked, updateGoldset, type GoldsetPick } from './gangnam/goldset';
import type { AptSale, OfficetelSale, PresaleTrade, Rent } from './gangnam/molit';
import type { KaptComplex } from './gangnam/kapt';
import {
  indexOfficetels,
  linkPresale,
  matchAptSeq,
  matchStats,
  mostFrequent,
  pickGoldset,
  type KaptLite,
  type MatchStats,
  type OfficetelBuilding,
  type SeqInfo,
  type SeqMatch,
} from './gangnam/match';
import {
  P,
  derivedFile,
  readAliases,
  readBjdYaml,
  readNameRules,
  readJsonIfExists,
  relPath,
  writeJsonAtomic,
  writeTextAtomic,
  type DerivedHeader,
} from './gangnam/common';
import type { ComplexesKaptFile } from './fetch-complexes';
import type { DerivedTradesFile } from './fetch-trades';

export const F = {
  kapt: derivedFile('complexes-kapt.json'),
  trades: derivedFile('trades.json'),
  rents: derivedFile('rents.json'),
  offiTrades: derivedFile('officetel-trades.json'),
  offiRents: derivedFile('officetel-rents.json'),
  presale: derivedFile('presale-trades.json'),
  index: derivedFile('complex-index.json'),
  tradesMatched: derivedFile('trades-matched.json'),
  rentsMatched: derivedFile('rents-matched.json'),
  offiIndex: derivedFile('officetel-index.json'),
  offiTradesMatched: derivedFile('officetel-trades-matched.json'),
  offiRentsMatched: derivedFile('officetel-rents-matched.json'),
  presaleIndex: derivedFile('presale-index.json'),
  presaleMatched: derivedFile('presale-matched.json'),
  unmatchedCsv: path.join(P.review, 'complex-unmatched.csv'),
  presaleCsv: path.join(P.review, 'presale-unlinked.csv'),
  goldsetContext: derivedFile('goldset-context.json'),
};

export type ComplexSource = 'kapt' | 'rtms_only';

export interface IndexedComplex {
  complex_id: string;
  source: ComplexSource;
  kapt_code: string | null;
  name: string;
  /** K-apt 분류 원문. rtms_only는 null */
  kapt_type: string | null;
  bjd_code: string;
  /** 지번(rtms_only만. K-apt는 주소에서) */
  jibun: string | null;
  build_year: number | null;
  /** 좌표에 쓰는 PNU: K-apt는 pnu + pnu_alt, rtms_only는 실거래 PNU */
  coord_pnus: string[];
  pnus: string[];
  apt_seqs: {
    apt_seq: string;
    names: string[];
    match_method: string;
    trade_count: number;
    rent_count: number;
  }[];
}

export interface NewlyLinked {
  apt_seq: string;
  trade_name: string;
  kapt_code: string;
  kapt_name: string;
  match_method: string;
  trade_count: number;
}

export interface ComplexIndexFile extends DerivedHeader {
  stats: MatchStats & {
    kapt_total: number;
    kapt_with_trades: number;
    /** K-apt 단지 중 실거래와 연결된 비율 */
    kapt_rate: number;
    rtms_only: number;
  };
  /** P5.1 규칙(브랜드 표기·pnu_buildyear 없음)으로 계산한 값 */
  baseline: MatchStats & { kapt_rate: number };
  newly_linked: NewlyLinked[];
  complexes: IndexedComplex[];
  unmatched: (SeqInfo & { complex_id: string; candidates: string[]; reason: string })[];
}

export interface OfficetelIndexFile extends DerivedHeader {
  buildings: OfficetelBuilding[];
  no_pnu_trades: number;
}

export interface PresaleIndexEntry {
  id: string;
  linked: boolean;
  kapt_code: string | null;
  match_method: string | null;
  name: string;
  name_variants: string[];
  bjd_code: string;
  dong_name: string;
  first_month: string;
  last_month: string;
  trade_count: number;
  kinds: Record<string, number>;
}

export interface PresaleIndexFile extends DerivedHeader {
  entries: PresaleIndexEntry[];
}

const csvCell = (v: unknown) => {
  const t = String(v ?? '');
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
export const toCsv = (rows: unknown[][]) =>
  '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

/** aptSeq별 요약(매매 + 전월세) */
export function seqInfos(trades: readonly AptSale[], rents: readonly Rent[]): SeqInfo[] {
  const m = new Map<
    string,
    {
      names: string[];
      rows: { bjd: string; jibun: string; pnu: string | null }[];
      years: number[];
      t: number;
      r: number;
    }
  >();
  const add = (
    seq: string,
    name: string,
    bjd: string,
    jibun: string,
    pnu: string | null,
    isTrade: boolean,
    buildYear: number | null,
  ) => {
    const e = m.get(seq) ?? { names: [], rows: [], years: [], t: 0, r: 0 };
    e.names.push(name);
    if (buildYear) e.years.push(buildYear);
    e.rows.push({ bjd, jibun, pnu });
    if (isTrade) e.t++;
    else e.r++;
    m.set(seq, e);
  };
  for (const t of trades)
    add(t.apt_seq, t.apt_name, t.bjd_code, t.jibun, t.pnu, true, t.build_year);
  for (const r of rents)
    if (r.apt_seq) add(r.apt_seq, r.name, r.bjd_code, r.jibun, r.pnu, false, r.build_year);
  return [...m]
    .map(([apt_seq, e]) => {
      const loc = mostFrequent(e.rows.map((x) => JSON.stringify(x)))[0]!;
      const { bjd, jibun, pnu } = JSON.parse(loc) as {
        bjd: string;
        jibun: string;
        pnu: string | null;
      };
      return {
        apt_seq,
        names: mostFrequent(e.names),
        bjd_code: bjd,
        jibun,
        pnu,
        build_year: mostFrequent(e.years)[0] ?? null,
        trade_count: e.t,
        rent_count: e.r,
      };
    })
    .sort((a, b) => (a.apt_seq < b.apt_seq ? -1 : 1));
}

/** K-apt와 묶이지 않은 aptSeq 하나 → 단지(source 'rtms_only'). 세대수·사용승인일은 없다 */
export function rtmsOnlyComplex(s: SeqInfo): IndexedComplex {
  return {
    complex_id: `aptseq:${s.apt_seq}`,
    source: 'rtms_only',
    kapt_code: null,
    name: s.names[0]!,
    kapt_type: null,
    bjd_code: s.bjd_code,
    jibun: s.jibun,
    build_year: s.build_year,
    coord_pnus: s.pnu ? [s.pnu] : [],
    pnus: s.pnu ? [s.pnu] : [],
    apt_seqs: [
      {
        apt_seq: s.apt_seq,
        names: s.names,
        match_method: 'rtms_only',
        trade_count: s.trade_count,
        rent_count: s.rent_count,
      },
    ],
  };
}

async function main() {
  const kaptFile = readJsonIfExists<ComplexesKaptFile>(F.kapt);
  const tradesFile = readJsonIfExists<DerivedTradesFile<AptSale>>(F.trades);
  if (!kaptFile || !tradesFile) {
    console.error(
      'complexes-kapt.json·trades.json이 없어요. fetch:complexes, fetch:trades를 먼저 실행하세요',
    );
    process.exit(1);
  }
  const rentsFile = readJsonIfExists<DerivedTradesFile<Rent>>(F.rents);
  const offiT = readJsonIfExists<DerivedTradesFile<OfficetelSale>>(F.offiTrades);
  const offiR = readJsonIfExists<DerivedTradesFile<Rent>>(F.offiRents);
  const presaleFile = readJsonIfExists<DerivedTradesFile<PresaleTrade>>(F.presale);
  const aliases = readNameRules();
  const baselineAliases = readAliases();
  const now = new Date().toISOString();
  const kapts: KaptComplex[] = kaptFile.complexes;
  const lite: KaptLite[] = kapts.map((k) => ({
    kapt_code: k.kapt_code,
    name: k.name,
    bjd_code: k.bjd_code,
    pnu: k.pnu,
    pnu_alt: k.pnu_alt,
    approved_year: k.approved_on ? Number(k.approved_on.slice(0, 4)) : null,
  }));
  const sourcesOf = (...fs_: (DerivedHeader | null)[]) =>
    fs_.filter((x): x is DerivedHeader => x !== null).flatMap((x) => x.sources);

  // ── 아파트 ──
  const seqs = seqInfos(tradesFile.records, rentsFile?.records ?? []);
  const results: SeqMatch[] = seqs.map((s) => matchAptSeq(s, lite, aliases));
  const bySeq = new Map(results.map((r) => [r.apt_seq, r]));
  const stats = matchStats(seqs, results);
  // 전후 비교: P5.1 규칙(브랜드 표기 없음, pnu_buildyear 없음)
  const baseResults = seqs.map((s) => matchAptSeq(s, lite, baselineAliases, { buildYear: false }));
  const baseBySeq = new Map(baseResults.map((r) => [r.apt_seq, r]));
  const baseStats = matchStats(seqs, baseResults);
  const kaptRate = (m: ReadonlyMap<string, SeqMatch>) => {
    const linked = new Set([...m.values()].map((r) => r.kapt_code).filter(Boolean));
    return kapts.length ? linked.size / kapts.length : 0;
  };
  const kaptOf = new Map(kapts.map((k) => [k.kapt_code, k]));
  const newlyLinked: NewlyLinked[] = seqs
    .filter((s) => bySeq.get(s.apt_seq)?.kapt_code && !baseBySeq.get(s.apt_seq)?.kapt_code)
    .map((s) => {
      const r = bySeq.get(s.apt_seq)!;
      return {
        apt_seq: s.apt_seq,
        trade_name: s.names[0]!,
        kapt_code: r.kapt_code!,
        kapt_name: kaptOf.get(r.kapt_code!)?.name ?? '',
        match_method: r.match_method!,
        trade_count: s.trade_count,
      };
    })
    .sort((a, b) => b.trade_count - a.trade_count || (a.apt_seq < b.apt_seq ? -1 : 1));

  const kaptComplexes: IndexedComplex[] = kapts.map((k) => {
    const mine = seqs.filter((s) => bySeq.get(s.apt_seq)?.kapt_code === k.kapt_code);
    const coordPnus = [...new Set([k.pnu, ...k.pnu_alt].filter((x): x is string => !!x))];
    return {
      complex_id: `kapt:${k.kapt_code}`,
      source: 'kapt',
      kapt_code: k.kapt_code,
      name: k.name,
      kapt_type: k.kapt_type,
      bjd_code: k.bjd_code,
      jibun: null,
      build_year:
        mostFrequent(mine.map((s) => s.build_year).filter((y): y is number => y !== null))[0] ??
        null,
      coord_pnus: coordPnus,
      pnus: [...new Set([...coordPnus, ...mine.map((s) => s.pnu)].filter((x): x is string => !!x))],
      apt_seqs: mine.map((s) => ({
        apt_seq: s.apt_seq,
        names: s.names,
        match_method: bySeq.get(s.apt_seq)!.match_method!,
        trade_count: s.trade_count,
        rent_count: s.rent_count,
      })),
    };
  });
  // K-apt와 묶이지 않은 실거래 aptSeq → rtms_only 단지
  const rtmsOnly = seqs.filter((s) => !bySeq.get(s.apt_seq)?.kapt_code).map(rtmsOnlyComplex);
  const complexes = [...kaptComplexes, ...rtmsOnly];
  const unmatched = seqs
    .filter((s) => !bySeq.get(s.apt_seq)?.kapt_code)
    .map((s) => {
      const r = bySeq.get(s.apt_seq)!;
      return { ...s, complex_id: r.complex_id, candidates: r.candidates, reason: r.reason };
    })
    .sort((a, b) => b.trade_count - a.trade_count || b.rent_count - a.rent_count);
  const index: ComplexIndexFile = {
    generated_at: now,
    sources: sourcesOf(kaptFile, tradesFile, rentsFile),
    stats: {
      ...stats,
      kapt_total: kapts.length,
      kapt_with_trades: kaptComplexes.filter((c) => c.apt_seqs.length > 0).length,
      kapt_rate: kaptRate(bySeq),
      rtms_only: rtmsOnly.length,
    },
    baseline: { ...baseStats, kapt_rate: kaptRate(baseBySeq) },
    newly_linked: newlyLinked,
    complexes,
    unmatched,
  };
  const withId = <T extends { apt_seq: string | null }>(rows: readonly T[]) =>
    rows.map((r) => ({
      ...r,
      complex_id: r.apt_seq ? (bySeq.get(r.apt_seq)?.complex_id ?? `aptseq:${r.apt_seq}`) : null,
    }));

  const kaptName = new Map(kapts.map((k) => [k.kapt_code, k]));
  const csvRows: unknown[][] = [
    [
      'aptSeq',
      'apt_name',
      'bjd_code',
      'jibun',
      'trade_count',
      'rent_count',
      'reason',
      'candidates',
    ],
  ];
  for (const u of unmatched) {
    csvRows.push([
      u.apt_seq,
      u.names.join(' / '),
      u.bjd_code,
      u.jibun,
      u.trade_count,
      u.rent_count,
      u.reason,
      u.candidates.map((c) => `${c} ${kaptName.get(c)?.name ?? ''}`).join(' | '),
    ]);
  }

  // ── 오피스텔 ──
  const offiRefs = [
    ...(offiT?.records ?? []),
    ...(offiR?.records ?? []).map((r) => ({ ...r, building_name: r.name })),
  ];
  const offi = indexOfficetels(offiRefs, aliases);
  const offiIndex: OfficetelIndexFile = {
    generated_at: now,
    sources: sourcesOf(offiT, offiR),
    buildings: offi.buildings,
    no_pnu_trades: offiRefs.filter((r) => !r.pnu).length,
  };

  // ── 분양권 ──
  const presaleRows = presaleFile?.records ?? [];
  const presaleGroups = new Map<
    string,
    { link: ReturnType<typeof linkPresale>; rows: PresaleTrade[] }
  >();
  for (const r of presaleRows) {
    const link = linkPresale(r, lite, aliases);
    const g = presaleGroups.get(link.id) ?? { link, rows: [] };
    g.rows.push(r);
    presaleGroups.set(link.id, g);
  }
  const presaleEntries: PresaleIndexEntry[] = [...presaleGroups.values()]
    .map(({ link, rows }) => {
      const months = rows.map((r) => r.contract_date.slice(0, 7)).sort();
      const kinds: Record<string, number> = {};
      for (const r of rows) kinds[r.trade_kind] = (kinds[r.trade_kind] ?? 0) + 1;
      const variants = mostFrequent(rows.map((r) => r.apt_name));
      return {
        id: link.id,
        linked: link.linked,
        kapt_code: link.kapt_code,
        match_method: link.match_method,
        name: link.kapt_code ? (kaptName.get(link.kapt_code)?.name ?? variants[0]!) : variants[0]!,
        name_variants: variants,
        bjd_code: rows[0]!.bjd_code,
        dong_name: rows[0]!.dong_name,
        first_month: months[0]!,
        last_month: months[months.length - 1]!,
        trade_count: rows.length,
        kinds,
      };
    })
    .sort((a, b) => b.trade_count - a.trade_count);
  const presaleIdOf = new Map<string, string>();
  for (const [id, g] of presaleGroups) for (const r of g.rows) presaleIdOf.set(r.trade_id, id);
  const presaleCsv: unknown[][] = [
    [
      'id',
      'name_variants',
      'bjd_code',
      'dong_name',
      'trade_count',
      'first_month',
      'last_month',
      'kinds',
    ],
  ];
  for (const e of presaleEntries.filter((x) => !x.linked)) {
    presaleCsv.push([
      e.id,
      e.name_variants.join(' / '),
      e.bjd_code,
      e.dong_name,
      e.trade_count,
      e.first_month,
      e.last_month,
      Object.entries(e.kinds)
        .map(([k, n]) => `${k} ${n}`)
        .join(', '),
    ]);
  }

  // ── 쓰기 ──
  const header = (src: DerivedHeader[]) => ({
    generated_at: now,
    sources: src.flatMap((x) => x.sources),
  });
  const files: { file: string; data: unknown; pretty?: boolean }[] = [
    { file: F.index, data: index, pretty: true },
    {
      file: F.tradesMatched,
      data: {
        ...header([tradesFile]),
        period: tradesFile.period,
        records: withId(tradesFile.records),
      },
    },
    { file: F.offiIndex, data: offiIndex, pretty: true },
    {
      file: F.presaleIndex,
      data: {
        generated_at: now,
        sources: sourcesOf(presaleFile, kaptFile),
        entries: presaleEntries,
      } satisfies PresaleIndexFile,
      pretty: true,
    },
  ];
  if (rentsFile) {
    files.push({
      file: F.rentsMatched,
      data: {
        ...header([rentsFile]),
        period: rentsFile.period,
        records: withId(rentsFile.records),
      },
    });
  }
  if (offiT) {
    files.push({
      file: F.offiTradesMatched,
      data: {
        ...header([offiT]),
        period: offiT.period,
        records: offiT.records.map((r) => ({ ...r, building_id: offi.buildingIdOf(r) })),
      },
    });
  }
  if (offiR) {
    files.push({
      file: F.offiRentsMatched,
      data: {
        ...header([offiR]),
        period: offiR.period,
        records: offiR.records.map((r) => ({
          ...r,
          building_id: offi.buildingIdOf({ ...r, building_name: r.name }),
        })),
      },
    });
  }
  if (presaleFile) {
    files.push({
      file: F.presaleMatched,
      data: {
        ...header([presaleFile]),
        period: presaleFile.period,
        trade_kind_field: presaleFile.trade_kind_field,
        records: presaleRows.map((r) => ({ ...r, complex_id: presaleIdOf.get(r.trade_id)! })),
      },
    });
  }
  writeJsonAtomic(files, (parsed) => {
    const errs: string[] = [];
    const tm = parsed.get(F.tradesMatched) as {
      records: { trade_kind: string; property_type: string }[];
    };
    if (tm.records.some((r) => r.trade_kind !== 'sale' || r.property_type !== 'apt')) {
      errs.push('trades-matched.json에 아파트 매매가 아닌 레코드가 있어요');
    }
    return errs;
  });
  writeTextAtomic(F.unmatchedCsv, toCsv(csvRows));
  writeTextAtomic(F.presaleCsv, toCsv(presaleCsv));

  // 골드셋: 사람이 검수한 값을 지우지 않는다. 처음 한 번 50개, P5.2에서 새로 연결된 단지 10개 추가
  const reset = process.argv.includes('--reset-goldset');
  const pick = (seq: SeqInfo): GoldsetPick => {
    const r = bySeq.get(seq.apt_seq)!;
    const k = kaptName.get(r.kapt_code!)!;
    return {
      apt_seq: seq.apt_seq,
      trade_name: seq.names[0]!,
      kapt_name: k.name,
      kapt_code: k.kapt_code,
      pnu: seq.pnu,
      match_method: r.match_method!,
      trade_count: seq.trade_count,
    };
  };
  const newlySeqs = newlyLinked.map((n) => seqs.find((s) => s.apt_seq === n.apt_seq)!);
  const additions = pickGoldset(newlySeqs, 10, 5).map(pick);
  let goldItems: GoldsetItem[];
  if (!fs.existsSync(P.goldset) || reset) {
    const matchedSeqs = seqs.filter((s) => baseBySeq.get(s.apt_seq)?.kapt_code);
    goldItems = [...pickGoldset(matchedSeqs).map(pick), ...additions].map((p) => ({
      ...p,
      human_checked: null,
      note: '',
    }));
    writeTextAtomic(P.goldset, goldsetToYaml(goldItems));
    console.log(`골드셋 ${goldItems.length}개 → ${relPath(P.goldset)} (검수 전)`);
  } else {
    const text = fs.readFileSync(P.goldset, 'utf8');
    const up = updateGoldset(text, additions);
    const un = markUnlinked(up.items, (seq) => bySeq.get(seq)?.kapt_code ?? null);
    goldItems = un.items;
    if (un.changed.length)
      console.log(`골드셋 연결 해제 표시 ${un.changed.length}개: ${un.changed.join(', ')}`);
    const nextText = goldsetToYaml(goldItems);
    if (nextText !== text) writeTextAtomic(P.goldset, nextText);
    const acc = goldsetAccuracy(goldItems);
    console.log(
      `골드셋 ${goldItems.length}개(추가 ${up.added}, 확인 전 표기 false→null ${up.migrated}) 중 확인 ${acc.checked}개 (${relPath(P.goldset)})`,
    );
  }
  // /dev/goldset 화면용 맥락(최근 거래 3건 등)
  const bjdName = new Map(readBjdYaml().map((b) => [b.code, b.name]));
  const seqOf = new Map(seqs.map((x) => [x.apt_seq, x]));
  const recentBySeq = new Map<string, AptSale[]>();
  for (const t of tradesFile.records) {
    const arr = recentBySeq.get(t.apt_seq) ?? [];
    arr.push(t);
    recentBySeq.set(t.apt_seq, arr);
  }
  const context: GoldsetContext[] = goldItems.map((it) => {
    const sq = seqOf.get(it.apt_seq);
    const k = kaptName.get(it.kapt_code);
    const recent = [...(recentBySeq.get(it.apt_seq) ?? [])]
      .sort((a, b) => (a.contract_date < b.contract_date ? 1 : -1))
      .slice(0, 3);
    return {
      apt_seq: it.apt_seq,
      bjd_code: sq?.bjd_code ?? '',
      dong_name: bjdName.get(sq?.bjd_code ?? '') ?? '',
      jibun: sq?.jibun ?? '',
      trade_build_year: sq?.build_year ?? null,
      kapt_approved_on: k?.approved_on ?? null,
      kapt_households: k?.households ?? null,
      recent_trades: recent.map((t) => ({
        contract_date: t.contract_date,
        area_m2: t.area_m2,
        floor: t.floor,
        price_man: t.price_man,
      })),
    };
  });
  writeJsonAtomic([
    {
      file: F.goldsetContext,
      data: { generated_at: now, sources: tradesFile.sources, context },
      pretty: true,
    },
  ]);

  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  console.log(
    `K-apt 단지 ${kapts.length}개, 실거래 aptSeq ${stats.apt_seq_total}개, 매칭 ${stats.apt_seq_matched}개, rtms_only 단지 ${rtmsOnly.length}개`,
  );
  console.log(
    `P5.1 규칙 기준: 거래 가중 ${pct(baseStats.trade_weighted_rate)}, 실거래 단지 기준 ${pct(baseStats.complex_rate)}, K-apt 기준 ${pct(index.baseline.kapt_rate)}`,
  );
  console.log(
    `매칭률: 거래 가중 ${pct(stats.trade_weighted_rate)} (${stats.trades_matched}/${stats.trades_total}건), 실거래 단지(aptSeq) 기준 ${pct(stats.complex_rate)}, K-apt 기준 ${pct(index.stats.kapt_rate)}`,
  );
  console.log(
    `방법별: ${Object.entries(stats.by_method)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ')}`,
  );
  console.log(`새로 연결된 aptSeq ${newlyLinked.length}개:`);
  for (const n of newlyLinked) {
    console.log(
      `  ${n.apt_seq} ${n.trade_name} → ${n.kapt_code} ${n.kapt_name} (${n.match_method}, 매매 ${n.trade_count})`,
    );
  }
  console.log(`미매칭 상위 10개(거래 수 순):`);
  for (const u of unmatched.slice(0, 10)) {
    console.log(
      `  ${u.apt_seq} ${u.names[0]} (${u.bjd_code} ${u.jibun}) 매매 ${u.trade_count}·전월세 ${u.rent_count} — ${u.reason}${u.candidates.length ? ` 후보 ${u.candidates.join(',')}` : ''}`,
    );
  }
  console.log(
    `오피스텔 건물 ${offi.buildings.length}개 (PNU 없는 거래 ${offiIndex.no_pnu_trades}건)`,
  );
  const linked = presaleEntries.filter((e) => e.linked).length;
  console.log(
    `분양권 단지 ${presaleEntries.length}개: K-apt 연결 ${linked}, 신축 예정 ${presaleEntries.length - linked}`,
  );
  for (const e of presaleEntries.filter((x) => !x.linked).slice(0, 10)) {
    console.log(
      `  ${e.id} ${e.name_variants.join('/')} ${e.trade_count}건 (${e.first_month}~${e.last_month})`,
    );
  }
  console.log(`리뷰 목록: ${relPath(F.unmatchedCsv)}, ${relPath(F.presaleCsv)}`);
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
