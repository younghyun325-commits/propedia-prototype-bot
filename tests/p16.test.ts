/**
 * P16 주가지수 비교 기준·P15 마무리(순수 함수).
 *
 * 공표값 대조(fetch:indices와 같은 표, tests/fixtures/index-anchors.json):
 *   KOSPI 2024-12 월말 종가 2,399.49 — 한국거래소 공표 2024년 폐장(2024-12-30) 종가, ECOS 일 표 802Y001 20241230 값과 같음
 *   KOSPI 2023-12 월말 종가 2,655.28 — 한국거래소 공표 2023년 폐장(2023-12-28) 종가
 *   원/달러 2024-12 말일 매매기준율 1,470 — 같은 기관 일 표 731Y001 2024-12-31 값(외부 공표값 대조는 HUMAN_TODO)
 * 손계산:
 *   cagr: 100 → 133.1, 3년 → 1.331^(1/3) = 1.1 → 10.00%
 *   mdd: 100, 120, 90, 130 → 최고 120에서 90 → 1 − 90/120 = 25%
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { parseEcosSearch, type EcosRow } from '../scripts/ecos';
import {
  addMonths,
  buildIndicesFile,
  cagr,
  checkIndexRows,
  checkMonthly,
  completeMonths,
  mdd,
  monthlyFromDaily,
  monthlyFromRows,
  multiplySeries,
  rollingCagr,
  type IndexSeriesConfig,
  type MonthPoint,
  type SeriesMeta,
} from '../scripts/indices';
import { checkIndexAnchors, loadIndexAnchors } from '../scripts/fetch-indices';
import { INDICES_GZIP_BUDGET, currentMonthOf, validateIndicesFile } from '../scripts/build-indices';
import { IndicesFileSchema } from '../src/data/indices';
import { opportunityCost, type OpportunityInput } from '../src/engine/opportunity';
import {
  fundingMix,
  nearestRows,
  type FundingMixInput,
  type MixRow,
} from '../src/engine/fundingMix';
import { fundingPlan } from '../src/engine/loan';
import { EXAMPLE_AS_OF, EXAMPLE_INPUT } from '../src/engine/example';
import { loadTestRules, ok } from '../src/engine/testRules';
import { isPending } from '../src/engine/types';
import { creditRepayNote, mortgageRepayNote, resolveBenchmark } from '../src/lib/opportunityModel';
import { nearestLines } from '../src/pages/analyze/FundingMixSection';
import { benchmarkShortName, rollingRangeLine, signedPct } from '../src/lib/benchmark';
import { FORBIDDEN_WORDS, forbiddenIn } from '../src/lib/wording';
import {
  emptySections,
  migrateAnalysisState,
  migrateSectionsV5,
  type AnalysisSections,
} from '../src/store/analysis';
import type { CreditProduct, MortgageProduct } from '../src/data/types';
import type { IndicesFile } from '../src/data/indices';

const FIX = path.resolve(__dirname, 'fixtures/indices');
const readFix = (n: string) => JSON.parse(fs.readFileSync(path.join(FIX, n), 'utf8')) as unknown;
const rules = loadTestRules();
const INDICES = IndicesFileSchema.parse(
  JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/indices.json'), 'utf8')),
);

const pts = (start: string, values: number[]): MonthPoint[] =>
  values.map((value, i) => ({ month: addMonths(start, i), value }));

// ── B-1 수집 ──────────────────────────────────────────────────

const KOSPI_CFG: IndexSeriesConfig = {
  key: 'index.kospi',
  label: 'KOSPI 월말 종가',
  stat_code: '901Y014',
  item_code: '1070000',
  ecos_item_name: 'KOSPI_종가',
  cycle: 'M',
  group: 'index',
};
const FX_CFG: IndexSeriesConfig = {
  key: 'fx.usd_krw',
  label: '원/미국달러',
  stat_code: '731Y004',
  item_code: '0000001',
  ecos_item_name: '원/미국달러(매매기준율)',
  item_code2: '0000200',
  ecos_item_name2: '말일자료',
  cycle: 'M',
  group: 'index',
};

describe('B-1 ECOS 응답 파싱(실제 응답에서 자른 픽스처)', () => {
  it('KOSPI 월 표: 코드·항목명 확인, 월 값, 공표값 대조', () => {
    const rows = parseEcosSearch(readFix('ecos-kospi-monthly.json'), 'kospi');
    expect(checkIndexRows(KOSPI_CFG, rows)).toEqual([]);
    const p = monthlyFromRows('index.kospi', rows);
    expect(p[0]).toEqual({ month: '2023-10', value: expect.any(Number) as number });
    expect(checkMonthly('index.kospi', p)).toEqual([]);
    const r = checkIndexAnchors(new Map([['index.kospi', p]]), loadIndexAnchors());
    expect(r.errors).toEqual([]);
    expect(r.ok).toHaveLength(2);
    // 값이 다르면 실패
    const bad = p.map((x) => (x.month === '2024-12' ? { ...x, value: 2400 } : x));
    expect(
      checkIndexAnchors(new Map([['index.kospi', bad]]), loadIndexAnchors()).errors[0],
    ).toMatch(/발표치 2399.49 \/ 받은 값 2400/);
  });
  it('환율 표: 두 번째 항목(말일자료)까지 확인, 다르면 오류', () => {
    const rows = parseEcosSearch(readFix('ecos-fx-month-end.json'), 'fx');
    expect(checkIndexRows(FX_CFG, rows)).toEqual([]);
    expect(monthlyFromRows('fx', rows).at(-1)).toEqual({ month: '2024-12', value: 1470 });
    expect(
      checkIndexRows({ ...FX_CFG, item_code2: '0000100', ecos_item_name2: '평균자료' }, rows)[0],
    ).toMatch(/두 번째 항목/);
    expect(
      checkIndexRows(
        { ...KOSPI_CFG, ecos_item_name: 'KOSPI_평균' },
        parseEcosSearch(readFix('ecos-kospi-monthly.json'), 'k'),
      )[0],
    ).toMatch(/항목명/);
  });
  it('일 → 월: 각 달 마지막 거래일 값(2024-12-30 = 월 표 2024-12 종가)', () => {
    const daily = parseEcosSearch(readFix('ecos-kospi-daily.json'), 'd');
    const m = monthlyFromDaily(daily);
    expect(m.map((x) => [x.month, x.last_day, x.value])).toEqual([
      ['2024-12', '20241230', 2399.49],
      ['2025-01', '20250110', 2515.78],
    ]);
    const monthly = monthlyFromRows('k', parseEcosSearch(readFix('ecos-kospi-monthly.json'), 'k'));
    expect(monthly.find((x) => x.month === '2024-12')!.value).toBe(m[0]!.value);
    // 순서가 섞여 있어도 마지막 날을 고른다
    expect(
      monthlyFromDaily([
        { TIME: '20250131', DATA_VALUE: '3' },
        { TIME: '20250102', DATA_VALUE: '1' },
      ]),
    ).toEqual([{ month: '2025-01', value: 3, last_day: '20250131' }]);
  });
  it('결측 월·중복 월·0 이하 값 검사', () => {
    expect(checkMonthly('x', pts('2024-01', [1, 2, 3]))).toEqual([]);
    expect(
      checkMonthly('x', [
        { month: '2024-01', value: 1 },
        { month: '2024-03', value: 1 },
      ]),
    ).toEqual(['x: 2024-02 값이 빠졌어요']);
    expect(
      checkMonthly('x', [
        { month: '2024-01', value: 1 },
        { month: '2024-01', value: 2 },
      ]),
    ).toEqual(['x: 2024-01이 두 번 있어요']);
    expect(checkMonthly('x', [{ month: '2024-01', value: 0 }])[0]).toMatch(/0 이하/);
  });
  it('ecos-series.yaml의 지수 행은 discover로 확인한 코드', () => {
    const y = fs.readFileSync(path.resolve(__dirname, '../data-src/ecos-series.yaml'), 'utf8');
    expect(y).toContain("stat_code: '901Y014'");
    expect(y).toContain("item_code: '1070000'");
    expect(y).toContain("item_code2: '0000200'");
  });
});

// ── B-2 통계 ──────────────────────────────────────────────────

describe('B-2 통계', () => {
  it('cagr: 100 → 133.1, 3년 = 10.00%', () => {
    const p = pts(
      '2020-01',
      Array.from({ length: 37 }, (_, i) => (i === 36 ? 133.1 : 100)),
    );
    expect(cagr(p, '2023-01', 3)).toBeCloseTo(0.1, 10);
    expect(cagr(p, '2023-01', 5)).toBeNull(); // 5년 전 값 없음
  });
  it('mdd: 100, 120, 90, 130 → 25%', () => {
    const p = pts('2023-01', [100, 120, 90, 130]);
    // 구간 = 기준월 n년 전 ~ 기준월. 0.25년 대신 같은 함수 계산을 확인하려고 3개월 전부터
    const m = (base: string) => {
      let peak = -Infinity;
      let worst = 0;
      for (const x of p.filter((y) => y.month <= base)) {
        peak = Math.max(peak, x.value);
        worst = Math.max(worst, 1 - x.value / peak);
      }
      return worst;
    };
    expect(m('2023-04')).toBeCloseTo(0.25, 12);
    const p3 = pts('2020-04', [
      100,
      ...Array.from({ length: 35 }, (_, i) => (i === 10 ? 120 : i === 20 ? 90 : 110)),
      130,
    ]);
    expect(mdd(p3, '2023-04', 3)).toBeCloseTo(0.25, 12);
    expect(mdd(p3, '2023-04', 5)).toBeNull();
  });
  it('rolling5: 최소·중앙값·최대와 구간, 음수 비율', () => {
    // 2010-01부터 61개월: 100에서 시작, 5년 뒤 값만 바뀌는 단순한 수열
    const values = Array.from({ length: 63 }, (_, i) =>
      i < 60 ? 100 : [80, 161.051, 100][i - 60]!,
    );
    const p = pts('2010-01', values);
    const r = rollingCagr(p, '2015-03', 5)!;
    expect(r.count).toBe(3);
    expect(r.min).toEqual({
      value: expect.closeTo(Math.pow(0.8, 0.2) - 1, 10) as number,
      start: '2010-01',
      end: '2015-01',
    });
    expect(r.max.start).toBe('2010-02');
    expect(r.max.end).toBe('2015-02');
    expect(r.max.value).toBeCloseTo(0.1, 10);
    expect(r.median).toBeCloseTo(0, 12);
    expect(r.negativeShare).toBeCloseTo(1 / 3, 12);
  });
  it('원화 환산 = 지수 × 같은 달 환율(한쪽 없는 달은 뺀다)', () => {
    expect(multiplySeries(pts('2024-01', [10, 20, 30]), pts('2024-02', [1000, 1100]))).toEqual([
      { month: '2024-02', value: 20000 },
      { month: '2024-03', value: 33000 },
    ]);
  });
  it('기준월: 이번 달(끝나지 않은 달)은 뺀다', () => {
    expect(completeMonths(pts('2026-09', [1, 2, 3]), '2026-11').map((x) => x.month)).toEqual([
      '2026-09',
      '2026-10',
    ]);
    expect(currentMonthOf(new Date('2026-11-30T16:00:00Z'))).toBe('2026-12'); // KST
  });

  const meta = (publicOk: boolean): SeriesMeta => ({
    label: 'T',
    source: { title: 't', url: 'u', stat_code: null, item_code: null, fetched_at: 'x' },
    source_terms: 't',
    unit: 'u',
    monthly_basis: 'month_end_close',
    publicOk,
  });
  const long = pts(
    '2010-01',
    Array.from({ length: 200 }, (_, i) => 100 + i),
  );
  it('공개 불가 출처면 monthly가 없고, 확인된 출처일 때만 monthly', () => {
    const f = buildIndicesFile({
      generatedAt: 'g',
      currentMonth: '2030-01',
      kospi: { points: long, meta: meta(false) },
      sp500: { points: long, meta: meta(false) },
      sp500Terms: 't',
      fx: { points: long.map((p) => ({ ...p, value: 1000 })), source: 's', basis: 'b' },
      notes: [],
    });
    for (const s of Object.values(f.series)) {
      expect(s.status).toBe('ok');
      expect('monthly' in s).toBe(false);
    }
    expect(f.fx.status).toBe('used');
    const g = buildIndicesFile({
      generatedAt: 'g',
      currentMonth: '2030-01',
      kospi: { points: long, meta: meta(false) },
      sp500: { points: long, meta: meta(true) },
      sp500Terms: 't',
      fx: { points: long.map((p) => ({ ...p, value: 1000 })), source: 's', basis: 'b' },
      notes: [],
    });
    expect(g.series.sp500_usd.status === 'ok' && g.series.sp500_usd.monthly?.length).toBe(200);
    expect('monthly' in g.series.kospi).toBe(false);
  });
  it('S&P500 출처가 없으면 비활성("자료 출처 확인 중"), 환율은 not_used', () => {
    const f = buildIndicesFile({
      generatedAt: 'g',
      currentMonth: '2030-01',
      kospi: { points: long, meta: meta(false) },
      sp500: null,
      sp500Terms: 't',
      fx: null,
      notes: [],
    });
    expect(f.series.sp500_krw).toMatchObject({
      status: 'unavailable',
      reason: '자료 출처 확인 중',
    });
    expect(f.base_month).toBe(long.at(-1)!.month);
  });
  it('실제 indices.json: 형식·gzip 5KB 이하·월별 값 없음·S&P500 비활성', () => {
    const raw = fs.readFileSync(path.resolve(__dirname, '../public/data/indices.json'));
    expect(validateIndicesFile(JSON.parse(raw.toString('utf8')))).toEqual([]);
    expect(zlib.gzipSync(raw).length).toBeLessThanOrEqual(INDICES_GZIP_BUDGET);
    expect(raw.toString('utf8')).not.toContain('"monthly"');
    expect(INDICES.series.sp500_krw.status).toBe('unavailable');
    expect(INDICES.series.sp500_usd.status).toBe('unavailable');
    const k = INDICES.series.kospi;
    expect(k.status === 'ok' && k.source.stat_code).toBe('901Y014');
    expect(k.status === 'ok' && k.months_count).toBeGreaterThanOrEqual(240); // 20년 이상
  });
});

// ── B-3 규칙 ──────────────────────────────────────────────────

describe('B-3 주식 규칙(모두 null·확인 전)', () => {
  it('4종 stock 분류', () => {
    for (const k of [
      'tax.stock.domestic_capital_gains',
      'tax.stock.overseas_capital_gains',
      'tax.stock.dividend',
      'cost.stock.trading',
    ]) {
      const r = rules.find((x) => x.rule_key === k)!;
      expect(r.category).toBe('stock');
      expect(r.value).toBeNull();
      expect(r.verified).toBe(false);
      expect(r.source_title).toBeNull();
    }
  });
});

// ── B-4 엔진 ──────────────────────────────────────────────────

const oppBase: OpportunityInput = {
  priceMan: 100000,
  loans: [],
  years: 5,
  depositRatePre: 0.03,
  holdingTaxAnnualMan: null,
  otherCostAnnualMan: null,
  use: 'live',
  depositReceivedMan: 0,
  rentMonthlyMan: null,
};
const mortgage = {
  kind: 'mortgage' as const,
  label: '주택담보대출',
  principalMan: 40000,
  annualRate: 0.045,
  termMonths: 360,
  repay: 'annuity' as const,
};

describe('B-4 기회비용 엔진의 비교 기준', () => {
  it('예금 경로 회귀: benchmark 없이·예금 benchmark로 같은 값(113,351, g = 세후 금리)', () => {
    const a = ok(opportunityCost(oppBase, rules, '2026-11-14')).value;
    const b = ok(
      opportunityCost(
        { ...oppBase, benchmark: { kind: 'deposit', source: 'ecos', ratePre: 0.03 } },
        rules,
        '2026-11-14',
      ),
    ).value;
    expect(Math.round(a.P_N_star)).toBe(113351);
    expect(a.i_after).toBeCloseTo(0.02538, 10);
    const strip = <T extends { benchmark: unknown }>(v: T) => ({ ...v, benchmark: null });
    expect(strip(b)).toEqual(strip(a));
    // 대출·보유세가 있어도 같다
    const x = { ...oppBase, loans: [mortgage], holdingTaxAnnualMan: 300 };
    const c = ok(opportunityCost(x, rules, '2026-11-14')).value;
    const d = ok(
      opportunityCost(
        { ...x, benchmark: { kind: 'deposit', source: 'manual', ratePre: 0.03 } },
        rules,
        '2026-11-14',
      ),
    ).value;
    expect(d.g).toBe(c.g);
    expect(d.sensitivity).toEqual(c.sensitivity);
    c.sensitivity.forEach((x, i) =>
      expect(x.ratePre).toBeCloseTo([0.02, 0.03, 0.04][Math.floor(i / 3)]!, 12),
    );
  });

  it('지수 기준: 대출 0·비용 0·실거주면 g = 지수 연평균(세후 조정 없음)', () => {
    const v = ok(
      opportunityCost(
        {
          ...oppBase,
          depositRatePre: 0,
          benchmark: { kind: 'index', series: 'kospi', years: 5, rate: 0.08, mdd: 0.3 },
        },
        rules,
        '2026-11-14',
      ),
    ).value;
    expect(v.g).toBeCloseTo(0.08, 12);
    expect(v.i_after).toBe(0.08);
    expect(v.excluded.map((e) => e.key)).toEqual(
      expect.arrayContaining([
        'tax.stock.domestic_capital_gains',
        'tax.stock.dividend',
        'cost.stock.trading',
      ]),
    );
    expect(v.excluded.find((e) => e.key === 'tax.stock.dividend')!.reason).toMatch(
      /^주식 세금·수수료\(반영 안 됨\)/,
    );
    const s = ok(
      opportunityCost(
        {
          ...oppBase,
          benchmark: { kind: 'index', series: 'sp500_krw', years: 5, rate: 0.08, mdd: null },
        },
        rules,
        '2026-11-14',
      ),
    ).value;
    expect(s.excluded.map((e) => e.key)).toContain('tax.stock.overseas_capital_gains');
  });

  it('음수 연평균도 그대로: g가 음수, 경고', () => {
    const r = ok(
      opportunityCost(
        {
          ...oppBase,
          benchmark: { kind: 'index', series: 'kospi', years: 3, rate: -0.03, mdd: 0.4 },
        },
        rules,
        '2026-11-14',
      ),
    );
    expect(r.value.g).toBeCloseTo(-0.03, 12);
    expect(r.trace.warnings.map((w) => w.code)).toContain('benchmark_negative');
  });

  it('지수 기준은 이자소득세율이 null이어도 계산(예금은 Pending)', () => {
    const noTax = rules.map((r) =>
      r.rule_key === 'tax.interest_income.rate' ? { ...r, value: null } : r,
    );
    expect(isPending(opportunityCost(oppBase, noTax as typeof rules, '2026-11-14'))).toBe(true);
    expect(
      isPending(
        opportunityCost(
          {
            ...oppBase,
            benchmark: { kind: 'index', series: 'kospi', years: 5, rate: 0.05, mdd: 0.2 },
          },
          noTax as typeof rules,
          '2026-11-14',
        ),
      ),
    ).toBe(false);
  });

  it('지수 민감도: 3·5·10년 연평균 × 보유 3·5·10년', () => {
    const v = ok(
      opportunityCost(
        {
          ...oppBase,
          loans: [mortgage],
          benchmark: { kind: 'index', series: 'kospi', years: 5, rate: 0.17, mdd: 0.3 },
          indexSensitivity: [
            { years: 3, rate: 0.4 },
            { years: 5, rate: 0.17 },
            { years: 10, rate: 0.12 },
          ],
        },
        rules,
        '2026-11-14',
      ),
    ).value;
    expect(v.sensitivity.map((c) => [c.periodYears, c.years])).toEqual([
      [3, 3],
      [3, 5],
      [3, 10],
      [5, 3],
      [5, 5],
      [5, 10],
      [10, 3],
      [10, 5],
      [10, 10],
    ]);
    expect(v.sensitivity.find((c) => c.periodYears === 5 && c.years === 5)!.g).toBeCloseTo(
      v.g!,
      12,
    );
  });
});

// ── 모델: 고른 비교 기준 → 데이터 ─────────────────────────────

const withOpp = (o: AnalysisSections['opportunity']): AnalysisSections => ({
  ...emptySections(),
  opportunity: o,
});

describe('B-4·B-5 비교 기준 풀기', () => {
  it('지수: indices.json cagr·mdd, 이름 "KOSPI 5년 기준"', () => {
    const r = resolveBenchmark(
      withOpp({ benchmark: { kind: 'index', series: 'kospi', years: 5 } }),
      null,
      INDICES,
    );
    const k = INDICES.series.kospi;
    expect(r.benchmark).toEqual({
      kind: 'index',
      series: 'kospi',
      years: 5,
      rate: k.status === 'ok' ? k.cagr['5'] : NaN,
      mdd: k.status === 'ok' ? k.mdd['5'] : NaN,
    });
    expect(r.shortName).toBe('KOSPI 5년 기준');
    expect(r.indexSensitivity.map((x) => x.years)).toEqual([3, 5, 10]);
  });
  it('S&P500은 자료 출처 확인 중이라 null + 사유', () => {
    const r = resolveBenchmark(
      withOpp({ benchmark: { kind: 'index', series: 'sp500_krw', years: 5 } }),
      null,
      INDICES,
    );
    expect(r.benchmark).toBeNull();
    expect(r.missing).toBe('S&P500(원화 환산): 자료 출처 확인 중');
  });
  it('기본은 예금(ECOS), 이름 "예금 기준"', () => {
    expect(benchmarkShortName({ kind: 'deposit', source: 'ecos' })).toBe('예금 기준');
    const r = resolveBenchmark(withOpp({ manualRatePct: 3 }), null, null);
    expect(r.choice).toEqual({ kind: 'deposit', source: 'ecos' });
  });
  it('기간 범위 문장(최저·최고와 구간)', () => {
    const k = INDICES.series.kospi;
    if (k.status !== 'ok') throw new Error('kospi');
    expect(rollingRangeLine(k)).toMatch(
      /^지난 \d+년 동안 5년 연평균은 최저 [+−]?\d+\.\d{2}%\(\d{4}\.\d{2}~\d{4}\.\d{2}\)에서 최고 [+−]?\d+\.\d{2}%\(\d{4}\.\d{2}~\d{4}\.\d{2}\)까지 달랐어요\.$/,
    );
    expect(signedPct(-0.0298)).toBe('−2.98%');
    expect(signedPct(0.1738)).toBe('+17.38%');
  });
});

describe('B-5 store v5 → v6', () => {
  it('rateSource → benchmark {kind: deposit}(옛 1·2금융권 키도), 최근 분석 스냅샷도', () => {
    expect(
      migrateSectionsV5({ opportunity: { rateSource: 'finlife_median', holdYears: 3 } })
        .opportunity,
    ).toEqual({
      benchmark: { kind: 'deposit', source: 'finlife_median_bank' },
      depositSource: 'finlife_median_bank',
      holdYears: 3,
    });
    const v5 = {
      ...emptySections(),
      opportunity: { rateSource: 'manual', manualRatePct: 3.1 },
      favorites: [],
      recent: [
        {
          id: 'a',
          label: 'x',
          savedAt: 1,
          sections: { ...emptySections(), opportunity: { rateSource: 'ecos' } },
        },
      ],
    };
    const s = migrateAnalysisState(v5, 5) as unknown as AnalysisSections & {
      recent: { sections: AnalysisSections }[];
    };
    expect(s.opportunity).toEqual({
      benchmark: { kind: 'deposit', source: 'manual' },
      depositSource: 'manual',
      manualRatePct: 3.1,
    });
    expect(s.recent[0]!.sections.opportunity).toEqual({
      benchmark: { kind: 'deposit', source: 'ecos' },
      depositSource: 'ecos',
    });
    expect('rateSource' in s.opportunity).toBe(false);
    // v4에서도 v6까지
    const v4 = migrateAnalysisState(
      { ...emptySections(), opportunity: { rateSource: 'ecos' } },
      4,
    ) as unknown as AnalysisSections & { favorites: unknown[] };
    expect(v4.opportunity.benchmark).toEqual({ kind: 'deposit', source: 'ecos' });
    expect(v4.favorites).toEqual([]);
  });
});

// ── A-1·A-2 P15 마무리 ─────────────────────────────────────────

const plan = ok(fundingPlan(EXAMPLE_INPUT, rules, EXAMPLE_AS_OF)).value;
const mixBase: FundingMixInput = {
  price: 40_000,
  priceBasis: 's06',
  assets: 12_000,
  income: 5_500,
  existingAnnualDebtPayment: plan.existing.value.totalRaw,
  products: {
    mortgage: {
      label: '주택담보대출',
      rate: 0.045,
      termMonths: 360,
      repay: 'annuity',
      tier: 1,
      stressRate: plan.mortgage!.value.stressRate,
      repayNote: mortgageRepayNote({ repay_type: '분할상환방식' } as MortgageProduct),
    },
  },
  limits: { mortgageMax: plan.mortgageMan, creditMax: 0 },
  holdingYears: 5,
  opportunity: {
    depositRatePre: 0.03,
    depositRateLabel: '테스트',
    use: 'live',
    depositReceivedMan: 0,
    rentMonthlyMan: null,
    holdingTaxAnnualMan: null,
    otherCostAnnualMan: null,
    defaultsUsed: [],
  },
};
const mixOf = (p: Partial<FundingMixInput>) =>
  ok(fundingMix({ ...mixBase, ...p }, rules, EXAMPLE_AS_OF));

describe('A-1 조건 만족 행이 없을 때 안내', () => {
  it('한 조건만 전혀 만족 못함: 비상금 — 가장 가까운 행(최대 대출)도 모자람, 월 상환은 일부 행만', () => {
    // 보유 1억 2,000만 · 4억 → 최대 대출 1억 5,600만으로도 1억 2,400만 부족 → 비상금 1,800만은 어느 행도 못 맞춤
    const v = mixOf({
      conditions: { maxMonthlyPayment: 50, livingCostMonthly: 300, bufferMonths: 6 },
    }).value;
    expect(v.rows.some((r) => r.meetsAll)).toBe(false);
    const last = v.rows.length - 1;
    expect(v.nearest!.buffer).toEqual({ met: 'none', rowIndex: last, gap: 1_800 + 12_400 });
    expect(v.nearest!.payment!.met).toBe('some');
    expect(v.rows[v.nearest!.payment!.rowIndex]!.loanTotal).toBe(9_000);
    expect(nearestLines(v, 50)).toEqual([
      '월 상환 50만 원 조건: 대출 9천만 원 이하 행이 만족해요',
      '비상금 1,800만 원 조건: 가장 가까운 행(대출 1억 5,600만 원)도 1억 4,200만 원 모자라요',
    ]);
  });
  it('둘 다 맞출 수 없음(각각은 일부 행만): 두 줄', () => {
    const v = mixOf({
      assets: 40_000,
      conditions: { maxMonthlyPayment: 50, livingCostMonthly: 2_000, bufferMonths: 6 },
    }).value;
    expect(v.rows.some((r) => r.meetsAll)).toBe(false);
    expect(v.nearest!.payment!.met).toBe('some');
    expect(v.nearest!.buffer!.met).toBe('some');
    expect(v.rows[v.nearest!.buffer!.rowIndex]!.loanTotal).toBe(12_000);
    expect(nearestLines(v, 50)).toEqual([
      '월 상환 50만 원 조건: 대출 9천만 원 이하 행이 만족해요',
      '비상금 1억 2,000만 원 조건: 대출 1억 2천만 원 이상 행이 만족해요',
    ]);
  });
  it('월 상환이 어느 행도 못 맞추면 "가장 가까운 행도 n 넘어요", 모두 만족하면 "모든 행이 만족해요"', () => {
    const row = (loanTotal: number, monthlyPayment: number, payOk: boolean): MixRow =>
      ({
        loanTotal,
        monthlyPayment,
        cashLeft: 0,
        shortfall: 0,
        meets: { payment: payOk, buffer: false },
        meetsAll: false,
      }) as MixRow;
    const n = nearestRows([row(1000, 60, false), row(2000, 70, false)], 50, 100)!;
    expect(n.payment).toEqual({ met: 'none', rowIndex: 0, gap: 10 });
    const v = {
      rows: [row(1000, 60, false), row(2000, 70, false)],
      nearest: n,
      buffer: 100,
    } as never;
    expect(nearestLines(v, 50)[0]).toBe(
      '월 상환 50만 원 조건: 가장 가까운 행(대출 1천만 원)도 10만 원 넘어요',
    );
    const all = nearestRows([row(1000, 10, true)], 50, null)!;
    expect(all.payment).toEqual({ met: 'all', rowIndex: 0, gap: 0 });
    expect(
      nearestLines({ rows: [row(1000, 10, true)], nearest: all, buffer: null } as never, 50),
    ).toEqual(['월 상환 50만 원 조건: 모든 행이 만족해요']);
  });
  it('하나라도 모두 만족하는 행이 있으면 안내 없음, 조건을 넣지 않아도 없음', () => {
    expect(mixOf({ conditions: { maxMonthlyPayment: 50 } }).value.nearest).toBeNull();
    expect(mixOf({}).value.nearest).toBeNull();
  });
  it('안내 문구에 판단 표시가 없다', () => {
    const v = mixOf({
      conditions: { maxMonthlyPayment: 50, livingCostMonthly: 300, bufferMonths: 6 },
    }).value;
    expect(nearestLines(v, 50).flatMap((l) => forbiddenIn(l))).toEqual([]);
  });
});

describe('A-2 상환 방식 가정 표시', () => {
  it('공시 분할상환방식 → 원리금균등 + 구분하지 않는다는 문장, 만기일시·마이너스통장 → 만기일시', () => {
    expect(mortgageRepayNote({ repay_type: '분할상환방식' } as MortgageProduct)).toBe(
      "공시 '분할상환방식'은 원리금균등으로 계산했어요. 공시가 원리금균등·원금균등을 구분하지 않아요.",
    );
    expect(mortgageRepayNote({ repay_type: '만기일시상환방식' } as MortgageProduct)).toMatch(
      /만기일시상환/,
    );
    expect(creditRepayNote({ credit_type: 'overdraft' } as CreditProduct)).toMatch(
      /^마이너스통장은 만기일시상환/,
    );
    expect(mortgageRepayNote(null)).toBe('상품을 고르지 않아 원리금균등으로 계산했어요');
  });
  it('도우미 trace에 상환 방식 한 줄', () => {
    const r = mixOf({});
    expect(r.trace.assumptions.find((a) => a.key === 'mix_repay_mortgage')!.value).toMatch(
      /원리금균등으로 계산했어요\. 공시가 원리금균등·원금균등을 구분하지 않아요/,
    );
  });
  it('도우미 지수 기준: 대출 0 행 g = 지수 연평균, 근거에 비교 기준', () => {
    const r = mixOf({
      opportunity: {
        ...mixBase.opportunity!,
        benchmark: { kind: 'index', series: 'kospi', years: 5, rate: 0.1, mdd: 0.3 },
        benchmarkName: 'KOSPI 5년 기준',
      },
    });
    expect(r.value.rows[0]!.requiredGrowth).toBeCloseTo(0.1, 12);
    expect(r.trace.assumptions.find((a) => a.key === 'mix_benchmark')!.value).toMatch(
      /^KOSPI 5년 기준/,
    );
  });
});

describe('B-7 금지어', () => {
  it("'우량주'·'수익 보장'·'더 낫다'가 목록에 있다", () => {
    expect(FORBIDDEN_WORDS).toEqual(expect.arrayContaining(['우량주', '수익 보장', '더 낫다']));
    expect(forbiddenIn('KOSPI가 더 낫다')).toEqual(['더 낫다']);
  });
});

export type { EcosRow, IndicesFile };
