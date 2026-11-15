/**
 * 한국은행 ECOS 금융기관 가중평균금리 → public/data/rates.json
 *
 *   npm run fetch:rates                 data-src/ecos-series.yaml의 코드로 최근 36개월을 받는다
 *   npm run fetch:rates -- --discover   "가중평균금리" 표와 항목 후보를 찾아 출력·저장한다(rates.json은 쓰지 않음)
 *
 * - 키는 .env.local의 ECOS_API_KEY(출력하지 않는다).
 * - 받은 값이 tests/fixtures/ecos-anchors.json 발표치와 하나라도 다르면 rates.json을 쓰지 않는다.
 * - 임시 파일에 쓰고 검증이 끝난 뒤 교체한다(commitOutputs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { ROOT, getSecret } from './lib/env';
import { fetchJson } from './lib/http';
import { commitOutputs } from './lib/atomic';
import { depositBlock, readDepositProducts } from './deposit-rates';
import {
  AnchorSchema,
  HISTORY_MONTHS,
  buildRatesFile,
  checkRows,
  compareAnchors,
  ecosRows,
  isRateSeries,
  parseEcosSearch,
  validateRatesFile,
  validateSeriesConfig,
  type Anchor,
  type EcosRow,
} from './ecos';

export const ECOS_BASE = 'https://ecos.bok.or.kr/api';
export const SERIES_YAML_PATH = path.join(ROOT, 'data-src', 'ecos-series.yaml');
export const ANCHORS_PATH = path.join(ROOT, 'tests', 'fixtures', 'ecos-anchors.json');
export const RATES_JSON_PATH = path.join(ROOT, 'public', 'data', 'rates.json');
const RAW_DIR = path.join(ROOT, 'data-src', 'raw', 'ecos');

export function loadAnchors(file = ANCHORS_PATH): Anchor[] {
  return z.array(AnchorSchema).parse(JSON.parse(fs.readFileSync(file, 'utf8')));
}

/** 오늘(UTC 기준 연월)에서 back개월 전 ~ 이번 달. ECOS 형식 YYYYMM */
export function monthRange(today: Date, back: number): { start: string; end: string } {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth(); // 0-based
  const fmt = (yy: number, mm: number) => {
    const d = new Date(Date.UTC(yy, mm, 1));
    return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  };
  return { start: fmt(y, m - back), end: fmt(y, m) };
}

const ymdCompact = (d: Date) => d.toISOString().slice(0, 10).replaceAll('-', '');

function ecosUrl(key: string, service: string, start: number, end: number, ...rest: string[]) {
  return [ECOS_BASE, service, encodeURIComponent(key), 'json', 'kr', start, end, ...rest].join('/');
}

// ── --discover ───────────────────────────────────────────────

const TableRow = z.looseObject({
  STAT_CODE: z.string(),
  STAT_NAME: z.string(),
  CYCLE: z.string().nullable().optional(),
  SRCH_YN: z.string().optional(),
  P_STAT_CODE: z.string().optional(),
});
const ItemRow = z.looseObject({
  STAT_CODE: z.string(),
  ITEM_CODE: z.string(),
  ITEM_NAME: z.string(),
  CYCLE: z.string().nullable().optional(),
  START_TIME: z.string().nullable().optional(),
  END_TIME: z.string().nullable().optional(),
  UNIT_NAME: z.string().nullable().optional(),
  P_ITEM_NAME: z.string().nullable().optional(),
});

async function discover(key: string): Promise<void> {
  const secrets = [key];
  const tablesJson = await fetchJson(ecosUrl(key, 'StatisticTableList', 1, 10000), {
    label: 'ECOS StatisticTableList',
    secrets,
  });
  const all = z
    .array(TableRow)
    .parse(ecosRows(tablesJson, 'StatisticTableList', 'ECOS StatisticTableList'));
  // 실제 표 이름("예금은행 대출금리(신규취급액 기준)")에는 "가중평균금리"가 없고 상위 분류 이름에만 있다.
  // 이름 또는 상위 분류 사슬에 "가중평균금리"가 있는 조회 가능 표를 모은다.
  const byCode = new Map(all.map((t) => [t.STAT_CODE, t]));
  const underWeighted = (t: z.infer<typeof TableRow>): boolean => {
    for (let cur: typeof t | undefined = t, n = 0; cur && n < 10; n++) {
      if (cur.STAT_NAME.includes('가중평균금리')) return true;
      cur = cur.P_STAT_CODE ? byCode.get(cur.P_STAT_CODE) : undefined;
    }
    return false;
  };
  const tables = all.filter((t) => t.SRCH_YN !== 'N' && underWeighted(t));

  const result: { table: z.infer<typeof TableRow>; items: z.infer<typeof ItemRow>[] }[] = [];
  for (const t of tables) {
    const json = await fetchJson(ecosUrl(key, 'StatisticItemList', 1, 10000, t.STAT_CODE), {
      label: `ECOS StatisticItemList ${t.STAT_CODE}`,
      secrets,
    });
    const items = z
      .array(ItemRow)
      .parse(ecosRows(json, 'StatisticItemList', `ECOS StatisticItemList ${t.STAT_CODE}`));
    result.push({ table: t, items });
  }

  fs.mkdirSync(RAW_DIR, { recursive: true });
  const out = path.join(RAW_DIR, `discover-${ymdCompact(new Date())}.json`);
  fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n', 'utf8');

  console.log(`"가중평균금리" 표 ${result.length}개 (전체 목록: ${path.relative(ROOT, out)})`);
  for (const { table, items } of result) {
    console.log(`\n[${table.STAT_CODE}] ${table.STAT_NAME} (주기 ${table.CYCLE ?? '-'})`);
    for (const it of items) {
      if (it.CYCLE && it.CYCLE !== 'M') continue;
      console.log(
        `  ${it.ITEM_CODE.padEnd(14)} ${it.ITEM_NAME}  [${it.UNIT_NAME ?? ''}] ${it.START_TIME ?? ''}~${it.END_TIME ?? ''}`,
      );
    }
  }
  console.log(
    '\n확인한 코드를 data-src/ecos-series.yaml에 채우세요. 애매하면 채우지 말고 물어보세요.',
  );
}

// ── 수집 ─────────────────────────────────────────────────────

async function fetchRates(key: string): Promise<void> {
  const cfg = validateSeriesConfig(parseYaml(fs.readFileSync(SERIES_YAML_PATH, 'utf8')));
  if (!cfg.ok) {
    console.error(
      `ecos-series.yaml 확인 실패 (${cfg.errors.length}건). rates.json을 쓰지 않았어요`,
    );
    for (const e of cfg.errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  const anchors = loadAnchors();
  // 36개월 + 발표 지연 여유
  const { start, end } = monthRange(new Date(), HISTORY_MONTHS + 4);

  const rowsByKey = new Map<string, EcosRow[]>();
  const raw: Record<string, unknown> = {};
  const errors: string[] = [];
  const rateSeries = cfg.series.filter(isRateSeries);
  for (const s of rateSeries) {
    const label = `ECOS StatisticSearch ${s.key}`;
    const json = await fetchJson(
      ecosUrl(key, 'StatisticSearch', 1, 1000, s.stat_code, s.cycle, start, end, s.item_code),
      { label, secrets: [key] },
    );
    raw[s.key] = json;
    const rows = parseEcosSearch(json, label);
    errors.push(...checkRows(s, rows));
    rowsByKey.set(s.key, rows);
  }

  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(RAW_DIR, `search-${ymdCompact(new Date())}.json`),
    JSON.stringify(raw, null, 2) + '\n',
    'utf8',
  );

  if (errors.length) {
    console.error(`ECOS 응답 확인 실패 (${errors.length}건). rates.json을 쓰지 않았어요`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  const built = buildRatesFile(rateSeries, rowsByKey, new Date().toISOString());
  // P7: 예금 기준 금리(S10)를 같은 파일에 붙인다(finlife 정기예금은 이미 받은 products/deposit.json)
  const file = { ...built, deposit: depositBlock(built, readDepositProducts()) };
  console.log('발표치 대조');
  for (const c of compareAnchors(file, anchors)) {
    console.log(
      `  ${c.ok ? '같음' : '다름'}  ${c.anchor.month} ${c.anchor.label}: 발표치 ${c.anchor.value} / 받은 값 ${c.actual ?? '없음'}`,
    );
  }

  commitOutputs([{ file: RATES_JSON_PATH, content: JSON.stringify(file, null, 2) + '\n' }], (tmp) =>
    validateRatesFile(JSON.parse(fs.readFileSync(tmp.get(RATES_JSON_PATH)!, 'utf8')), anchors),
  );
  console.log(
    `rates.json 생성: 시계열 ${file.series.length}개 → ${path.relative(ROOT, RATES_JSON_PATH)}`,
  );
  for (const s of file.series) console.log(`  ${s.key}: ${s.latest.month} ${s.latest.value}%`);
}

async function main(): Promise<void> {
  const key = getSecret('ECOS_API_KEY');
  if (!key) {
    console.error(
      'ECOS_API_KEY가 없어요. .env.local에 ECOS_API_KEY=발급받은키 를 넣은 뒤 다시 실행하세요. rates.json은 그대로 둡니다',
    );
    process.exit(1);
  }
  if (process.argv.includes('--discover')) await discover(key);
  else await fetchRates(key);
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
