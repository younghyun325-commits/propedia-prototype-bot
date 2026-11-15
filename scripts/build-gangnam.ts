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
import { readPnuOverrides } from './build-pnu-overrides';
import { resolvePnuOverrides } from '../src/lib/pnuOverrides';
import {
  buildGangnam,
  INCLUDED_KAPT_TYPES,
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
import { GIS_BUILDING_SOURCE, PNU_CENTROIDS, type PnuCentroidsFile } from './build-coords';
import {
  OFFICIAL_LAYOUT_STATE,
  OFFICIAL_SUMMARY,
  type OfficialSummaryFile,
} from './fetch-official-prices';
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
  const centroidsFile = readJsonIfExists<PnuCentroidsFile>(PNU_CENTROIDS);
  if (!centroidsFile) {
    console.warn(`${relPath(PNU_CENTROIDS)}가 없어 좌표 없이 만듭니다(npm run build:coords)`);
  }
  const centroids = new Map((centroidsFile?.centroids ?? []).map((c) => [c.pnu, c]));
  // P14 A-3 사람이 정한 대표 PNU(data-src/complex-pnu-overrides.yaml, decision이 null이면 없음)
  const pnuOverride = new Map(
    resolvePnuOverrides(readPnuOverrides()).flatMap((r) => (r.pnu ? [[r.complex_id, r.pnu] as const] : [])),
  );
  const official = readJsonIfExists<OfficialSummaryFile>(OFFICIAL_SUMMARY);
  const officialState = readJsonIfExists<{ status: string; note: string }>(OFFICIAL_LAYOUT_STATE);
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
  const kaptOf = new Map(kapt.complexes.map((k) => [k.kapt_code, k]));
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
      coord: centroidsFile?.sources ?? [],
    },
    complexes: index.complexes.map((c) => {
      const k = c.kapt_code ? kaptOf.get(c.kapt_code) : undefined;
      const dong = bjdName.get(c.bjd_code) ?? k?.dong_name ?? '';
      const years = trades.records
        .filter((t) => t.complex_id === c.complex_id && t.build_year)
        .map((t) => t.build_year!);
      return {
        complex_id: c.complex_id,
        source: c.source,
        kapt_code: c.kapt_code,
        name: c.name,
        kapt_type: c.kapt_type,
        bjd_code: c.bjd_code,
        dong_name: dong,
        road_address: k?.road_address ?? '',
        jibun_address: k?.jibun_address ?? `서울특별시 강남구 ${dong} ${c.jibun ?? ''}`.trim(),
        pnu: pnuOverride.get(c.complex_id) ?? (k ? k.pnu : (c.pnus[0] ?? null)),
        households: k?.households ?? null,
        buildings: k?.buildings ?? null,
        top_floor: k?.top_floor ?? null,
        approved_on: k?.approved_on ?? null,
        match_methods:
          c.source === 'kapt'
            ? [...new Set(c.apt_seqs.map((s) => s.match_method as MatchMethod))]
            : [],
        apt_seqs: c.apt_seqs.map((s) => s.apt_seq),
        build_year: years.length ? Math.min(...years) : c.build_year,
        coord_pnus: c.coord_pnus,
      };
    }),
    centroids,
    coordMeta: centroidsFile
      ? {
          source: 'gis_building',
          title: GIS_BUILDING_SOURCE.title,
          url: GIS_BUILDING_SOURCE.url,
          base_date: centroidsFile.file.base_date,
          method: 'PNU별 건물 도형 면적 가중 중심점(여러 필지 단지는 필지 면적으로 다시 가중)',
        }
      : null,
    sales: trades.records.map((r) => ({ ...r, id: r.complex_id })),
    rents: rents.records.map((r) => ({ ...r, id: r.complex_id })),
    officetels: offiIndex.buildings,
    offiSales: offiT.records.map((r) => ({ ...r, id: r.building_id })),
    offiRents: offiR.records.map((r) => ({ ...r, id: r.building_id })),
    presale: presaleIndex.entries,
    presaleRows: presale.records.map((r) => ({ ...r, id: r.complex_id! })),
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
      complexes: (() => {
        const byType: Record<string, number> = {};
        for (const k of kapt.complexes)
          byType[k.kapt_type || '(빈 값)'] = (byType[k.kapt_type || '(빈 값)'] ?? 0) + 1;
        const inc: readonly string[] = INCLUDED_KAPT_TYPES;
        const bySource = { kapt: 0, rtms_only: 0 };
        for (const c of index.complexes) {
          if (c.source === 'rtms_only' || inc.includes(c.kapt_type ?? '')) bySource[c.source]++;
        }
        return {
          kapt_total: kapt.complexes.length,
          kapt_by_type: byType,
          included_kapt_types: [...INCLUDED_KAPT_TYPES],
          excluded: kapt.complexes
            .filter((k) => !inc.includes(k.kapt_type))
            .map((k) => ({ kapt_code: k.kapt_code, name: k.name, kapt_type: k.kapt_type })),
          apt_seq_total: index.stats.apt_seq_total,
          apt_seq_matched: index.stats.apt_seq_matched,
          published: bySource.kapt + bySource.rtms_only,
          published_by_source: bySource,
          trade_weighted_rate: index.stats.trade_weighted_rate,
          complex_rate: index.stats.complex_rate,
          kapt_rate: index.stats.kapt_rate,
          by_method: index.stats.by_method,
          baseline: {
            trade_weighted_rate: index.baseline.trade_weighted_rate,
            complex_rate: index.baseline.complex_rate,
            kapt_rate: index.baseline.kapt_rate,
            by_method: index.baseline.by_method,
          },
          newly_linked: index.newly_linked,
          unmatched_top: index.unmatched.slice(0, 10).map((u) => ({
            apt_seq: u.apt_seq,
            apt_name: u.names[0] ?? '',
            bjd_code: u.bjd_code,
            jibun: u.jibun,
            trade_count: u.trade_count,
            candidates: u.candidates,
          })),
        };
      })(),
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
            method: '공동주택가격 파일(data-src/manual/official-apt)',
            units: official.stats.units_total,
            complexes_with_price: official.stats.complexes_linked,
            note: `${official.base_year}.1.1 기준`,
          }
        : officialState?.status === 'layout_unconfirmed'
          ? {
              status: 'layout_unconfirmed',
              method: '공동주택가격 파일(data-src/manual/official-apt)',
              units: 0,
              complexes_with_price: 0,
              note: officialState.note,
            }
          : {
              status: 'not_collected',
              method: '결정 전',
              units: 0,
              complexes_with_price: 0,
              note: '공동주택가격 파일이 없음(npm run load:official)',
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
    `상식 범위 밖이라 뺀 거래 ${out.warnings.length}건, 좌표 ${out.stats.coords.complexes_ok}/${out.stats.coords.complexes_total}(단지)·${out.stats.coords.officetels_ok}/${out.stats.coords.officetels_total}(오피스텔), 의심 ${out.stats.coords.suspects.length}개`,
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
