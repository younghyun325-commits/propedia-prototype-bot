/**
 * P6.1 백테스트
 *   npm run backtest:estimates                         (= --mode=rolling --official=off)
 *   npm run backtest:estimates -- --mode=ahead
 *   npm run backtest:estimates -- --official=on --mode=rolling    공시가격 확정 후
 *   npm run backtest:estimates -- --asset=officetel                P10 오피스텔(rolling만, evals/officetel_backtest.*)
 *
 * 구간(확정월 L 기준, 데이터가 늘면 자동으로 밀림): 학습 ~L−6, 검증 L−5~L−3, 최종 평가 L−2~L.
 *   1) 검증 구간: 후보 설정 6가지(층 보정 × 최근 가중)를 rolling으로 돌려 중앙 절대오차율로 하나를 고른다
 *      (0.2%p 안이면 더 단순한 쪽). 고른 설정의 검증 오차로 등급별 범위(10%·90% 분위)를 정한다.
 *   2) 최종 평가 구간: 고른 설정 하나로 한 번만 돈다. 범위 보정값은 검증 구간 것만 쓴다.
 *      rolling(주 지표) = 달 m마다 계약월 < m 거래로 다시 추정. ahead(참고) = L−3까지로 만든 추정으로 3개월.
 * 목표(rolling 전체 중앙 절대오차율 ≤ 7%, A등급 ≤ 5%, 범위 안 비율 75~85%)를 맞추려고 설정·구간을 바꾸지 않는다.
 * 결과: evals/price_backtest.md(사람용), evals/price_backtest.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { configLabel, median, type EstimateConfig } from '../../src/engine/estimate';
import type { RangeCalibration } from '../../src/data/estimates';
import { loadInputs } from './build';
import {
  aheadEval,
  rollingEval,
  selectAndCalibrate,
  type BaseInput,
  type EvalErr,
  type EvalRun,
  type Selection,
} from './select';

export const TARGET = { overall: 0.07, gradeA: 0.05, inRange: [0.75, 0.85] as const } as const;

export type Mode = 'rolling' | 'ahead';
export type Official = 'off' | 'on';

export interface Metrics {
  n: number;
  median_abs_error: number | null;
  /** 평균 오차(치우침) = 평균(추정 ÷ 실제 − 1) */
  mean_error: number | null;
  median_signed_error: number | null;
  within_5: number | null;
  within_10: number | null;
  in_range: number | null;
}

export interface ModeResult {
  mode: Mode;
  config: EstimateConfig;
  eval_months: string[];
  /** 각 평가 달의 학습 끝 달(rolling은 m−1, ahead는 L−3) */
  cutoffs: EvalRun['cutoffs'];
  eval_trades: number;
  no_estimate: number;
  overall: Metrics;
  by_grade: Record<string, Metrics>;
  by_method: Record<string, Metrics>;
  by_floor: Record<string, Metrics>;
  target: {
    overall_met: boolean | null;
    gradeA_met: boolean | null;
    in_range_met: boolean | null;
  };
  causes: string[];
}

export interface OfficialBlock {
  official: Official;
  last_confirmed_month: string;
  periods: Selection['periods'];
  validation: Selection['validation'];
  chosen: EstimateConfig;
  calibration: RangeCalibration;
  rolling: ModeResult | null;
  ahead: ModeResult | null;
}

export interface BacktestFile {
  generated_at: string;
  by_official: Partial<Record<Official, OfficialBlock>>;
  /** P6(f5845e7) 결과: 공시가격 미사용, ahead, 사례 25~75% 범위 */
  p6_reference: {
    median_abs_error: number | null;
    gradeA: number | null;
    in_range: number | null;
    n: number;
    by_grade: Record<string, { n: number; median_abs_error: number | null }>;
  } | null;
}

const r4 = (x: number) => Math.round(x * 10000) / 10000;

export function metrics(errs: readonly Pick<EvalErr, 'e' | 'inRange'>[]): Metrics {
  const n = errs.length;
  if (!n)
    return {
      n,
      median_abs_error: null,
      mean_error: null,
      median_signed_error: null,
      within_5: null,
      within_10: null,
      in_range: null,
    };
  const abs = errs.map((x) => Math.abs(x.e));
  return {
    n,
    median_abs_error: r4(median(abs)),
    mean_error: r4(errs.reduce((a, x) => a + x.e, 0) / n),
    median_signed_error: r4(median(errs.map((x) => x.e))),
    within_5: r4(abs.filter((a) => a <= 0.05).length / n),
    within_10: r4(abs.filter((a) => a <= 0.1).length / n),
    in_range: r4(errs.filter((x) => x.inRange).length / n),
  };
}

const groupBy = (errs: readonly EvalErr[], key: (e: EvalErr) => string) => {
  const g = new Map<string, EvalErr[]>();
  for (const e of errs) g.set(key(e), [...(g.get(key(e)) ?? []), e]);
  return Object.fromEntries(
    [...g].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, metrics(v)]),
  );
};

const p = (x: number | null | undefined) =>
  x === null || x === undefined ? '—' : `${(x * 100).toFixed(1)}%`;

/** 진단 숫자로 원인 후보를 고른다(최대 3개). 목표를 맞추려고 설정을 바꾸지 않는다 */
export function causeCandidates(r: Omit<ModeResult, 'causes'>): string[] {
  const t = r.target;
  if (t.overall_met !== false && t.gradeA_met !== false && t.in_range_met !== false) return [];
  const out: string[] = [];
  const o = r.overall;
  if (o.mean_error !== null && Math.abs(o.mean_error) >= 0.015) {
    out.push(
      `치우침: 평균 오차 ${p(o.mean_error)}(중앙 ${p(o.median_signed_error)}). 추정이 학습 기준월 값이라 평가 달까지의 가격 변화와 신고 지연 달의 지수가 반영되지 않는다.`,
    );
  }
  const floors = Object.entries(r.by_floor).filter(
    ([, m]) =>
      m.median_abs_error !== null &&
      o.median_abs_error !== null &&
      m.n >= 20 &&
      m.median_abs_error - o.median_abs_error >= 0.01,
  );
  if (floors.length) {
    out.push(
      `층 구간 차이: ${floors.map(([k, m]) => `${k} ${p(m.median_abs_error)}(부호 ${p(m.median_signed_error)}, ${m.n}건)`).join(', ')}가 전체보다 크다. 강남구 공통 층 효과로는 단지마다 다른 층 프리미엄을 다 담지 못한다.`,
    );
  }
  const a = r.by_grade.A;
  if (t.gradeA_met === false && a) {
    out.push(
      `A등급 오차 ${p(a.median_abs_error)}: 사례 분산이 작아도(10% 이하) 같은 평형대 안 면적·동·향 차이와 개별 거래 잡음이 남는다. 단지×평형대 ㎡당 중앙값 하나로는 호별 차이를 줄이지 못한다.`,
    );
  }
  if (t.in_range_met === false && out.length < 3) {
    out.push(
      `범위 안 비율 ${p(o.in_range)}: 범위는 검증 구간(${r.mode === 'rolling' ? '같은 rolling 방식' : 'rolling'}) 오차로 정했는데 평가 구간의 오차 분포가 달라졌다(시장 흐름 변화·표본 수).`,
    );
  }
  return out.slice(0, 3);
}

function modeResult(
  mode: Mode,
  config: EstimateConfig,
  months: readonly string[],
  run: EvalRun,
): ModeResult {
  const overall = metrics(run.errs);
  const byGrade = groupBy(run.errs, (e) => e.grade);
  const a = byGrade.A;
  const res: Omit<ModeResult, 'causes'> = {
    mode,
    config,
    eval_months: [...months],
    cutoffs: run.cutoffs,
    eval_trades: run.evalTrades,
    no_estimate: run.noEstimate,
    overall,
    by_grade: byGrade,
    by_method: groupBy(run.errs, (e) => e.method),
    by_floor: groupBy(run.errs, (e) => e.floorBand),
    target: {
      overall_met:
        overall.median_abs_error === null ? null : overall.median_abs_error <= TARGET.overall,
      gradeA_met: a?.median_abs_error == null ? null : a.median_abs_error <= TARGET.gradeA,
      in_range_met:
        overall.in_range === null
          ? null
          : overall.in_range >= TARGET.inRange[0] && overall.in_range <= TARGET.inRange[1],
    },
  };
  return { ...res, causes: causeCandidates(res) };
}

/** 순수 함수: 입력 → 백테스트(선택 + 고른 설정으로 최종 평가 한 번) */
export function runBacktest(
  input: BaseInput,
  opts: { official: Official; modes: readonly Mode[] },
): OfficialBlock {
  const inp: BaseInput =
    opts.official === 'off' ? { ...input, official: null, realization: null } : input;
  const sel = selectAndCalibrate(inp);
  const ev = sel.periods.evaluation;
  const rolling = opts.modes.includes('rolling')
    ? modeResult('rolling', sel.chosen, ev, rollingEval(inp, sel.chosen, ev, sel.calibration))
    : null;
  const aheadTrain = sel.periods.evaluation[0]!;
  const ahead = opts.modes.includes('ahead')
    ? modeResult(
        'ahead',
        sel.chosen,
        ev,
        aheadEval(inp, sel.chosen, prevMonth(aheadTrain), ev, sel.calibration),
      )
    : null;
  return {
    official: opts.official,
    last_confirmed_month: sel.last_confirmed_month,
    periods: sel.periods,
    validation: sel.validation,
    chosen: sel.chosen,
    calibration: sel.calibration,
    rolling,
    ahead,
  };
}

function prevMonth(m: string): string {
  const y = Number(m.slice(0, 4));
  const mo = Number(m.slice(5, 7)) - 1;
  return mo === 0 ? `${y - 1}-12` : `${y}-${String(mo).padStart(2, '0')}`;
}

// ── 보고 ─────────────────────────────────────────────────────

const metricHeader = [
  '| 구분 | 건수 | 중앙 절대오차율 | 평균 오차(치우침) | ±5% 이내 | ±10% 이내 | 범위 안 |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
];
const metricRow = (label: string, m: Metrics) =>
  `| ${label} | ${m.n} | ${p(m.median_abs_error)} | ${p(m.mean_error)} | ${p(m.within_5)} | ${p(m.within_10)} | ${p(m.in_range)} |`;

const met = (b: boolean | null) => (b === null ? '판정 불가' : b ? '달성' : '미달');

function modeSection(title: string, r: ModeResult): string[] {
  const lines = [
    `### ${title}`,
    '',
    `- 평가 ${r.eval_months.join('·')}, 학습 끝 달 ${[...new Set(r.cutoffs.map((c) => c.cutoff))].join('·')}`,
    `- 평가 거래 ${r.eval_trades}건(중개거래·해제 아님·complexes.json 단지), 추정 없음 ${r.no_estimate}건`,
    `- 목표: 전체 ≤ ${p(TARGET.overall)} → ${met(r.target.overall_met)}, A등급 ≤ ${p(TARGET.gradeA)} → ${met(r.target.gradeA_met)}, 범위 안 ${p(TARGET.inRange[0])}~${p(TARGET.inRange[1])} → ${met(r.target.in_range_met)}`,
    '',
    ...metricHeader,
    metricRow('전체', r.overall),
  ];
  for (const [k, m] of Object.entries(r.by_grade)) lines.push(metricRow(`등급 ${k}`, m));
  for (const [k, m] of Object.entries(r.by_method)) lines.push(metricRow(`방법 ${k}`, m));
  for (const [k, m] of Object.entries(r.by_floor)) lines.push(metricRow(`층 ${k}`, m));
  lines.push('');
  if (r.causes.length)
    lines.push(
      '원인 후보(진단 숫자로 고름, 설정·구간은 바꾸지 않음):',
      '',
      ...r.causes.map((c, i) => `${i + 1}. ${c}`),
      '',
    );
  return lines;
}

export function toMarkdown(file: BacktestFile): string {
  const lines = [
    '# 아파트 추정 시세 백테스트(P6.1)',
    '',
    `만든 때: ${file.generated_at} (npm run backtest:estimates)`,
    '',
    '오차율 = 추정 중심 ÷ 실제 거래가 − 1. 범위 안 = 실제 거래가가 추정 하한~상한 안.',
    '',
  ];
  for (const b of Object.values(file.by_official)) {
    if (!b) continue;
    lines.push(
      `## 공시가격 ${b.official === 'on' ? '사용(--official=on)' : '미사용(--official=off)'}`,
      '',
      `확정월 ${b.last_confirmed_month} · 학습 ~${b.periods.trainEnd} · 검증 ${b.periods.validation.join('·')} · 최종 평가 ${b.periods.evaluation.join('·')}`,
      '',
      '### 1. 검증 구간 6가지 설정(rolling)',
      '',
      '| 설정 | 추정 건수 | 추정 없음 | 중앙 절대오차율 |',
      '| --- | ---: | ---: | ---: |',
      ...b.validation.map(
        (v) =>
          `| ${configLabel(v.config)}${configLabel(v.config) === configLabel(b.chosen) ? ' **(고름)**' : ''} | ${v.n} | ${v.no_estimate} | ${p(v.median_abs_error)} |`,
      ),
      '',
      '### 2. 고른 설정과 범위 보정',
      '',
      `- 고른 설정: **${configLabel(b.chosen)}** (가장 낮은 값에서 0.2%p 안이면 더 단순한 쪽: 층 보정 끔 > 켬, 가중 없음 > 12개월 > 6개월)`,
      `- 범위 보정(검증 ${b.calibration.window.from}~${b.calibration.window.to} 오차 e = log(실제 ÷ 추정 중심)의 10%·90% 분위, 40건 미만 등급은 아래 등급과 합침)`,
      '',
      '| 등급 | q10 | q90 | 쓴 건수 | 자기 건수 | 합친 등급 |',
      '| --- | ---: | ---: | ---: | ---: | --- |',
      ...(['A', 'B', 'C'] as const).map((g) => {
        const c = b.calibration.by_grade[g];
        return c
          ? `| ${g} | ${c.q10} | ${c.q90} | ${c.n} | ${c.n_own} | ${c.merged_with ?? '—'} |`
          : `| ${g} | — | — | 0 | 0 | — |`;
      }),
      '',
    );
    if (b.rolling) lines.push(...modeSection('3. rolling(주 지표)', b.rolling));
    if (b.ahead) lines.push(...modeSection('4. ahead(참고 지표)', b.ahead));
  }
  const ref = file.p6_reference;
  const off = file.by_official.off;
  if (ref && off) {
    const row = (label: string, r: ModeResult | null) =>
      r
        ? `| ${label} | ${r.overall.n} | ${p(r.overall.median_abs_error)} | ${p(r.by_grade.A?.median_abs_error ?? null)} | ${p(r.overall.in_range)} |`
        : `| ${label} | — | — | — | — |`;
    lines.push(
      '## 5. P6 결과와 비교(공시가격 미사용)',
      '',
      '| 구분 | 건수 | 전체 중앙 절대오차율 | A등급 | 범위 안 |',
      '| --- | ---: | ---: | ---: | ---: |',
      `| P6(ahead, 사례 25~75% 범위) | ${ref.n} | ${p(ref.median_abs_error)} | ${p(ref.gradeA)} | ${p(ref.in_range)} |`,
      row('P6.1 rolling', off.rolling),
      row('P6.1 ahead', off.ahead),
      '',
      'P6의 등급은 범위 폭 기준, P6.1은 사례 분산 기준이라 등급별 숫자는 그대로 비교되지 않는다.',
      '',
    );
  }
  return lines.join('\n');
}

const ROOT = process.cwd();
export const BACKTEST_FILES = {
  json: path.join(ROOT, 'evals', 'price_backtest.json'),
  md: path.join(ROOT, 'evals', 'price_backtest.md'),
};

/** 이전 파일에서 P6 기준 결과를 꺼낸다(P6 형식이면 results의 off, P6.1 형식이면 p6_reference) */
export function readP6Reference(prev: unknown): BacktestFile['p6_reference'] {
  if (!prev || typeof prev !== 'object') return null;
  const o = prev as {
    p6_reference?: BacktestFile['p6_reference'];
    results?: {
      mode: string;
      overall: { n: number; median_abs_error: number | null; in_range: number | null };
      by_grade: Record<string, { n: number; median_abs_error: number | null }>;
    }[];
  };
  if (o.p6_reference !== undefined) return o.p6_reference;
  const r = o.results?.find((x) => x.mode === 'off');
  if (!r) return null;
  return {
    n: r.overall.n,
    median_abs_error: r.overall.median_abs_error,
    gradeA: r.by_grade.A?.median_abs_error ?? null,
    in_range: r.overall.in_range,
    by_grade: Object.fromEntries(
      Object.entries(r.by_grade).map(([k, v]) => [
        k,
        { n: v.n, median_abs_error: v.median_abs_error },
      ]),
    ),
  };
}

async function main() {
  const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
  // P10 B-4: --asset=apartment(기본)|officetel. 오피스텔은 rolling만, 목표 없이 결과만 적는다
  const asset = arg('asset') ?? 'apartment';
  if (asset !== 'apartment' && asset !== 'officetel')
    throw new Error('--asset=apartment|officetel');
  if (asset === 'officetel') {
    const { officetelBacktestMain } = await import('./build-officetels');
    officetelBacktestMain();
    return;
  }
  const official = (arg('official') ?? 'off') as Official;
  const mode = (arg('mode') ?? 'rolling') as Mode;
  if (official !== 'off' && official !== 'on') throw new Error('--official=off|on');
  if (mode !== 'rolling' && mode !== 'ahead') throw new Error('--mode=rolling|ahead');
  const loaded = loadInputs();
  if (official === 'on' && !loaded.input.official) {
    console.error(
      `공시가격을 쓸 수 없어 --official=on을 돌리지 않았어요: ${loaded.officialReason}`,
    );
    process.exit(1);
  }
  const prev: unknown = fs.existsSync(BACKTEST_FILES.json)
    ? JSON.parse(fs.readFileSync(BACKTEST_FILES.json, 'utf8'))
    : null;
  const prevBlocks = ((prev as BacktestFile | null)?.by_official ??
    {}) as BacktestFile['by_official'];
  const block = runBacktest(loaded.input, { official, modes: [mode] });
  // 같은 설정·확정월이면 다른 방식 결과는 남긴다
  const old = prevBlocks[official];
  const keepOther =
    old &&
    old.last_confirmed_month === block.last_confirmed_month &&
    configLabel(old.chosen) === configLabel(block.chosen);
  const merged: OfficialBlock = {
    ...block,
    rolling: block.rolling ?? (keepOther ? old.rolling : null),
    ahead: block.ahead ?? (keepOther ? old.ahead : null),
  };
  const now = new Date().toISOString();
  const file: BacktestFile = {
    generated_at: now,
    by_official: { ...prevBlocks, [official]: merged },
    p6_reference: readP6Reference(prev),
  };
  fs.mkdirSync(path.dirname(BACKTEST_FILES.json), { recursive: true });
  fs.writeFileSync(BACKTEST_FILES.json, JSON.stringify(file, null, 1) + '\n');
  fs.writeFileSync(BACKTEST_FILES.md, toMarkdown(file));
  console.log(
    `[${official}] 검증: ${block.validation.map((v) => `${configLabel(v.config)} ${p(v.median_abs_error)}`).join(' / ')}`,
  );
  console.log(`  고른 설정: ${configLabel(block.chosen)}`);
  const r = (block.rolling ?? block.ahead)!;
  console.log(
    `[${mode}] 평가 ${r.eval_trades}건, 추정 ${r.overall.n}건: 중앙 절대오차율 ${p(r.overall.median_abs_error)}, 평균 오차 ${p(r.overall.mean_error)}, ±5% ${p(r.overall.within_5)}, ±10% ${p(r.overall.within_10)}, 범위 안 ${p(r.overall.in_range)}`,
  );
  for (const [k, m] of Object.entries(r.by_grade))
    console.log(`  등급 ${k}: ${m.n}건 ${p(m.median_abs_error)}, 범위 안 ${p(m.in_range)}`);
  for (const [k, m] of Object.entries(r.by_floor))
    console.log(`  층 ${k}: ${m.n}건 ${p(m.median_abs_error)}`);
  console.log(`→ ${path.relative(ROOT, BACKTEST_FILES.md)}`);
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
