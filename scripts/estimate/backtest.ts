/**
 * P6 B-4 백테스트
 *   npm run backtest:estimates                     (= --official=off)
 *   npm run backtest:estimates -- --official=on    공시가격 확정 후
 *
 * 기준: 마지막 확정월(전체 데이터 지수의 기준월)에서 3개월 전까지 학습, 그 뒤 3개월 평가.
 * 학습 구간 데이터만으로 지수와 추정을 다시 만든다(buildEstimates의 cutoffMonth, 누수 금지).
 * 평가 거래(중개거래, 해제 아님)마다 같은 면적·층으로 단위 추정(estimateUnit) → 오차율 = 추정 ÷ 실제 − 1.
 * 목표(전체 중앙 절대오차율 7% 이하, A등급 5% 이하)를 맞추려고 규칙을 바꾸지 않는다. 보고만 한다.
 * 결과: evals/price_backtest.md(사람용), evals/price_backtest.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  addMonths,
  estimateUnit,
  indexRows,
  isNoEstimate,
  makeOfficialLookup,
  median,
  monthRange,
} from '../../src/engine/estimate';
import type { EstimatesFile } from '../../src/data/estimates';
import { buildEstimates, loadInputs, type BuildInput } from './build';
import { baseExclusion } from './comps';

export const TARGET = { overall: 0.07, gradeA: 0.05 } as const;
export const TRAIN_GAP_MONTHS = 3;

export interface Metrics {
  n: number;
  median_abs_error: number | null;
  within_5: number | null;
  within_10: number | null;
  in_range: number | null;
  median_signed_error: number | null;
}

export interface BacktestResult {
  mode: 'off' | 'on';
  last_confirmed_month: string;
  train: { from: string; to: string; base_month: string };
  eval_months: string[];
  eval_trades: number;
  no_estimate: number;
  overall: Metrics;
  by_grade: Record<string, Metrics>;
  by_method: Record<string, Metrics>;
  by_floor: Record<string, Metrics>;
  target: {
    overall: number;
    gradeA: number;
    overall_met: boolean | null;
    gradeA_met: boolean | null;
  };
  /** 전체 데이터 지수로 본 학습 기준월 → 평가 달 평균 변화(비율) */
  index_change_train_to_eval: number | null;
  /** 목표 미달 시 원인 후보(최대 3개, 진단 숫자로 고름) */
  causes: string[];
}

/** 진단 숫자로 원인 후보를 고른다(최대 3개). 목표를 맞추려고 규칙을 바꾸지 않는다 */
export function causeCandidates(r: Omit<BacktestResult, 'causes'>): string[] {
  if (r.target.overall_met && r.target.gradeA_met !== false) return [];
  const out: string[] = [];
  const ch = r.index_change_train_to_eval;
  if (ch !== null && Math.abs(ch) >= 0.01) {
    out.push(
      `지수 지연(시점 차이): 학습 기준월 ${r.train.base_month} 뒤 평가 달 평균까지 지수가 ${p(ch)} 변했는데 추정은 기준월 값이라 보정하지 않았다(부호 있는 중앙 오차 ${p(r.overall.median_signed_error)}).`,
    );
  }
  const low = r.by_floor['1~3층'];
  if (
    low?.median_abs_error != null &&
    r.overall.median_abs_error !== null &&
    low.median_abs_error - r.overall.median_abs_error >= 0.01
  ) {
    out.push(
      `층 효과 미반영: 1~3층 중앙 절대오차 ${p(low.median_abs_error)}(부호 ${p(low.median_signed_error)})로 전체보다 크다. ㎡당 중앙값에 층 보정이 없다.`,
    );
  }
  const weak = Object.entries(r.by_grade)
    .filter(([g]) => g !== 'A')
    .map(([, m]) => m)
    .filter(
      (m) =>
        m.median_abs_error !== null &&
        r.overall.median_abs_error !== null &&
        m.median_abs_error > r.overall.median_abs_error,
    );
  if (weak.length || (r.overall.in_range ?? 1) < 0.5) {
    out.push(
      `사례 부족·범위 폭: 범위(사례 25~75% 분위) 안에 실제가가 든 비율 ${p(r.overall.in_range)}, B·C등급 오차가 전체보다 크다. 셀별 사례가 적어 중앙값이 흔들린다.`,
    );
  }
  return out.slice(0, 3);
}

interface Err {
  e: number;
  inRange: boolean;
  grade: string;
  method: string;
  floor: number;
}

export function metrics(errs: readonly Pick<Err, 'e' | 'inRange'>[]): Metrics {
  const n = errs.length;
  if (!n)
    return {
      n,
      median_abs_error: null,
      within_5: null,
      within_10: null,
      in_range: null,
      median_signed_error: null,
    };
  const abs = errs.map((x) => Math.abs(x.e));
  const r = (x: number) => Math.round(x * 10000) / 10000;
  return {
    n,
    median_abs_error: r(median(abs)),
    within_5: r(abs.filter((a) => a <= 0.05).length / n),
    within_10: r(abs.filter((a) => a <= 0.1).length / n),
    in_range: r(errs.filter((x) => x.inRange).length / n),
    median_signed_error: r(median(errs.map((x) => x.e))),
  };
}

const groupBy = (errs: readonly Err[], key: (e: Err) => string) => {
  const g = new Map<string, Err[]>();
  for (const e of errs) g.set(key(e), [...(g.get(key(e)) ?? []), e]);
  return Object.fromEntries(
    [...g].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, metrics(v)]),
  );
};

/** 순수 함수: 입력 → 백테스트 결과. official=false면 공시가격을 넘기지 않는다 */
export function runBacktest(
  input: Omit<BuildInput, 'cutoffMonth'>,
  mode: 'off' | 'on',
): BacktestResult {
  const inp: Omit<BuildInput, 'cutoffMonth'> =
    mode === 'off' ? { ...input, official: null, realization: null } : input;
  const full = buildEstimates(inp);
  if (!full) throw new Error('거래가 없어요');
  const last = full.index.base_month;
  const trainEnd = addMonths(last, -TRAIN_GAP_MONTHS);
  const evalMonths = monthRange(addMonths(trainEnd, 1), last);
  const train = buildEstimates({ ...inp, cutoffMonth: trainEnd });
  if (!train) throw new Error('학습 구간에 거래가 없어요');
  const est: EstimatesFile = {
    generated_at: '',
    sources: [],
    base_month: train.index.base_month,
    official_status: train.official_status,
    official_base_year: inp.official?.base_year ?? null,
    realization: null,
    params: {},
    rows: train.rows,
  };
  const data = {
    estimates: est,
    official: inp.official?.by_bucket ?? null,
    lookup: inp.official ? makeOfficialLookup(inp.official.by_bucket) : null,
    rowIndex: indexRows(train.rows),
  };
  const evalTrades = inp.trades.filter(
    (t) => evalMonths.includes(t.contract_date.slice(0, 7)) && baseExclusion(t) === null,
  );
  const errs: Err[] = [];
  let none = 0;
  for (const t of evalTrades) {
    const u = estimateUnit({ complexId: t.complex_id!, areaM2: t.area_m2, floor: t.floor }, data);
    if (isNoEstimate(u)) {
      none++;
      continue;
    }
    errs.push({
      e: u.value.mid / t.price_man - 1,
      inRange: u.value.low <= t.price_man && t.price_man <= u.value.high,
      grade: u.value.grade,
      method: u.value.method,
      floor: t.floor,
    });
  }
  const overall = metrics(errs);
  const sm = new Map(full.index.months.map((m) => [m.month, m.smoothed]));
  const trainBase = sm.get(train.index.base_month) ?? null;
  const evalSm = evalMonths.map((m) => sm.get(m) ?? null).filter((x): x is number => x !== null);
  const indexChange =
    trainBase !== null && evalSm.length
      ? evalSm.reduce((a, b) => a + b, 0) / evalSm.length / trainBase - 1
      : null;
  const a = groupBy(errs, (e) => e.grade).A;
  const firstMonth = train.period.from;
  const result: Omit<BacktestResult, 'causes'> = {
    mode,
    last_confirmed_month: last,
    train: { from: firstMonth, to: trainEnd, base_month: train.index.base_month },
    eval_months: evalMonths,
    eval_trades: evalTrades.length,
    no_estimate: none,
    overall,
    by_grade: groupBy(errs, (e) => e.grade),
    by_method: groupBy(errs, (e) => e.method),
    by_floor: groupBy(errs, (e) =>
      e.floor <= 3 ? '1~3층' : e.floor <= 10 ? '4~10층' : '11층 이상',
    ),
    target: {
      overall: TARGET.overall,
      gradeA: TARGET.gradeA,
      overall_met:
        overall.median_abs_error === null ? null : overall.median_abs_error <= TARGET.overall,
      gradeA_met: a?.median_abs_error == null ? null : a.median_abs_error <= TARGET.gradeA,
    },
    index_change_train_to_eval:
      indexChange === null ? null : Math.round(indexChange * 10000) / 10000,
  };
  return { ...result, causes: causeCandidates(result) };
}

const p = (x: number | null) => (x === null ? '—' : `${(x * 100).toFixed(1)}%`);

export function toMarkdown(results: readonly BacktestResult[], now: string): string {
  const lines = [
    '# 아파트 추정 시세 백테스트',
    '',
    `만든 때: ${now} (npm run backtest:estimates)`,
    '',
  ];
  for (const r of results) {
    lines.push(
      `## 공시가격 ${r.mode === 'on' ? '사용(--official=on)' : '미사용(--official=off)'}`,
      '',
      `- 마지막 확정월 ${r.last_confirmed_month}, 학습 ${r.train.from}~${r.train.to}(학습 지수 기준월 ${r.train.base_month}), 평가 ${r.eval_months.join('·')}`,
      `- 평가 거래 ${r.eval_trades}건(중개거래·해제 아님·complexes.json 단지), 추정 없음 ${r.no_estimate}건`,
      `- 목표: 전체 중앙 절대오차율 ≤ ${p(r.target.overall)} → ${r.target.overall_met === null ? '판정 불가' : r.target.overall_met ? '달성' : '미달'}, A등급 ≤ ${p(r.target.gradeA)} → ${r.target.gradeA_met === null ? '판정 불가' : r.target.gradeA_met ? '달성' : '미달'}`,
      '',
      '| 구분 | 건수 | 중앙 절대오차율 | ±5% 이내 | ±10% 이내 | 범위 안 | 중앙 오차율(부호) |',
      '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    );
    const row = (label: string, m: Metrics) =>
      lines.push(
        `| ${label} | ${m.n} | ${p(m.median_abs_error)} | ${p(m.within_5)} | ${p(m.within_10)} | ${p(m.in_range)} | ${p(m.median_signed_error)} |`,
      );
    row('전체', r.overall);
    for (const [k, m] of Object.entries(r.by_grade)) row(`등급 ${k}`, m);
    for (const [k, m] of Object.entries(r.by_method)) row(`방법 ${k}`, m);
    for (const [k, m] of Object.entries(r.by_floor)) row(`층 ${k}`, m);
    lines.push('');
    if (r.causes.length) {
      lines.push(
        '원인 후보(진단 숫자로 고름, 규칙은 바꾸지 않음):',
        '',
        ...r.causes.map((c, i) => `${i + 1}. ${c}`),
        '',
      );
    }
  }
  lines.push(
    '오차율 = 추정 중심 ÷ 실제 거래가 − 1. 추정은 학습 구간 기준월 시점 값이라 평가 달까지의 가격 변화는 보정하지 않는다.',
    '',
  );
  return lines.join('\n');
}

const ROOT = process.cwd();
export const BACKTEST_FILES = {
  json: path.join(ROOT, 'evals', 'price_backtest.json'),
  md: path.join(ROOT, 'evals', 'price_backtest.md'),
};

function main() {
  const arg = process.argv.find((a) => a.startsWith('--official='));
  const mode = (arg?.split('=')[1] ?? 'off') as 'off' | 'on';
  if (mode !== 'off' && mode !== 'on') throw new Error('--official=off|on');
  const loaded = loadInputs();
  if (mode === 'on' && !loaded.input.official) {
    console.error(
      `공시가격을 쓸 수 없어 --official=on을 돌리지 않았어요: ${loaded.officialReason}`,
    );
    process.exit(1);
  }
  const r = runBacktest(loaded.input, mode);
  const now = new Date().toISOString();
  const prev = fs.existsSync(BACKTEST_FILES.json)
    ? (JSON.parse(fs.readFileSync(BACKTEST_FILES.json, 'utf8')) as { results: BacktestResult[] })
        .results
    : [];
  const results = [...prev.filter((x) => x.mode !== mode), r].sort((a, b) =>
    a.mode < b.mode ? 1 : -1,
  );
  fs.mkdirSync(path.dirname(BACKTEST_FILES.json), { recursive: true });
  fs.writeFileSync(
    BACKTEST_FILES.json,
    JSON.stringify({ generated_at: now, results }, null, 1) + '\n',
  );
  fs.writeFileSync(BACKTEST_FILES.md, toMarkdown(results, now));
  console.log(
    `[${mode}] 평가 ${r.eval_trades}건, 추정 ${r.overall.n}건: 중앙 절대오차율 ${p(r.overall.median_abs_error)}, ±5% ${p(r.overall.within_5)}, ±10% ${p(r.overall.within_10)}, 범위 안 ${p(r.overall.in_range)}`,
  );
  for (const [k, m] of Object.entries(r.by_grade))
    console.log(`  등급 ${k}: ${m.n}건 ${p(m.median_abs_error)}`);
  console.log(`→ ${path.relative(ROOT, BACKTEST_FILES.md)}`);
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
