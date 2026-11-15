/**
 * P16 주가지수·환율(ECOS) → data-src/manual/indices-raw/ecos-monthly.json(gitignore, 원자료는 public에 넣지 않음)
 *
 *   npm run fetch:indices
 *
 * - 코드는 data-src/ecos-series.yaml의 group: index 행(StatisticTableList·StatisticItemList로 확인한 값). 추측하지 않는다.
 * - KOSPI는 월 표(901Y014 KOSPI_종가)를 쓴다. 발표치(tests/fixtures/index-anchors.json)와 다르면 쓰지 않는다.
 *   월 종가가 일 표(802Y001) 그 달 마지막 거래일 값과 같은지도 한 달 대조한다.
 * - 환율은 731Y004 원/미국달러(매매기준율) 말일자료. 같은 기관 일 표(731Y001) 그 달 마지막 영업일 값과 대조한다.
 * - S&P500은 쓸 수 있는 출처가 없어 받지 않는다(data-src/index-sources.md).
 * - 결측·중복 월이 있거나 대조가 실패하면 기존 파일을 그대로 둔다. 키는 출력하지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { ROOT, getSecret } from './lib/env';
import { fetchJson } from './lib/http';
import { commitOutputs } from './lib/atomic';
import { parseEcosSearch, validateSeriesConfig } from './ecos';
import { ECOS_BASE, SERIES_YAML_PATH } from './fetch-rates';
import {
  checkIndexRows,
  checkMonthly,
  monthlyFromDaily,
  monthlyFromRows,
  type IndexSeriesConfig,
  type MonthPoint,
} from './indices';

export const INDEX_ANCHORS_PATH = path.join(ROOT, 'tests', 'fixtures', 'index-anchors.json');
export const INDICES_RAW_DIR = path.join(ROOT, 'data-src', 'manual', 'indices-raw');
export const INDICES_RAW_PATH = path.join(INDICES_RAW_DIR, 'ecos-monthly.json');

export const IndexAnchorSchema = z.strictObject({
  key: z.string(),
  month: z.string(),
  value: z.number(),
  label: z.string(),
  source: z.string(),
});
export type IndexAnchor = z.infer<typeof IndexAnchorSchema>;

export const RawFileSchema = z.strictObject({
  fetched_at: z.string(),
  series: z.record(
    z.string(),
    z.strictObject({
      stat_code: z.string(),
      item_code: z.string(),
      item_code2: z.string().nullable(),
      ecos_item_name: z.string(),
      unit: z.string(),
      monthly_basis: z.enum(['month_end_close', 'last_trading_day']),
      points: z.array(z.strictObject({ month: z.string(), value: z.number() })),
    }),
  ),
  checks: z.array(z.string()),
});
export type RawIndicesFile = z.infer<typeof RawFileSchema>;

/** 발표치 대조(순수). 다르면 오류 목록 */
export function checkIndexAnchors(
  pointsByKey: ReadonlyMap<string, readonly MonthPoint[]>,
  anchors: readonly IndexAnchor[],
): { ok: string[]; errors: string[] } {
  const ok: string[] = [];
  const errors: string[] = [];
  for (const a of anchors) {
    const p = pointsByKey.get(a.key)?.find((x) => x.month === a.month);
    if (!p) errors.push(`발표치 대조 실패: ${a.label} 값이 없어요`);
    else if (p.value !== a.value)
      errors.push(`발표치 대조 실패: ${a.label} 발표치 ${a.value} / 받은 값 ${p.value}`);
    else ok.push(`같음  ${a.label}: ${a.value}`);
  }
  return { ok, errors };
}

export function loadIndexAnchors(file = INDEX_ANCHORS_PATH): IndexAnchor[] {
  return z.array(IndexAnchorSchema).parse(JSON.parse(fs.readFileSync(file, 'utf8')));
}

const url = (key: string, ...p: (string | number)[]) =>
  [ECOS_BASE, 'StatisticSearch', encodeURIComponent(key), 'json', 'kr', ...p].join('/');

/** 같은 기관 일 표로 한 달 대조(월 값 = 그 달 마지막 거래·영업일 값) */
const DAILY_CROSS: Record<string, { stat: string; item: string; month: string }> = {
  'index.kospi': { stat: '802Y001', item: '0001000', month: '2024-12' },
  'fx.usd_krw': { stat: '731Y001', item: '0000001', month: '2024-12' },
};

async function main(): Promise<void> {
  const key = getSecret('ECOS_API_KEY');
  if (!key) {
    console.error(
      'ECOS_API_KEY가 없어요. .env.local에 넣은 뒤 다시 실행하세요. 기존 파일은 그대로 둡니다',
    );
    process.exit(1);
  }
  const cfg = validateSeriesConfig(parseYaml(fs.readFileSync(SERIES_YAML_PATH, 'utf8')));
  if (!cfg.ok) {
    for (const e of cfg.errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  const series = cfg.series.filter((s) => s.group === 'index') as IndexSeriesConfig[];
  const anchors = loadIndexAnchors();
  const now = new Date();
  const end = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

  const errors: string[] = [];
  const checks: string[] = [];
  const out: RawIndicesFile['series'] = {};
  const pointsByKey = new Map<string, MonthPoint[]>();
  for (const s of series) {
    const label = `ECOS StatisticSearch ${s.key}`;
    const items = s.item_code2 ? [s.item_code, s.item_code2] : [s.item_code];
    const json = await fetchJson(url(key, 1, 2000, s.stat_code, 'M', '198001', end, ...items), {
      label,
      secrets: [key],
    });
    const rows = parseEcosSearch(json, label);
    errors.push(...checkIndexRows(s, rows));
    const points = monthlyFromRows(s.key, rows);
    errors.push(...checkMonthly(s.key, points));
    pointsByKey.set(s.key, points);
    out[s.key] = {
      stat_code: s.stat_code,
      item_code: s.item_code,
      item_code2: s.item_code2 ?? null,
      ecos_item_name: s.ecos_item_name,
      unit: (rows[0]?.UNIT_NAME ?? '').trim(),
      monthly_basis: 'month_end_close',
      points,
    };
    const cross = DAILY_CROSS[s.key];
    if (cross) {
      const ym = cross.month.replace('-', '');
      const dj = await fetchJson(
        url(key, 1, 100, cross.stat, 'D', `${ym}01`, `${ym}31`, cross.item),
        { label: `${label} 일 표 대조`, secrets: [key] },
      );
      const last = monthlyFromDaily(parseEcosSearch(dj, `${label} 일 표`)).at(-1);
      const mv = points.find((p) => p.month === cross.month)?.value;
      if (!last || last.value !== mv)
        errors.push(
          `${s.key}: ${cross.month} 월 값 ${mv} ≠ 일 표 마지막 날 ${last?.last_day} ${last?.value}`,
        );
      else
        checks.push(
          `같음  ${s.key} ${cross.month} 월 값 = 일 표 ${cross.stat} ${last.last_day} 값 ${mv}`,
        );
    }
  }
  const a = checkIndexAnchors(pointsByKey, anchors);
  errors.push(...a.errors);
  checks.push(...a.ok);
  for (const c of checks) console.log(`  ${c}`);
  if (errors.length) {
    console.error(`확인 실패 (${errors.length}건). 기존 파일을 그대로 둡니다`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  const file: RawIndicesFile = { fetched_at: now.toISOString(), series: out, checks };
  commitOutputs(
    [{ file: INDICES_RAW_PATH, content: JSON.stringify(file, null, 1) + '\n' }],
    (tmp) => {
      const r = RawFileSchema.safeParse(
        JSON.parse(fs.readFileSync(tmp.get(INDICES_RAW_PATH)!, 'utf8')),
      );
      return r.success ? [] : ['원자료 파일 형식이 올바르지 않아요'];
    },
  );
  for (const [k, v] of Object.entries(out))
    console.log(
      `${k}: ${v.points[0]?.month}~${v.points.at(-1)?.month} ${v.points.length}개월 (${v.unit})`,
    );
  console.log(`→ ${path.relative(ROOT, INDICES_RAW_PATH)} (gitignore)`);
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
