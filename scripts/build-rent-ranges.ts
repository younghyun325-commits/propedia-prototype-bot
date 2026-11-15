/**
 * P12 B-1 동네 전월세 범위
 *   npm run build:rent-ranges   (fetch:trades 뒤, 네트워크 없음)
 *
 * 입력: data-src/derived/rents.json(아파트 전월세 실거래), data-src/derived/officetel-rents.json(오피스텔 전월세),
 *       data-src/gangnam-bjd.yaml(법정동 목록)
 * 결과: public/data/gangnam/rent-ranges.json(자치구 × 법정동 × 유형 × 평형대, 자치구 합계 행 포함, gzip 30KB 이하)
 * 최근 12개월 신규 계약 실거래 그대로(시점 보정 없음). 계산은 scripts/rents/ranges.ts(순수 함수).
 * 검증(zod·크기·금지어)이 실패하면 기존 파일을 바꾸지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { DEPOSIT_BINS, RentRangesFileSchema, type RentRangesFile } from '../src/data/rentRanges';
import type { GangnamSource } from '../src/data/gangnam';
import { scanDescriptionFields } from '../src/lib/wording';
import { commitOutputs } from './lib/atomic';
import { readBjdYaml } from './gangnam/common';
import { RANGE_PARAMS, buildRentRanges, type RangeRecord } from './rents/ranges';

const ROOT = process.cwd();
export const RENT_RANGES_PATH = path.join(ROOT, 'public', 'data', 'gangnam', 'rent-ranges.json');
export const RENT_RANGES_GZIP_MAX = 30 * 1024;
export const GANGNAM = { code: '11680', name: '강남구' } as const;

export const RANGE_NOTES = [
  '최근 12개월 신규 계약 실거래 그대로(시점 보정 없음)',
  '전세는 월세 0원 거래, 월세는 월세가 있는 거래',
  '보통 범위는 25%~75% 분위(가운데 50% 거래 범위)',
  '거래가 5건 미만인 칸은 값을 비우고 건수만 남김',
  '평형대는 전용면적 기준(아파트 10·20·30·40평대+, 오피스텔 O1~O4)',
];

export function toRentRangesFile(
  records: readonly RangeRecord[],
  dongs: readonly { code: string; name: string }[],
  sources: GangnamSource[],
  now: string,
): RentRangesFile {
  const b = buildRentRanges(records, GANGNAM, dongs);
  return {
    generated_at: now,
    sources,
    basis: 'exclusive_area',
    time_adjusted: false,
    period: b.period,
    base_date: b.base_date,
    params: {
      recent_months: RANGE_PARAMS.recent_months,
      min_n: RANGE_PARAMS.min_n,
      contract_kind: '신규',
      deposit_bins: DEPOSIT_BINS.map((x) => ({ id: x.id, from: x.from, to: x.to })),
    },
    counts: b.counts,
    notes: RANGE_NOTES,
    rows: b.rows,
  };
}

export function checkRentRangesFile(f: unknown, content: string): string[] {
  const p = RentRangesFileSchema.safeParse(f);
  const errs = p.success
    ? []
    : p.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`);
  const gz = gzipSync(Buffer.from(content), { level: 9 }).length;
  if (gz > RENT_RANGES_GZIP_MAX) errs.push(`gzip ${(gz / 1024).toFixed(1)}KB > 30KB`);
  errs.push(...scanDescriptionFields(f).map((h) => `쓰면 안 되는 말 ${h}`));
  return errs;
}

function main() {
  const D = path.join(ROOT, 'data-src', 'derived');
  const read = (f: string) =>
    JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')) as {
      sources: GangnamSource[];
      records: RangeRecord[];
    };
  const apt = read('rents.json');
  const offi = read('officetel-rents.json');
  const dongs = readBjdYaml();
  if (!dongs.length) throw new Error('data-src/gangnam-bjd.yaml에 법정동이 없어요');
  const file = toRentRangesFile(
    [...apt.records, ...offi.records],
    dongs,
    [...apt.sources, ...offi.sources],
    new Date().toISOString(),
  );
  const content = JSON.stringify(file) + '\n';
  commitOutputs([{ file: RENT_RANGES_PATH, content }], (tmp) =>
    checkRentRangesFile(JSON.parse(fs.readFileSync(tmp.get(RENT_RANGES_PATH)!, 'utf8')), content),
  );
  const gz = (gzipSync(Buffer.from(content), { level: 9 }).length / 1024).toFixed(1);
  const c = file.counts;
  console.log(
    `기간 ${file.period.from}~${file.period.to}(기준일 ${file.base_date}), 신규 ${c.used}건 사용, 갱신 ${c.renewal_excluded}·구분 없음 ${c.kind_unknown_excluded}건 제외`,
  );
  console.log(
    `→ ${path.relative(ROOT, RENT_RANGES_PATH)}: 행 ${file.rows.length}개, ${(content.length / 1024).toFixed(1)}KB, gzip ${gz}KB (목표 30KB)`,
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
