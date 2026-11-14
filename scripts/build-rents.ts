/**
 * P7 B-4 전월세 비교 데이터
 *   npm run build:rents
 *
 * 입력: data-src/derived/rents-matched.json(아파트 전월세 실거래, 단지 매칭 결과), public/data/gangnam/complexes.json
 * 결과: public/data/gangnam/rent-compare.json(단지 × 평형대, 최근 12개월, gzip 250KB 이하)
 * P9: data-src/derived/trades-matched.json(아파트 매매)에서 같은 키 매매 전용면적 중앙값(area_mismatch 판정)만 쓴다.
 *     gzip이 250KB를 넘으면 wolse_recent를 3건으로 줄여 다시 만든다.
 * 계산은 scripts/rents/compare.ts(순수 함수). 검증(zod·크기)이 실패하면 기존 파일을 바꾸지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { RentCompareFileSchema, type RentCompareFile } from '../src/data/rentCompare';
import type { Complex, GangnamSource } from '../src/data/gangnam';
import { scanDescriptionFields } from '../src/lib/wording';
import { commitOutputs } from './lib/atomic';
import { RENT_PARAMS, buildRentRows, type RentRecord, type SaleAreaRecord } from './rents/compare';

const ROOT = process.cwd();
export const RENT_COMPARE_PATH = path.join(ROOT, 'public', 'data', 'gangnam', 'rent-compare.json');
export const RENT_GZIP_MAX = 250 * 1024;
export const WOLSE_RECENT_FALLBACK = 3;

export function toRentFile(
  records: readonly RentRecord[],
  complexes: readonly Pick<Complex, 'complex_id' | 'bjd_code'>[],
  sources: GangnamSource[],
  now: string,
  sales: readonly SaleAreaRecord[] = [],
  wolseRecentMax: number = RENT_PARAMS.wolse_recent_max,
): RentCompareFile {
  const b = buildRentRows(
    records,
    new Map(complexes.map((c) => [c.complex_id, c])),
    sales,
    wolseRecentMax,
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
    rows: b.rows,
  };
}

export function checkRentFile(f: unknown, content: string): string[] {
  const p = RentCompareFileSchema.safeParse(f);
  const errs = p.success
    ? []
    : p.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`);
  const gz = gzipSync(Buffer.from(content), { level: 9 }).length;
  if (gz > RENT_GZIP_MAX) errs.push(`gzip ${(gz / 1024).toFixed(1)}KB > 250KB`);
  errs.push(...scanDescriptionFields(f).map((h) => `쓰면 안 되는 말 ${h}`));
  return errs;
}

function main() {
  const rents = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data-src', 'derived', 'rents-matched.json'), 'utf8'),
  ) as { sources: GangnamSource[]; records: RentRecord[] };
  const cx = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complexes.json'), 'utf8'),
  ) as { complexes: Complex[] };
  const sales = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data-src', 'derived', 'trades-matched.json'), 'utf8'),
  ) as { records: SaleAreaRecord[] };
  const now = new Date().toISOString();
  let file = toRentFile(rents.records, cx.complexes, rents.sources, now, sales.records);
  let content = JSON.stringify(file) + '\n';
  if (gzipSync(Buffer.from(content), { level: 9 }).length > RENT_GZIP_MAX) {
    file = toRentFile(
      rents.records,
      cx.complexes,
      rents.sources,
      now,
      sales.records,
      WOLSE_RECENT_FALLBACK,
    );
    content = JSON.stringify(file) + '\n';
    console.log(`gzip 250KB를 넘어 wolse_recent를 ${WOLSE_RECENT_FALLBACK}건으로 줄였어요`);
  }
  commitOutputs([{ file: RENT_COMPARE_PATH, content }], (tmp) =>
    checkRentFile(JSON.parse(fs.readFileSync(tmp.get(RENT_COMPARE_PATH)!, 'utf8')), content),
  );
  const c = file.counts;
  const gz = gzipSync(Buffer.from(content), { level: 9 }).length;
  console.log(
    `기간 ${file.period.from}~${file.period.to}, 신규/갱신 분리 ${file.renewal_split ? '함' : '못 함'}(신규 ${c.used_new}, 갱신 ${c.renewal}, 구분 없음 ${c.kind_unknown})`,
  );
  console.log(
    `행 ${c.rows}개: 전환율 단지 ${c.conv_complex} · 법정동 ${c.conv_dong} · 없음 ${c.conv_null}`,
  );
  console.log(
    `→ ${path.relative(ROOT, RENT_COMPARE_PATH)}: ${(content.length / 1024).toFixed(1)}KB, gzip ${(gz / 1024).toFixed(1)}KB`,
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
