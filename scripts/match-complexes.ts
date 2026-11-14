/**
 * 실거래 ↔ K-apt 단지 묶기(+ 오피스텔 건물 id, 분양권 단지 연결)
 *   npm run match:complexes
 *   npm run match:complexes -- --reset-goldset   (골드셋을 새로 뽑는다. 사람이 검수한 값이 지워진다)
 *
 * 입력: data-src/derived/complexes-kapt.json, trades.json, rents.json,
 *       officetel-trades.json, officetel-rents.json, presale-trades.json, data-src/name-aliases.yaml
 * 결과: data-src/derived/complex-index.json, trades-matched.json, rents-matched.json,
 *       officetel-index.json, officetel-trades-matched.json, officetel-rents-matched.json,
 *       presale-index.json, presale-matched.json,
 *       data-src/review/complex-unmatched.csv, presale-unlinked.csv, evals/goldset/complexes.yaml
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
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
};

export interface IndexedComplex {
  complex_id: string;
  kapt_code: string;
  name: string;
  kapt_type: string;
  bjd_code: string;
  pnus: string[];
  apt_seqs: {
    apt_seq: string;
    names: string[];
    match_method: string;
    trade_count: number;
    rent_count: number;
  }[];
}

export interface ComplexIndexFile extends DerivedHeader {
  stats: MatchStats & { kapt_total: number; kapt_with_trades: number };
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
  ) => {
    const e = m.get(seq) ?? { names: [], rows: [], t: 0, r: 0 };
    e.names.push(name);
    e.rows.push({ bjd, jibun, pnu });
    if (isTrade) e.t++;
    else e.r++;
    m.set(seq, e);
  };
  for (const t of trades) add(t.apt_seq, t.apt_name, t.bjd_code, t.jibun, t.pnu, true);
  for (const r of rents) if (r.apt_seq) add(r.apt_seq, r.name, r.bjd_code, r.jibun, r.pnu, false);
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
        trade_count: e.t,
        rent_count: e.r,
      };
    })
    .sort((a, b) => (a.apt_seq < b.apt_seq ? -1 : 1));
}

export function goldsetYaml(
  picked: {
    apt_seq: string;
    trade_name: string;
    kapt_name: string;
    kapt_code: string;
    pnu: string | null;
    match_method: string;
    trade_count: number;
  }[],
): string {
  const head = [
    '# 단지 매칭 골드셋(검수용). match:complexes가 처음 한 번 만든다(시드 20261114, 거래 수 상위 20개 포함).',
    '# 사람이 실거래 이름과 K-apt 이름이 같은 단지인지 확인해 human_checked를 바꾼다:',
    '#   true  = 맞게 묶임, false = 틀림(이 경우 note에 이유). 확인 전 항목은 정확도 계산에서 뺀다.',
    '# 확인한 값은 다시 실행해도 지워지지 않는다(--reset-goldset을 주면 새로 뽑는다).',
    '',
  ].join('\n');
  return (
    head + YAML.stringify({ items: picked.map((p) => ({ ...p, human_checked: false, note: '' })) })
  );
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
  const aliases = readAliases();
  const now = new Date().toISOString();
  const kapts: KaptComplex[] = kaptFile.complexes;
  const lite: KaptLite[] = kapts.map((k) => ({
    kapt_code: k.kapt_code,
    name: k.name,
    bjd_code: k.bjd_code,
    pnu: k.pnu,
    pnu_alt: k.pnu_alt,
  }));
  const sourcesOf = (...fs_: (DerivedHeader | null)[]) =>
    fs_.filter((x): x is DerivedHeader => x !== null).flatMap((x) => x.sources);

  // ── 아파트 ──
  const seqs = seqInfos(tradesFile.records, rentsFile?.records ?? []);
  const results: SeqMatch[] = seqs.map((s) => matchAptSeq(s, lite, aliases));
  const bySeq = new Map(results.map((r) => [r.apt_seq, r]));
  const stats = matchStats(seqs, results);
  const complexes: IndexedComplex[] = kapts.map((k) => {
    const mine = seqs.filter((s) => bySeq.get(s.apt_seq)?.kapt_code === k.kapt_code);
    return {
      complex_id: `kapt:${k.kapt_code}`,
      kapt_code: k.kapt_code,
      name: k.name,
      kapt_type: k.kapt_type,
      bjd_code: k.bjd_code,
      pnus: [
        ...new Set(
          [k.pnu, ...k.pnu_alt, ...mine.map((s) => s.pnu)].filter((x): x is string => !!x),
        ),
      ],
      apt_seqs: mine.map((s) => ({
        apt_seq: s.apt_seq,
        names: s.names,
        match_method: bySeq.get(s.apt_seq)!.match_method!,
        trade_count: s.trade_count,
        rent_count: s.rent_count,
      })),
    };
  });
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
      kapt_with_trades: complexes.filter((c) => c.apt_seqs.length > 0).length,
    },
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

  // 골드셋: 사람이 검수한 값을 지우지 않도록 처음 한 번만 만든다
  const reset = process.argv.includes('--reset-goldset');
  if (!fs.existsSync(P.goldset) || reset) {
    const matchedSeqs = seqs.filter((s) => bySeq.get(s.apt_seq)?.kapt_code);
    const picked = pickGoldset(matchedSeqs).map((s) => {
      const r = bySeq.get(s.apt_seq)!;
      const k = kaptName.get(r.kapt_code!)!;
      return {
        apt_seq: s.apt_seq,
        trade_name: s.names[0]!,
        kapt_name: k.name,
        kapt_code: k.kapt_code,
        pnu: s.pnu,
        match_method: r.match_method!,
        trade_count: s.trade_count,
      };
    });
    writeTextAtomic(P.goldset, goldsetYaml(picked));
    console.log(`골드셋 ${picked.length}개 → ${relPath(P.goldset)} (검수 전)`);
  } else {
    const gs = YAML.parse(fs.readFileSync(P.goldset, 'utf8')) as {
      items?: { human_checked: boolean | null }[];
    };
    const items = gs.items ?? [];
    const checked = items.filter((i) => i.human_checked === true || i.human_checked === false);
    console.log(
      `골드셋 유지: ${items.length}개 중 확인 ${checked.length}개 (${relPath(P.goldset)})`,
    );
  }

  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  console.log(
    `K-apt 단지 ${kapts.length}개, 실거래 aptSeq ${stats.apt_seq_total}개, 매칭 ${stats.apt_seq_matched}개`,
  );
  console.log(
    `매칭률: 거래 가중 ${pct(stats.trade_weighted_rate)} (${stats.trades_matched}/${stats.trades_total}건), 단지(aptSeq) 기준 ${pct(stats.complex_rate)}`,
  );
  console.log(
    `방법별: ${Object.entries(stats.by_method)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ')}`,
  );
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
