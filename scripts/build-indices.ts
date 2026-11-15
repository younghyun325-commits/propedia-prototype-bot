/**
 * P16 원자료(data-src/manual/indices-raw/ecos-monthly.json, fetch:indices) → public/data/indices.json
 *
 *   npm run build:indices
 *
 * - 월별 값은 내보내지 않는다(KOSPI는 화면에서 쓰지 않음, S&P500은 비활성). 통계와 출처만.
 * - 결과는 zod 검사 + gzip 5KB 이하. 실패하면 기존 파일을 그대로 둔다. 네트워크를 쓰지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { ROOT } from './lib/env';
import { commitOutputs } from './lib/atomic';
import { IndicesFileSchema, type IndicesFile } from '../src/data/indices';
import { buildIndicesFile, type MonthPoint } from './indices';
import { INDICES_RAW_PATH, RawFileSchema } from './fetch-indices';

export const INDICES_JSON_PATH = path.join(ROOT, 'public', 'data', 'indices.json');
export const INDICES_GZIP_BUDGET = 5 * 1024;

/** data-src/index-sources.md 요지(화면 출처 칩·보고에 쓴다) */
export const KOSPI_TERMS =
  '한국은행 ECOS(작성기관 한국거래소). 이용 조건 원문은 확인 전(HUMAN_TODO) — 월별 값은 내보내지 않고 통계와 출처만 둔다';
export const SP500_TERMS =
  'ECOS에 S&P500 이름의 시계열이 없음(902Y002 미국 항목은 OECD 2015=100 지수). FRED SP500은 "Reproduction of S&P 500 in any form is prohibited except with the prior written permission of S&P Dow Jones Indices LLC" — 쓰지 않음';

export function validateIndicesFile(json: unknown): string[] {
  const r = IndicesFileSchema.safeParse(json);
  if (!r.success)
    return r.error.issues.map((i) => `indices.json ${i.path.join('.')}: ${i.message}`);
  const errors: string[] = [];
  const gz = zlib.gzipSync(JSON.stringify(json)).length;
  if (gz > INDICES_GZIP_BUDGET) errors.push(`indices.json gzip ${gz}B > ${INDICES_GZIP_BUDGET}B`);
  for (const s of Object.values(r.data.series))
    if (s.status === 'ok' && s.monthly && s.label.startsWith('KOSPI'))
      errors.push('KOSPI 월별 값은 내보내지 않아요');
  return errors;
}

export function currentMonthOf(d: Date): string {
  // KST 기준 이번 달
  const k = new Date(d.getTime() + 9 * 3600 * 1000);
  return `${k.getUTCFullYear()}-${String(k.getUTCMonth() + 1).padStart(2, '0')}`;
}

function main(): void {
  if (!fs.existsSync(INDICES_RAW_PATH)) {
    console.error(
      '원자료가 없어요. 먼저 npm run fetch:indices를 실행하세요. indices.json은 그대로 둡니다',
    );
    process.exit(1);
  }
  const raw = RawFileSchema.parse(JSON.parse(fs.readFileSync(INDICES_RAW_PATH, 'utf8')));
  const k = raw.series['index.kospi'];
  const fx = raw.series['fx.usd_krw'];
  if (!k) throw new Error('원자료에 index.kospi가 없어요');
  const file: IndicesFile = buildIndicesFile({
    generatedAt: new Date().toISOString(),
    currentMonth: currentMonthOf(new Date()),
    kospi: {
      points: k.points as MonthPoint[],
      meta: {
        label: 'KOSPI',
        source: {
          title: '한국은행 ECOS 1.5.1.2. 주식시장(월,년) KOSPI_종가(작성기관 한국거래소)',
          url: 'https://ecos.bok.or.kr',
          stat_code: k.stat_code,
          item_code: k.item_code,
          fetched_at: raw.fetched_at,
        },
        source_terms: KOSPI_TERMS,
        unit: k.unit,
        monthly_basis: k.monthly_basis,
        publicOk: false,
      },
    },
    sp500: null,
    sp500Terms: SP500_TERMS,
    fx: fx
      ? {
          points: fx.points as MonthPoint[],
          source: `한국은행 ECOS ${fx.stat_code} 원/미국달러(매매기준율) ${fx.item_code}·${fx.item_code2 ?? ''}`,
          basis: '말일자료(지수 월말 값과 같은 기준)',
        }
      : null,
    notes: [
      '가격 지수(배당 제외) 기준이에요. 주식 세금·수수료는 반영하지 않았어요.',
      '과거 기록이며 앞으로의 수익을 뜻하지 않아요.',
      'KOSPI 월 값은 ECOS 월 표 종가(그 달 마지막 거래일 종가)예요.',
      'S&P500은 이용·재배포 조건을 확인한 출처가 없어 넣지 않았어요(자료 출처 확인 중).',
    ],
  });
  commitOutputs(
    [{ file: INDICES_JSON_PATH, content: JSON.stringify(file, null, 2) + '\n' }],
    (tmp) => validateIndicesFile(JSON.parse(fs.readFileSync(tmp.get(INDICES_JSON_PATH)!, 'utf8'))),
  );
  const gz = zlib.gzipSync(fs.readFileSync(INDICES_JSON_PATH)).length;
  console.log(
    `indices.json 생성: 기준월 ${file.base_month}, gzip ${gz}B → ${path.relative(ROOT, INDICES_JSON_PATH)}`,
  );
  for (const [key, s] of Object.entries(file.series)) {
    if (s.status !== 'ok') {
      console.log(`  ${key}: ${s.reason}`);
      continue;
    }
    const p = (x: number | null) => (x === null ? '—' : `${(x * 100).toFixed(2)}%`);
    console.log(
      `  ${key} ${s.first_month}~${s.base_month} ${s.months_count}개월 | cagr 3·5·10 ${p(s.cagr['3'])} ${p(s.cagr['5'])} ${p(s.cagr['10'])} | mdd ${p(s.mdd['3'])} ${p(s.mdd['5'])} ${p(s.mdd['10'])}`,
    );
    if (s.rolling5)
      console.log(
        `    rolling5 n=${s.rolling5.count} 최저 ${p(s.rolling5.min.value)}(${s.rolling5.min.start}~${s.rolling5.min.end}) 중앙 ${p(s.rolling5.median)} 최고 ${p(s.rolling5.max.value)}(${s.rolling5.max.start}~${s.rolling5.max.end}) 음수 비율 ${p(s.negative_share5)}`,
      );
  }
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  try {
    main();
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
