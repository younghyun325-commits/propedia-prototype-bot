/**
 * P8 A: 선택 기록(덧붙이기·같은 기준월 덮어쓰기), floor_caution(검증 구간만, 문턱 경계),
 * finlife 은행권 필터, S11 부족액 문구, 자기자본 구성 근거.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  appendSelectionLog,
  floorCautionFrom,
  selectAndCalibrate,
  selectionReason,
  type SelectionLogEntry,
  type ValidationRow,
} from '../scripts/estimate/select';
import type { BuildInput } from '../scripts/estimate/build';
import type { SaleTrade } from '../scripts/estimate/comps';
import { deposit12mRates, depositBlock } from '../scripts/deposit-rates';
import { EstimatesFileSchema } from '../src/data/estimates';
import type { DepositProduct, RatesFile } from '../src/data/types';
import { CONFIG_CANDIDATES } from '../src/engine/estimate';
import { opportunityCost } from '../src/engine/opportunity';
import { isPending } from '../src/engine/types';
import { floorCautionNote, FLOOR_CAUTION_MAPE, FLOOR_CAUTION_MIN_N } from '../src/lib/estimateView';
import { shortfallAssumptionNote } from '../src/lib/opportunityModel';
import { RulesFileSchema } from '../src/data/types';

const ROOT = path.resolve(__dirname, '..');
const readJson = (p: string): unknown => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

// ── A-1 선택 기록 ────────────────────────────────────────────

const entry = (
  base_month: string,
  chosen = 'x',
  run_at = '2026-11-15T00:00:00Z',
): SelectionLogEntry => ({
  run_at,
  base_month,
  windows: { train_end: '2026-04', validation: ['2026-05'], evaluation: ['2026-08'] },
  scores: { a: 0.05 },
  chosen,
  reason: 'r',
});

describe('A-1 설정 선택 기록', () => {
  it('새 기준월이면 덧붙이고, 같은 기준월이면 마지막 항목을 바꾼다', () => {
    const a = appendSelectionLog([], entry('2026-10', 'A'));
    expect(a).toHaveLength(1);
    const b = appendSelectionLog(a, entry('2026-10', 'B', '2026-11-16T00:00:00Z'));
    expect(b).toHaveLength(1);
    expect(b[0]!.chosen).toBe('B');
    expect(b[0]!.run_at).toBe('2026-11-16T00:00:00Z');
    const c = appendSelectionLog(b, entry('2026-11', 'C'));
    expect(c.map((x) => x.base_month)).toEqual(['2026-10', '2026-11']);
    // 입력 배열은 바꾸지 않는다
    expect(a[0]!.chosen).toBe('A');
  });

  it('선택 이유: 가장 낮은 값을 고르면 그 값, 0.2%p 안이라 단순한 쪽을 고르면 규칙 문장', () => {
    const rows = (xs: (number | null)[]): ValidationRow[] =>
      xs.map((s, i) => ({
        config: CONFIG_CANDIDATES[i]!,
        n: 10,
        no_estimate: 0,
        median_abs_error: s,
      }));
    expect(selectionReason(rows([0.05, 0.06, 0.07, 0.08, 0.09, 0.1]), 0)).toMatch(/가장 낮음/);
    expect(selectionReason(rows([0.0622, 0.0598, 0.0562, 0.0615, 0.0583, 0.0545]), 2)).toMatch(
      /0\.2%p 안이라 더 단순한 설정/,
    );
  });

  it('evals/estimate_selection_log.json: 형식과 기준월 중복 없음', () => {
    const log = readJson('evals/estimate_selection_log.json') as SelectionLogEntry[];
    expect(log.length).toBeGreaterThan(0);
    const last = log.at(-1)!;
    expect(Object.keys(last).sort()).toEqual(
      ['base_month', 'chosen', 'reason', 'run_at', 'scores', 'windows'].sort(),
    );
    expect(Object.keys(last.scores)).toHaveLength(6);
    expect(new Set(log.map((x) => x.base_month)).size).toBe(log.length);
  });
});

// ── A-2 floor_caution ────────────────────────────────────────

let seq = 0;
function trade(p: Partial<SaleTrade> & { month: string }): SaleTrade {
  seq++;
  return {
    trade_id: `p8t${seq}`,
    complex_id: 'kapt:A',
    bjd_code: '1168010600',
    area_m2: 84.9,
    floor: 10,
    price_man: 200000,
    contract_date: `${p.month}-15`,
    deal_type: '중개거래',
    cancelled: false,
    ...p,
  };
}

/** 2025-07 ~ 2026-06(12개월). 확정월 2026-06 → 검증 2026-01~03, 최종 평가 2026-04~06 */
function yearInput(): BuildInput {
  const months: string[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(2025, 6 + i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  const out: SaleTrade[] = [];
  months.forEach((m, i) => {
    for (let k = 0; k < 16; k++) {
      out.push(
        trade({
          month: m,
          floor: 1 + (k % 15),
          price_man: Math.round(200000 * 1.005 ** i * (1 + (k % 4) * 0.02)),
        }),
      );
      out.push(
        trade({
          month: m,
          complex_id: 'kapt:B',
          area_m2: 59.9,
          floor: 2 + (k % 10),
          price_man: Math.round(140000 * 1.005 ** i * (1 + (k % 5) * 0.03)),
        }),
      );
    }
  });
  return {
    complexes: [
      {
        complex_id: 'kapt:A',
        bjd_code: '1168010600',
        dong_name: '대치동',
        build_year: 2000,
        approved_on: null,
        top_floor: 15,
      },
      {
        complex_id: 'kapt:B',
        bjd_code: '1168010600',
        dong_name: '대치동',
        build_year: 2002,
        approved_on: null,
      },
    ],
    trades: out,
    presale: [],
    official: null,
    realization: null,
  };
}

describe('A-2 floor_caution', () => {
  it('층 구간별 중앙 절대오차율, 층을 모르는 거래는 빼고 건수 0이면 null', () => {
    const fc = floorCautionFrom([
      { e: 0.1, floorBand: 'F1' },
      { e: -0.3, floorBand: 'F1' },
      { e: 0.2, floorBand: 'F1' },
      { e: 0.05, floorBand: 'F4' },
      { e: 0.9, floorBand: 'unknown' },
    ]);
    expect(fc.F1).toEqual({ mape: 0.2, n: 3 });
    expect(fc.F4).toEqual({ mape: 0.05, n: 1 });
    expect(fc.F2).toBeNull();
  });

  it('최종 평가 구간 거래를 바꿔도 floor_caution은 같다(검증 구간만 씀)', () => {
    const base = yearInput();
    const a = selectAndCalibrate(base, '2026-06');
    expect(a.periods.validation).toEqual(['2026-01', '2026-02', '2026-03']);
    const poisoned = {
      ...base,
      trades: base.trades.map((t) =>
        t.contract_date >= '2026-04' ? { ...t, price_man: t.price_man * 7 } : t,
      ),
    };
    const b = selectAndCalibrate(poisoned, '2026-06');
    expect(b.floor_caution).toEqual(a.floor_caution);
    expect(Object.values(a.floor_caution).some((c) => c !== null)).toBe(true);
  });

  it('estimates.json floor_caution은 백테스트 최종 평가 구간 층 오차와 다르다(검증 구간 값)', () => {
    const est = EstimatesFileSchema.parse(readJson('public/data/gangnam/estimates.json'));
    const bt = readJson('evals/price_backtest.json') as {
      by_official: {
        off: { rolling: { by_floor: Record<string, { n: number; median_abs_error: number }> } };
      };
    };
    const evalF1 = bt.by_official.off.rolling.by_floor.F1!;
    expect(est.floor_caution?.F1).toBeTruthy();
    expect([est.floor_caution!.F1!.n, est.floor_caution!.F1!.mape]).not.toEqual([
      evalF1.n,
      evalF1.median_abs_error,
    ]);
  });

  const est = (F1: { mape: number; n: number } | null) => ({
    floor_caution: { F1, F2: null, F3: null, F4: null, F5: null },
  });
  it('화면 문턱: 오차 10% 초과 그리고 n ≥ 10일 때만', () => {
    expect(FLOOR_CAUTION_MAPE).toBe(0.1);
    expect(FLOOR_CAUTION_MIN_N).toBe(10);
    expect(floorCautionNote(1, 20, est({ mape: 0.1, n: 30 }))).toBeNull(); // 10% 정확히: 넘지 않음
    expect(floorCautionNote(1, 20, est({ mape: 0.1001, n: 10 }))).toBe(
      '이 층 구간은 검증 기간 오차가 10.0%로 컸어요',
    );
    expect(floorCautionNote(1, 20, est({ mape: 0.159, n: 9 }))).toBeNull(); // n 9
    expect(floorCautionNote(null, 20, est({ mape: 0.5, n: 50 }))).toBeNull(); // 층 입력 없음
    expect(floorCautionNote(10, 20, est({ mape: 0.5, n: 50 }))).toBeNull(); // F4(중간층)는 F1 값과 무관
    expect(floorCautionNote(1, 20, { floor_caution: null })).toBeNull();
  });
});

// ── A-3 finlife 은행권 ───────────────────────────────────────

describe('A-3 은행 정기예금(권역 020000)만', () => {
  const dp = (id: string, tier: 1 | 2, rate: number): DepositProduct => ({
    product_id: id,
    bank: 'b',
    tier,
    name: 'n',
    disclosed_month: '2026-10',
    join_way: '인터넷',
    kind: 'deposit',
    max_amount_man: null,
    term_months: 12,
    rate_base: rate,
    rate_max: null,
  });
  it('저축은행(tier 2)은 계산에 넣지 않는다', () => {
    const products = [dp('1-A-S-12', 1, 3.0), dp('2-B-S-12', 1, 3.2), dp('9-Z-S-12', 2, 9.9)];
    expect(deposit12mRates(products).sort()).toEqual([3.0, 3.2]);
    const rates = readJson('public/data/rates.json') as RatesFile;
    const b = depositBlock(rates, { generated_at: '2026-11-14T00:00:00Z', products });
    expect(b.finlife_12m_bank).toMatchObject({ median: 3.1, top5_median: 3.1, n: 2 });
    expect(b.finlife_12m_bank!.basis).toMatch(/은행권/);
  });
  it('rates.json에는 은행권 값(_bank)만 있다', () => {
    const rates = readJson('public/data/rates.json') as RatesFile;
    expect(rates.deposit).toHaveProperty('finlife_12m_bank');
    expect(rates.deposit).not.toHaveProperty('finlife_12m');
  });
});

// ── A-4 S11 부족액 ───────────────────────────────────────────

describe('A-4 부족액 가정 문구와 자기자본 구성 근거', () => {
  it('부족액 0이면 문구 없음, 있으면 금액 일치', () => {
    expect(shortfallAssumptionNote(0)).toBeNull();
    expect(shortfallAssumptionNote(12900)).toBe(
      '부족한 1억 2,900만 원은 따로 마련한다고 가정했어요(자기자본에 포함)',
    );
    expect(shortfallAssumptionNote(12000)).toBe(
      '부족한 1억 2천만 원은 따로 마련한다고 가정했어요(자기자본에 포함)',
    );
  });

  it('근거에 보유 자산·부족액·받은 보증금 차감을 한 줄씩', () => {
    const rules = RulesFileSchema.parse(readJson('public/data/rules.json')).rules;
    const r = opportunityCost(
      {
        priceMan: 40000,
        loans: [],
        years: 5,
        depositRatePre: 0.03,
        holdingTaxAnnualMan: null,
        otherCostAnnualMan: null,
        use: 'jeonse',
        depositReceivedMan: 10000,
        rentMonthlyMan: null,
        shortfallMan: 12900,
      },
      rules,
      '2026-11-15',
    );
    if (isPending(r)) throw new Error('pending');
    const a = Object.fromEntries(r.trace.assumptions.map((x) => [x.key, x.value]));
    expect(a.equity_own).toBe('2억 7,100만');
    expect(a.equity_shortfall).toBe('1억 2,900만');
    expect(a.equity_net_of_deposit).toBe('4억 − 1억 = 3억');
  });
});
