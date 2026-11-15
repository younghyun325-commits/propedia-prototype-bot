/**
 * P10 B-1 오피스텔 단지 정리
 *   npm run build:officetels
 *
 * 입력: data-src/derived/officetel-trades.json·officetel-rents.json(실거래 36개월), data-src/brand-map.yaml·name-aliases.yaml
 * 결과: public/data/gangnam/officetels-complexes.json
 * 묶기는 scripts/officetel/group.ts(순수 함수). 평형대 구간(O1~O4) 분포를 출력하고,
 * 한 구간에 70%를 넘게 몰리면 나누는 안을 출력만 한다(구간은 바꾸지 않는다).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { OfficetelComplexesFileSchema, type OfficetelComplexesFile } from '../src/data/officetel';
import type { GangnamSource } from '../src/data/gangnam';
import { OFFICETEL_BAND_LABEL } from '../src/engine/areaBand';
import { scanDescriptionFields } from '../src/lib/wording';
import { readNameRules } from './gangnam/common';
import { commitOutputs } from './lib/atomic';
import {
  BAND_CONCENTRATION_LIMIT,
  bandDistribution,
  groupOfficetels,
  type OfficetelOverride,
  type OffiRentRecord,
  type OffiTradeRecord,
} from './officetel/group';
import { readOfficetelOverrides } from './officetel/overrides';
import type { NameAlias } from './gangnam/names';

const ROOT = process.cwd();
const DERIVED = path.join(ROOT, 'data-src', 'derived');
export const OFFICETEL_COMPLEXES_PATH = path.join(
  ROOT,
  'public',
  'data',
  'gangnam',
  'officetels-complexes.json',
);

export interface OffiDerived<T> {
  generated_at: string;
  sources: GangnamSource[];
  period: { from: string; to: string };
  cancelled_excluded?: number;
  records: T[];
}

export function readOfficetelInputs(): {
  trades: OffiDerived<OffiTradeRecord>;
  rents: OffiDerived<OffiRentRecord>;
  rules: NameAlias[];
  overrides: OfficetelOverride[];
} {
  const read = <T>(f: string) =>
    JSON.parse(fs.readFileSync(path.join(DERIVED, f), 'utf8')) as OffiDerived<T>;
  return {
    trades: read<OffiTradeRecord>('officetel-trades.json'),
    rents: read<OffiRentRecord>('officetel-rents.json'),
    rules: readNameRules(),
    overrides: readOfficetelOverrides(),
  };
}

export function toOfficetelComplexesFile(
  inp: ReturnType<typeof readOfficetelInputs>,
  now: string,
): OfficetelComplexesFile {
  const g = groupOfficetels(inp.trades.records, inp.rents.records, inp.rules, inp.overrides);
  return {
    generated_at: now,
    sources: [
      ...new Map([...inp.trades.sources, ...inp.rents.sources].map((s) => [s.url, s])).values(),
    ],
    basis: 'exclusive_area',
    period: inp.trades.period,
    counts: {
      complexes: g.complexes.length,
      trades: g.complexes.reduce((a, c) => a + c.trade_count_36m, 0),
      rents: g.complexes.reduce((a, c) => a + c.rent_count_36m, 0),
      direct_deal_excluded: g.directDeals,
      cancelled_excluded: inp.trades.cancelled_excluded ?? 0,
      merged_groups: g.merges.length,
    },
    merges: g.merges,
    splits: g.splits,
    band_distribution: bandDistribution(inp.trades.records),
    complexes: g.complexes,
  };
}

function main() {
  const inp = readOfficetelInputs();
  const file = toOfficetelComplexesFile(inp, new Date().toISOString());
  const content = JSON.stringify(file) + '\n';
  commitOutputs([{ file: OFFICETEL_COMPLEXES_PATH, content }], () => {
    const p = OfficetelComplexesFileSchema.safeParse(file);
    const errs = p.success
      ? []
      : p.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`);
    errs.push(...scanDescriptionFields(file).map((h) => `쓰면 안 되는 말 ${h}`));
    return errs;
  });
  const c = file.counts;
  console.log(
    `오피스텔 단지 ${c.complexes}개(매매 ${c.trades}건·전월세 ${c.rents}건, 직거래 ${c.direct_deal_excluded}건·해제 ${c.cancelled_excluded}건은 건수만), 합친 묶음 ${c.merged_groups}개`,
  );
  for (const m of file.merges) {
    console.log(
      `  합침(${m.decided_by ?? 'auto'}) ${m.bjd_code}: ${m.names.join(' + ')} → ${m.into}`,
    );
    for (const e of m.evidence ?? [])
      console.log(
        `    ${e.name}: 건축연도 최빈값 ${e.build_year_mode ?? '—'} · 거래 ${e.records}건 · 전용 ${e.area_m2 ? `${e.area_m2.min}~${e.area_m2.max}㎡` : '—'} · 지번 ${e.jibun_mode ?? '—'}`,
      );
  }
  for (const s of file.splits ?? [])
    console.log(`  나눔(override) ${s.bjd_code}: ${s.names.join(' / ')}`);
  const withPnu = file.complexes.filter((c) => c.pnu).length;
  console.log(`대표 PNU(실거래 최빈값) 있는 단지 ${withPnu}/${file.complexes.length}`);
  console.log('평형대(전용면적) 매매 분포:');
  for (const b of file.band_distribution)
    console.log(
      `  ${b.band} ${OFFICETEL_BAND_LABEL[b.band]}: ${b.n}건 (${(b.share * 100).toFixed(1)}%)`,
    );
  const top = [...file.band_distribution].sort((a, b) => b.share - a.share)[0];
  if (top && top.share > BAND_CONCENTRATION_LIMIT)
    console.log(
      `  ※ ${top.band}에 ${(top.share * 100).toFixed(1)}%가 몰렸어요(70% 초과). 구간을 나누는 안은 보고만 하고 바꾸지 않았어요.`,
    );
  else console.log('  한 구간에 70% 넘게 몰린 구간은 없어요.');
  const gz = gzipSync(Buffer.from(content), { level: 9 }).length;
  console.log(
    `→ ${path.relative(ROOT, OFFICETEL_COMPLEXES_PATH)}: ${(content.length / 1024).toFixed(1)}KB, gzip ${(gz / 1024).toFixed(1)}KB`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
