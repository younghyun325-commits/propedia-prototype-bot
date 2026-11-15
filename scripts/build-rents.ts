/**
 * P7 B-4 전월세 비교 데이터
 *   npm run build:rents   (build:estimates·build:officetels·build:officetel-estimates 뒤)
 *
 * 입력: data-src/derived/rents-matched.json(아파트 전월세 실거래, 단지 매칭 결과), public/data/gangnam/complexes.json
 * 결과: public/data/gangnam/rent-compare.json(단지 × 평형대, 최근 12개월, gzip 60KB 이하)
 * P9: data-src/derived/trades-matched.json(아파트 매매)에서 같은 키 매매 전용면적 중앙값만 쓴다.
 * P10 A-2: public/data/gangnam/index.json의 전세 지수(jeonse)로 전세 보증금을 시점 보정해 ㎡당 분위를 낸다.
 *     area_mismatch는 estimates.json 추정 대상 면적과 비교해 면적 보정 뒤에도 10㎡ 넘게 다른 행에만 붙인다.
 *     gzip이 60KB를 넘으면 wolse_recent를 3건으로 줄여 다시 만든다.
 * P10 B-5: 오피스텔 전월세 → officetel-rent-compare.json(officetel_id × O1~O4, 전세 시점 보정 없음, gzip 40KB 이하).
 * 계산은 scripts/rents/compare.ts(순수 함수). 검증(zod·크기)이 실패하면 기존 파일을 바꾸지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import {
  OfficetelRentFileSchema,
  RentCompareFileSchema,
  type OfficetelRentFile,
  type RentAdjust,
  type RentCompareFile,
} from '../src/data/rentCompare';
import type { Complex, GangnamSource } from '../src/data/gangnam';
import type { IndexFile } from '../src/data/estimates';
import type { OfficetelComplexesFile, OfficetelEstimatesFile } from '../src/data/officetel';
import { officetelBand } from '../src/engine/areaBand';
import { scanDescriptionFields } from '../src/lib/wording';
import { commitOutputs } from './lib/atomic';
import {
  RENT_PARAMS,
  buildRentRows,
  type RentBuildOptions,
  type RentRecord,
  type SaleAreaRecord,
} from './rents/compare';
import { makeTau } from './estimate/index';
import { readNameRules } from './gangnam/common';
import { groupOfficetels, type OffiRentRecord, type OffiTradeRecord } from './officetel/group';
import { readOfficetelOverrides } from './officetel/overrides';
import type { z } from 'zod';

const ROOT = process.cwd();
const PUB = path.join(ROOT, 'public', 'data', 'gangnam');
export const RENT_COMPARE_PATH = path.join(PUB, 'rent-compare.json');
export const OFFICETEL_RENT_PATH = path.join(PUB, 'officetel-rent-compare.json');
/** P10 A-7 크기 목표는 gzip 기준 */
export const RENT_GZIP_MAX = 60 * 1024;
export const OFFICETEL_RENT_GZIP_MAX = 40 * 1024;
export const WOLSE_RECENT_FALLBACK = 3;

/** 전세 지수(index.json jeonse) → τ(계약월). 없으면 null(시점 보정 안 함) */
export function jeonseTauFrom(index: Pick<IndexFile, 'jeonse'> | null) {
  const j = index?.jeonse;
  return j ? { tau: makeTau(j), base_month: j.base_month } : null;
}

export function adjustBlock(
  tau: { base_month: string } | null,
  noIndex: number,
  officetel = false,
): RentAdjust {
  return {
    jeonse_per_m2: tau ? 'time_adjusted' : 'not_time_adjusted',
    jeonse_index_base_month: tau?.base_month ?? null,
    jeonse_no_index: noIndex,
    wolse_deposit_per_m2: 'not_time_adjusted',
    notes: [
      'jeonse_median_man·jeonse_p25_man·jeonse_p75_man은 시점·면적 보정 전 값',
      tau
        ? `jeonse_per_m2_*는 보증금 × 전세 지수 τ(계약월, 기준월 ${tau.base_month}) ÷ 전용면적. 화면은 이 값에 추정 대상 면적을 곱한다`
        : officetel
          ? 'jeonse_per_m2_*는 시점 보정 없이 보증금 ÷ 전용면적(오피스텔 전세 지수는 만들지 않음)'
          : 'jeonse_per_m2_*는 전세 지수가 없어 시점 보정 없이 보증금 ÷ 전용면적',
      'wolse_deposit_per_m2_median은 시점 보정 없음(월세 보증금에는 전세 지수를 쓰지 않음)',
    ],
  };
}

export function toRentFile(
  records: readonly RentRecord[],
  complexes: readonly Pick<Complex, 'complex_id' | 'bjd_code'>[],
  sources: GangnamSource[],
  now: string,
  sales: readonly SaleAreaRecord[] = [],
  wolseRecentMax: number = RENT_PARAMS.wolse_recent_max,
  opts: RentBuildOptions & { tauBase?: string | null } = {},
): RentCompareFile {
  const b = buildRentRows(
    records,
    new Map(complexes.map((c) => [c.complex_id, c])),
    sales,
    wolseRecentMax,
    opts,
  );
  return {
    generated_at: now,
    sources,
    basis: 'exclusive_area',
    period: b.period,
    renewal_split: b.renewal_split,
    params: { ...RENT_PARAMS, wolse_recent_max: wolseRecentMax },
    counts: {
      rows: b.rows.length,
      conv_complex: b.rows.filter((r) => r.conv_scope === 'complex').length,
      conv_dong: b.rows.filter((r) => r.conv_scope === 'dong').length,
      conv_null: b.rows.filter((r) => r.conv_scope === null).length,
      ...b.counts,
    },
    adjust: adjustBlock(
      opts.jeonseTau && opts.tauBase ? { base_month: opts.tauBase } : null,
      b.jeonse_no_index,
      false,
    ),
    rows: b.rows,
  };
}

function checkWith(schema: z.ZodType, max: number, f: unknown, content: string): string[] {
  const p = schema.safeParse(f);
  const errs = p.success
    ? []
    : p.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`);
  const gz = gzipSync(Buffer.from(content), { level: 9 }).length;
  if (gz > max) errs.push(`gzip ${(gz / 1024).toFixed(1)}KB > ${max / 1024}KB`);
  errs.push(...scanDescriptionFields(f).map((h) => `쓰면 안 되는 말 ${h}`));
  return errs;
}

export function checkRentFile(f: unknown, content: string): string[] {
  return checkWith(RentCompareFileSchema, RENT_GZIP_MAX, f, content);
}

export function checkOfficetelRentFile(f: unknown, content: string): string[] {
  return checkWith(OfficetelRentFileSchema, OFFICETEL_RENT_GZIP_MAX, f, content);
}

const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;
const readIf = <T>(f: string): T | null => (fs.existsSync(f) ? readJson<T>(f) : null);
const gzKb = (c: string) => (gzipSync(Buffer.from(c), { level: 9 }).length / 1024).toFixed(1);

/** 오피스텔 전월세 비교(B-5): 전세 3건 미만이면 전세 값 null + thin_data, 시점 보정 없음 */
export function toOfficetelRentFile(args: {
  rents: readonly OffiRentRecord[];
  trades: readonly OffiTradeRecord[];
  complexes: OfficetelComplexesFile;
  estimates: OfficetelEstimatesFile | null;
  sources: GangnamSource[];
  now: string;
  wolseRecentMax?: number;
}): OfficetelRentFile {
  const g = groupOfficetels(args.trades, args.rents, readNameRules(), readOfficetelOverrides());
  const recs: RentRecord[] = args.rents.map((r) => ({
    complex_id: g.idOf(r.bjd_code, r.name),
    bjd_code: r.bjd_code,
    area_m2: r.area_m2,
    floor: r.floor,
    deposit_man: r.deposit_man,
    monthly_man: r.monthly_man,
    contract_date: r.contract_date,
    contract_kind: r.contract_kind ?? null,
  }));
  const sales: SaleAreaRecord[] = args.trades.map((t) => ({
    complex_id: g.idOf(t.bjd_code, t.building_name),
    area_m2: t.area_m2,
    cancelled: t.cancelled,
  }));
  const target = new Map(
    (args.estimates?.rows ?? []).map((r) => [`${r.complex_id}|${r.area_band}`, r.target_area_m2]),
  );
  const mids = new Map(
    (args.estimates?.rows ?? []).map((r) => [`${r.complex_id}|${r.area_band}`, r.mid_man]),
  );
  const max = args.wolseRecentMax ?? RENT_PARAMS.wolse_recent_max;
  const b = buildRentRows(
    recs,
    new Map(args.complexes.complexes.map((c) => [c.officetel_id, { bjd_code: c.bjd_code }])),
    sales,
    max,
    {
      bandOf: officetelBand,
      jeonseTau: null,
      minJeonseForValues: RENT_PARAMS.min_jeonse,
      targetArea: (k) => target.get(k) ?? null,
      estimateMid: (k) => mids.get(k) ?? null,
    },
  );
  return {
    generated_at: args.now,
    sources: args.sources,
    basis: 'exclusive_area',
    property_type: 'officetel',
    period: b.period,
    renewal_split: b.renewal_split,
    params: { ...RENT_PARAMS, wolse_recent_max: max },
    counts: {
      rows: b.rows.length,
      conv_complex: b.rows.filter((r) => r.conv_scope === 'complex').length,
      conv_dong: b.rows.filter((r) => r.conv_scope === 'dong').length,
      conv_null: b.rows.filter((r) => r.conv_scope === null).length,
      ...b.counts,
    },
    adjust: adjustBlock(null, 0, true),
    rows: b.rows as unknown as OfficetelRentFile['rows'],
  };
}

function main() {
  const rents = readJson<{ sources: GangnamSource[]; records: RentRecord[] }>(
    path.join(ROOT, 'data-src', 'derived', 'rents-matched.json'),
  );
  const cx = readJson<{ complexes: Complex[] }>(path.join(PUB, 'complexes.json'));
  const sales = readJson<{ records: SaleAreaRecord[] }>(
    path.join(ROOT, 'data-src', 'derived', 'trades-matched.json'),
  );
  const index = readIf<IndexFile>(path.join(PUB, 'index.json'));
  const est = readIf<{
    rows: {
      complex_id: string;
      area_band: string;
      target_area_m2: number;
      mid_man: number | null;
    }[];
  }>(path.join(PUB, 'estimates.json'));
  const tau = jeonseTauFrom(index);
  if (!tau)
    console.warn(
      'index.json에 전세 지수가 없어 전세 ㎡당을 시점 보정 없이 만들어요(build:estimates 먼저)',
    );
  const target = new Map(
    (est?.rows ?? []).map((r) => [`${r.complex_id}|${r.area_band}`, r.target_area_m2]),
  );
  const mids = new Map((est?.rows ?? []).map((r) => [`${r.complex_id}|${r.area_band}`, r.mid_man]));
  const opts = {
    jeonseTau: tau?.tau ?? null,
    tauBase: tau?.base_month ?? null,
    targetArea: (k: string) => target.get(k) ?? null,
    estimateMid: (k: string) => mids.get(k) ?? null,
  };
  const now = new Date().toISOString();
  const mk = (max: number) =>
    toRentFile(rents.records, cx.complexes, rents.sources, now, sales.records, max, opts);
  let file = mk(RENT_PARAMS.wolse_recent_max);
  let content = JSON.stringify(file) + '\n';
  if (gzipSync(Buffer.from(content), { level: 9 }).length > RENT_GZIP_MAX) {
    file = mk(WOLSE_RECENT_FALLBACK);
    content = JSON.stringify(file) + '\n';
    console.log(`gzip 60KB를 넘어 wolse_recent를 ${WOLSE_RECENT_FALLBACK}건으로 줄였어요`);
  }

  // B-5 오피스텔
  const oc = readIf<OfficetelComplexesFile>(path.join(PUB, 'officetels-complexes.json'));
  const outputs = [{ file: RENT_COMPARE_PATH, content }];
  let oFile: OfficetelRentFile | null = null;
  let oContent = '';
  if (oc) {
    const D = path.join(ROOT, 'data-src', 'derived');
    const orents = readJson<{ sources: GangnamSource[]; records: OffiRentRecord[] }>(
      path.join(D, 'officetel-rents.json'),
    );
    const otrades = readJson<{ records: OffiTradeRecord[] }>(path.join(D, 'officetel-trades.json'));
    const oest = readIf<OfficetelEstimatesFile>(path.join(PUB, 'officetel-estimates.json'));
    const mko = (max: number) =>
      toOfficetelRentFile({
        rents: orents.records,
        trades: otrades.records,
        complexes: oc,
        estimates: oest,
        sources: orents.sources,
        now,
        wolseRecentMax: max,
      });
    oFile = mko(RENT_PARAMS.wolse_recent_max);
    oContent = JSON.stringify(oFile) + '\n';
    if (gzipSync(Buffer.from(oContent), { level: 9 }).length > OFFICETEL_RENT_GZIP_MAX) {
      oFile = mko(WOLSE_RECENT_FALLBACK);
      oContent = JSON.stringify(oFile) + '\n';
      console.log(
        `오피스텔 gzip 40KB를 넘어 wolse_recent를 ${WOLSE_RECENT_FALLBACK}건으로 줄였어요`,
      );
    }
    outputs.push({ file: OFFICETEL_RENT_PATH, content: oContent });
  } else
    console.warn(
      'officetels-complexes.json이 없어 오피스텔 전월세를 건너뛰어요(build:officetels 먼저)',
    );

  commitOutputs(outputs, (tmp) => [
    ...checkRentFile(JSON.parse(fs.readFileSync(tmp.get(RENT_COMPARE_PATH)!, 'utf8')), content),
    ...(oFile
      ? checkOfficetelRentFile(
          JSON.parse(fs.readFileSync(tmp.get(OFFICETEL_RENT_PATH)!, 'utf8')),
          oContent,
        ).map((e) => `officetel ${e}`)
      : []),
  ]);
  const c = file.counts;
  console.log(
    `기간 ${file.period.from}~${file.period.to}, 신규/갱신 분리 ${file.renewal_split ? '함' : '못 함'}(신규 ${c.used_new}, 갱신 ${c.renewal}, 구분 없음 ${c.kind_unknown})`,
  );
  console.log(
    `행 ${c.rows}개: 전환율 단지 ${c.conv_complex} · 법정동 ${c.conv_dong} · 없음 ${c.conv_null}, area_mismatch ${file.rows.filter((r) => r.flags.includes('area_mismatch')).length}행, 지수 없어 ㎡당에서 뺀 전세 ${file.adjust.jeonse_no_index}건`,
  );
  console.log(
    `→ ${path.relative(ROOT, RENT_COMPARE_PATH)}: ${(content.length / 1024).toFixed(1)}KB, gzip ${gzKb(content)}KB (목표 60KB)`,
  );
  if (oFile) {
    const o = oFile.counts;
    console.log(
      `오피스텔 행 ${o.rows}개: 전세 값 있음 ${oFile.rows.filter((r) => r.jeonse_median_man !== null).length} · thin_data ${oFile.rows.filter((r) => r.flags.includes('thin_data')).length}, 전환율 단지 ${o.conv_complex} · 법정동 ${o.conv_dong} · 없음 ${o.conv_null}`,
    );
    console.log(
      `→ ${path.relative(ROOT, OFFICETEL_RENT_PATH)}: ${(oContent.length / 1024).toFixed(1)}KB, gzip ${gzKb(oContent)}KB (목표 40KB)`,
    );
  }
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
