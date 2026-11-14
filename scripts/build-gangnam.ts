/**
 * data-src/derived → public/data/gangnam/ 화면용 결과물
 *   npm run build:gangnam
 *
 * 결과: complexes.json, trades.json, rents.json, officetels.json, officetel-trades.json,
 *       officetel-rents.json, presale-trades.json, stats.json(/dev/complexes 확인 화면용)
 * zod 검증 + 상식 검사(scripts/gangnam/build.ts)가 실패하면 기존 파일을 바꾸지 않는다.
 * 각 파일 gzip 300KB 이하가 목표(넘으면 경고).
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  buildGangnam,
  monthsBack,
  RECENT_MONTHS,
  sanityCheck,
  zodErrors,
  type BuildOutput,
  type OutputKey,
} from './gangnam/build';
import {
  P,
  derivedFile,
  fileSizes,
  readBjdYaml,
  readJsonIfExists,
  relPath,
  writeJsonAtomic,
  type DerivedHeader,
} from './gangnam/common';
import type { ComplexesKaptFile } from './fetch-complexes';
import type { DerivedTradesFile, MonthStat } from './fetch-trades';
import type { ComplexIndexFile, OfficetelIndexFile, PresaleIndexFile } from './match-complexes';
import type { GeocodeResultFile } from './geocode-complexes';
import type { AptSale, OfficetelSale, PresaleTrade, Rent } from './gangnam/molit';
import type { MatchMethod } from '../src/data/gangnam';

export const PUBLIC_FILES: Record<OutputKey, string> = {
  complexes: path.join(P.public, 'complexes.json'),
  trades: path.join(P.public, 'trades.json'),
  rents: path.join(P.public, 'rents.json'),
  officetels: path.join(P.public, 'officetels.json'),
  officetelTrades: path.join(P.public, 'officetel-trades.json'),
  officetelRents: path.join(P.public, 'officetel-rents.json'),
  presale: path.join(P.public, 'presale-trades.json'),
  stats: path.join(P.public, 'stats.json'),
};
export const GZIP_TARGET = 300 * 1024;

type Matched<T, K extends string> = DerivedHeader & {
  period: { from: string; to: string };
  records: (T & Record<K, string | null>)[];
};

function need<T>(file: string): T {
  const v = readJsonIfExists<T>(file);
  if (!v)
    throw new Error(
      `${relPath(file)}가 없어요. 앞 단계(fetch:*, match:complexes)를 먼저 실행하세요`,
    );
  return v;
}

async function main() {
  const kapt = need<ComplexesKaptFile>(derivedFile('complexes-kapt.json'));
  const index = need<ComplexIndexFile>(derivedFile('complex-index.json'));
  const trades = need<Matched<AptSale, 'complex_id'>>(derivedFile('trades-matched.json'));
  const rents = need<Matched<Rent, 'complex_id'>>(derivedFile('rents-matched.json'));
  const offiIndex = need<OfficetelIndexFile>(derivedFile('officetel-index.json'));
  const offiT = need<Matched<OfficetelSale, 'building_id'>>(
    derivedFile('officetel-trades-matched.json'),
  );
  const offiR = need<Matched<Rent, 'building_id'>>(derivedFile('officetel-rents-matched.json'));
  const presaleIndex = need<PresaleIndexFile>(derivedFile('presale-index.json'));
  const presale = need<Matched<PresaleTrade, 'complex_id'> & { trade_kind_field?: boolean }>(
    derivedFile('presale-matched.json'),
  );
  const geo = readJsonIfExists<GeocodeResultFile>(derivedFile('geocode.json'));
  const official = readJsonIfExists<{ rows: { complex_id: string }[]; std_year: number }>(
    derivedFile('official-apt-summary.json'),
  );
  const officialUnits = readJsonIfExists<{ units: unknown[] }>(
    derivedFile('official-apt-prices-2026.json'),
  );
  // 월별 건수(원래 derived 파일의 months)
  const rawStats = (f: string) => readJsonIfExists<DerivedTradesFile<unknown>>(derivedFile(f));
  const monthStats: Record<string, MonthStat[]> = {};
  const cancelledTotal: Record<string, number> = {};
  for (const [k, f] of [
    ['apt-trade', 'trades.json'],
    ['apt-rent', 'rents.json'],
    ['offi-trade', 'officetel-trades.json'],
    ['offi-rent', 'officetel-rents.json'],
    ['presale', 'presale-trades.json'],
  ] as const) {
    const d = rawStats(f);
    monthStats[k] = d?.months ?? [];
    cancelledTotal[k] = d?.cancelled_excluded ?? 0;
  }

  const period36 = trades.period;
  const from12 = monthsBack(period36.to, RECENT_MONTHS);
  const cancelled12 = (k: string) =>
    (monthStats[k] ?? []).filter((m) => m.month >= from12).reduce((s, m) => s + m.cancelled, 0);
  const bjdName = new Map(readBjdYaml().map((b) => [b.code, b.name]));
  const idx = new Map(index.complexes.map((c) => [c.kapt_code, c]));
  const now = new Date().toISOString();

  const out: BuildOutput = buildGangnam({
    now,
    period36,
    sources: {
      kapt: kapt.sources,
      apt: trades.sources,
      aptRent: rents.sources,
      offi: offiT.sources,
      offiRent: offiR.sources,
      presale: presale.sources,
      geo: geo?.sources ?? [],
    },
    kapt: kapt.complexes.map((k) => {
      const c = idx.get(k.kapt_code);
      const seqs = c?.apt_seqs ?? [];
      const years = trades.records
        .filter((t) => t.complex_id === `kapt:${k.kapt_code}` && t.build_year)
        .map((t) => t.build_year!);
      return {
        ...k,
        match_methods: [...new Set(seqs.map((s) => s.match_method as MatchMethod))],
        apt_seqs: seqs.map((s) => s.apt_seq),
        build_year: years.length ? Math.min(...years) : null,
      };
    }),
    sales: trades.records.map((r) => ({ ...r, id: r.complex_id })),
    rents: rents.records.map((r) => ({ ...r, id: r.complex_id })),
    officetels: offiIndex.buildings,
    offiSales: offiT.records.map((r) => ({ ...r, id: r.building_id })),
    offiRents: offiR.records.map((r) => ({ ...r, id: r.building_id })),
    presale: presaleIndex.entries,
    presaleRows: presale.records.map((r) => ({ ...r, id: r.complex_id! })),
    geocode: geo?.results ?? [],
    bjdName,
    cancelled12: {
      apt: cancelled12('apt-trade'),
      offi: cancelled12('offi-trade'),
      presale: cancelled12('presale'),
    },
    statsExtra: {
      monthly: Object.fromEntries(
        Object.entries(monthStats).map(([k, ms]) => [
          k,
          ms.map((m) => ({ month: m.month, count: m.kept, cancelled: m.cancelled })),
        ]),
      ),
      complexes: {
        kapt_total: kapt.complexes.length,
        kapt_apartment: kapt.complexes.filter((k) => k.kapt_type === '아파트').length,
        apt_seq_total: index.stats.apt_seq_total,
        apt_seq_matched: index.stats.apt_seq_matched,
        published: kapt.complexes.filter((k) => k.kapt_type === '아파트').length,
        trade_weighted_rate: index.stats.trade_weighted_rate,
        complex_rate: index.stats.complex_rate,
        by_method: index.stats.by_method,
        unmatched_top: index.unmatched.slice(0, 10).map((u) => ({
          apt_seq: u.apt_seq,
          apt_name: u.names[0] ?? '',
          bjd_code: u.bjd_code,
          jibun: u.jibun,
          trade_count: u.trade_count,
          candidates: u.candidates,
        })),
      },
      officetels: { buildings: offiIndex.buildings.length },
      presale: {
        complexes: presaleIndex.entries.length,
        linked: presaleIndex.entries.filter((e) => e.linked).length,
        unlinked: presaleIndex.entries.filter((e) => !e.linked).length,
        trade_kind_field: presale.trade_kind_field !== false,
      },
      official_prices: official
        ? {
            status: 'collected',
            method: '공동주택가격 파일(data-src/manual)',
            units: officialUnits?.units.length ?? 0,
            complexes_with_price: new Set(official.rows.map((r) => r.complex_id)).size,
            note: `${official.std_year}년 기준`,
          }
        : {
            status: 'not_collected',
            method: '결정 전',
            units: 0,
            complexes_with_price: 0,
            note: '브이월드 공동주택가격속성조회가 키를 거절(INCORRECT_KEY). 파일 방식 결정 대기',
          },
    },
  });

  const errs = [...zodErrors(out), ...sanityCheck(out)];
  if (errs.length) {
    console.error(`검증 실패 ${errs.length}건. public/data/gangnam/을 바꾸지 않았어요`);
    for (const e of errs.slice(0, 30)) console.error(`  - ${e}`);
    process.exit(1);
  }
  writeJsonAtomic(
    (Object.keys(PUBLIC_FILES) as OutputKey[]).map((k) => ({
      file: PUBLIC_FILES[k],
      data: out[k],
    })),
    (parsed) =>
      zodErrors(
        Object.fromEntries(
          (Object.keys(PUBLIC_FILES) as OutputKey[]).map((k) => [k, parsed.get(PUBLIC_FILES[k])]),
        ) as Record<OutputKey, unknown>,
      ),
  );
  for (const k of Object.keys(PUBLIC_FILES) as OutputKey[]) {
    const s = fileSizes(PUBLIC_FILES[k]);
    const flag = s.gzip > GZIP_TARGET ? '  ← gzip 300KB 초과(단지별 파일로 나눌지 검토)' : '';
    console.log(
      `${relPath(PUBLIC_FILES[k])}: ${s.raw.toLocaleString()} bytes, gzip ${s.gzip.toLocaleString()}${flag}`,
    );
  }
  console.log(
    `아파트 단지 ${out.complexes.complexes.length}개, 매매 그룹 ${out.trades.groups.length}, 전월세 그룹 ${out.rents.groups.length}`,
  );
  console.log(
    `오피스텔 건물 ${out.officetels.buildings.length}개, 분양권 단지 ${out.presale.complexes.length}개`,
  );
  console.log(
    `상식 범위 밖이라 뺀 거래 ${out.warnings.length}건, 좌표 의심 ${out.stats.geocode.suspects.length}개`,
  );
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
