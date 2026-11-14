/** P6 B-2~B-4 비교 사례·방법 선택·범위·신뢰도·단위 추정·백테스트 누수 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { prepareComps, type SaleTrade } from '../scripts/estimate/comps';
import {
  buildEstimates,
  checkOutputs,
  toFiles,
  type BuildInput,
  type LoadedInputs,
} from '../scripts/estimate/build';
import { runBacktest } from '../scripts/estimate/backtest';
import {
  PARAMS,
  applyCrossCheck,
  baseGrade,
  estimateUnit,
  isNoEstimate,
  makeOfficialLookup,
  selectMethod,
  type MethodInput,
  type PreparedComp,
} from '../src/engine/estimate';
import type { EstimatesFile, OfficialSummaryRow } from '../src/data/estimates';

let seq = 0;
function trade(p: Partial<SaleTrade> & { month?: string } = {}): SaleTrade {
  seq++;
  const month = p.month ?? '2026-06';
  return {
    trade_id: `t${seq}`,
    complex_id: 'kapt:A',
    bjd_code: '1168010600',
    area_m2: 84.9,
    floor: 10,
    price_man: 200000,
    contract_date: `${month}-15`,
    deal_type: '중개거래',
    cancelled: false,
    ...p,
  };
}

const comp = (p: Partial<PreparedComp> = {}): PreparedComp => ({
  trade_id: `c${++seq}`,
  complex_id: 'kapt:A',
  contract_date: '2026-06-01',
  month: '2026-06',
  area_m2: 84,
  floor: 10,
  price_man: 100000,
  adj_price_man: 100000,
  adj_per_m2: 100000 / 84,
  r: null,
  ...p,
});

const baseMI = (p: Partial<MethodInput> = {}): MethodInput => ({
  officialConfirmed: false,
  bTarget: null,
  targetArea: 84,
  realization: null,
  same12: [],
  sameComplexR12: [],
  dongR12: [],
  same36: [],
  ...p,
});

describe('B-2 비교 사례', () => {
  const tau = () => 1;
  it('직거래·분양권·해제는 사례에서 빼고 사유를 남긴다', () => {
    const { comps, excluded } = prepareComps(
      [
        trade(),
        trade({ deal_type: '직거래' }),
        trade({ cancelled: true }),
        trade({ trade_kind: 'occupancy_right' }),
        trade({ trade_kind: 'presale_right' }),
      ],
      tau,
      null,
    );
    expect(comps).toHaveLength(1);
    expect(excluded.map((e) => e.reason).sort()).toEqual([
      'cancelled',
      'direct_deal',
      'not_sale',
      'not_sale',
    ]);
  });

  it('셀 중앙값 대비 ±35% 밖은 이상치로 뺀다(경계 안은 남김)', () => {
    const t = [
      trade(),
      trade(),
      trade(),
      trade({ price_man: 200000 * 1.34 }),
      trade({ price_man: 200000 * 1.36 }),
      trade({ price_man: 200000 * 0.6 }),
    ];
    const { comps, excluded } = prepareComps(t, tau, null);
    expect(comps).toHaveLength(4);
    const out = excluded.filter((e) => e.reason === 'outlier');
    expect(out).toHaveLength(2);
    expect(out[0]!.detail).toMatch(/셀 중앙값 대비/);
  });

  it('시점 보정가 = 가격 × τ(계약월)', () => {
    const { comps } = prepareComps(
      [trade({ month: '2026-01' })],
      (m) => (m === '2026-01' ? 1.1 : 1),
      null,
    );
    expect(comps[0]!.adj_price_man).toBeCloseTo(220000);
  });

  it('B_j: 같은 층 → ±2층 → 없음', () => {
    const rows: OfficialSummaryRow[] = [
      { complex_id: 'kapt:A', area_bucket_m2: 84, floor: 10, units: 4, median_price_man: 140000 },
      { complex_id: 'kapt:A', area_bucket_m2: 84, floor: 12, units: 4, median_price_man: 150000 },
    ];
    const L = makeOfficialLookup(rows);
    expect(L.unit('kapt:A', 84.9, 10)).toEqual({ b: 140000, basis: 'floor' });
    expect(L.unit('kapt:A', 84.9, 13)).toEqual({ b: 150000, basis: 'floor_pm2' });
    expect(L.unit('kapt:A', 84.9, 20)).toBeNull();
    expect(L.unit('kapt:A', 59.9, 10)).toBeNull();
    const { comps } = prepareComps([trade({ floor: 11 })], tau, L);
    expect(comps[0]!.r).toBeCloseTo(200000 / 145000);
  });
});

describe('B-3 방법 선택(조건 경계)', () => {
  it('M1b-same: 공시가격 확정 + 같은 단지 r 3건 이상(2건이면 다음 방법)', () => {
    const r3 = [1.4, 1.5, 1.6].map((r) => comp({ r }));
    expect(
      selectMethod(baseMI({ officialConfirmed: true, bTarget: 100000, sameComplexR12: r3 }))!
        .method,
    ).toBe('M1b-same');
    expect(
      selectMethod(
        baseMI({ officialConfirmed: true, bTarget: 100000, sameComplexR12: r3.slice(0, 2) }),
      ),
    ).toBeNull();
  });
  it('M1a-same: 같은 단지·평형대 최근 12개월 3건 이상(2건이면 다음)', () => {
    const c3 = [comp(), comp(), comp()];
    expect(selectMethod(baseMI({ same12: c3, same36: c3 }))!.method).toBe('M1a-same');
    expect(selectMethod(baseMI({ same12: c3.slice(0, 2), same36: c3.slice(0, 2) }))).toBeNull();
  });
  it('M1b-dong: 같은 동 r 5건 이상(4건이면 다음)', () => {
    const d5 = [1.3, 1.4, 1.5, 1.6, 1.7].map((r) => comp({ r, complex_id: 'kapt:B' }));
    const x = (d: PreparedComp[]) =>
      baseMI({ officialConfirmed: true, bTarget: 100000, dongR12: d });
    expect(selectMethod(x(d5))!.method).toBe('M1b-dong');
    expect(selectMethod(x(d5.slice(0, 4)))).toBeNull();
  });
  it('M1a-ext: 같은 단지·평형대 36개월 3건 이상', () => {
    const c3 = [comp({ month: '2024-01' }), comp({ month: '2024-02' }), comp({ month: '2024-03' })];
    expect(selectMethod(baseMI({ same36: c3 }))!.method).toBe('M1a-ext');
  });
  it('M2만 있는 경우: B ÷ 현실화율, 범위 ±15%', () => {
    const r = selectMethod(baseMI({ officialConfirmed: true, bTarget: 69000, realization: 0.69 }))!;
    expect(r.method).toBe('M2');
    expect(r.mid).toBeCloseTo(100000);
    expect(r.low).toBeCloseTo(85000);
    expect(r.high).toBeCloseTo(115000);
    expect(r.rangeBasis).toBe('fixed_pm15');
  });
  it('공시가격 미확정이면 M1b·M2를 쓰지 않는다', () => {
    const r3 = [1.4, 1.5, 1.6].map((r) => comp({ r }));
    expect(
      selectMethod(
        baseMI({
          officialConfirmed: false,
          bTarget: 100000,
          realization: 0.69,
          sameComplexR12: r3,
        }),
      ),
    ).toBeNull();
  });
  it('추정 없음', () => {
    expect(selectMethod(baseMI())).toBeNull();
  });
});

describe('B-3 범위·신뢰도', () => {
  it('A/B/C 경계', () => {
    // P6.1: 범위 폭이 아니라 사례 분산(dispersion)으로 매긴다
    expect(baseGrade('M1a-same', 5, 0.1)).toBe('A'); // 분산 10%
    expect(baseGrade('M1a-same', 4, 0.1)).toBe('B'); // 5건 미만
    expect(baseGrade('M1a-same', 5, 0.11)).toBe('B'); // 분산 11%
    expect(baseGrade('M1b-dong', 9, 0.02)).toBe('B'); // A는 같은 단지만
    expect(baseGrade('M1a-same', 3, 0.2)).toBe('B'); // 분산 20%
    expect(baseGrade('M1a-same', 3, 0.21)).toBe('C');
    expect(baseGrade('M1a-same', 2, 0.02)).toBe('C');
    expect(baseGrade('M1a-ext', 9, 0.02)).toBe('C');
    expect(baseGrade('M2', 0, null)).toBe('C');
  });
  it('교차검증 30% 초과면 한 등급 내림, C는 그대로', () => {
    expect(applyCrossCheck('A', 0.31)).toEqual({ grade: 'B', downgraded: true });
    expect(applyCrossCheck('B', -0.35)).toEqual({ grade: 'C', downgraded: true });
    expect(applyCrossCheck('C', 0.5)).toEqual({ grade: 'C', downgraded: false });
    expect(applyCrossCheck('A', 0.3)).toEqual({ grade: 'A', downgraded: false });
    expect(applyCrossCheck('A', null)).toEqual({ grade: 'A', downgraded: false });
  });
  it('직접 비교 범위는 대상 면적 × ㎡당 보정가 25%·75% 분위', () => {
    const pm = [1000, 1100, 1200, 1300, 1400];
    const r = selectMethod(
      baseMI({ targetArea: 80, same12: pm.map((p) => comp({ adj_per_m2: p })) }),
    )!;
    expect(r.mid).toBeCloseTo(80 * 1200);
    expect(r.low).toBeCloseTo(80 * 1100);
    expect(r.high).toBeCloseTo(80 * 1300);
  });
});

// ── 작은 데이터로 build·estimateUnit·백테스트 ─────────────────

const COMPLEXES: BuildInput['complexes'] = [
  {
    complex_id: 'kapt:A',
    bjd_code: '1168010600',
    dong_name: '대치동',
    build_year: 2000,
    approved_on: null,
  },
  {
    complex_id: 'kapt:B',
    bjd_code: '1168010600',
    dong_name: '대치동',
    build_year: 2002,
    approved_on: null,
  },
  {
    complex_id: 'kapt:E',
    bjd_code: '1168010600',
    dong_name: '대치동',
    build_year: 2002,
    approved_on: null,
  },
];

function market(): SaleTrade[] {
  const out: SaleTrade[] = [];
  const months = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'];
  months.forEach((m, i) => {
    for (let k = 0; k < 16; k++) {
      out.push(
        trade({
          month: m,
          complex_id: 'kapt:A',
          price_man: Math.round(200000 * 1.01 ** i * (1 + (k % 3) * 0.01)),
        }),
      );
      out.push(
        trade({
          month: m,
          complex_id: 'kapt:B',
          area_m2: 59.9,
          price_man: Math.round(140000 * 1.01 ** i),
        }),
      );
    }
  });
  out.push(
    trade({ month: '2026-06', complex_id: 'kapt:E', price_man: 150000, deal_type: '직거래' }),
  );
  return out;
}

const input = (p: Partial<BuildInput> = {}): BuildInput => ({
  complexes: COMPLEXES,
  trades: market(),
  presale: [
    {
      bjd_code: '1168010600',
      area_m2: 84,
      price_man: 252000,
      contract_date: '2026-05-01',
      cancelled: false,
    },
  ],
  official: null,
  realization: null,
  ...p,
});

const OFFICIAL = {
  base_year: 2026,
  by_bucket: [
    { complex_id: 'kapt:A', area_bucket_m2: 84, floor: 10, units: 10, median_price_man: 140000 },
    { complex_id: 'kapt:A', area_bucket_m2: 84, floor: 20, units: 10, median_price_man: 150000 },
  ],
  by_band: [
    {
      complex_id: 'kapt:A',
      area_band: '30' as const,
      units: 20,
      median_price_man: 145000,
      median_area_m2: 84.9,
    },
  ],
};

function asFile(r: NonNullable<ReturnType<typeof buildEstimates>>): EstimatesFile {
  return {
    generated_at: 'x',
    sources: [{ title: 't', url: 'https://www.data.go.kr/', fetched_at: 'x' }],
    base_month: r.index.base_month,
    official_status: r.official_status,
    official_base_year: null,
    realization: null,
    params: {},
    rows: r.rows,
  };
}

describe('buildEstimates', () => {
  it('공시가격 미확정: M1b·M2가 쓰이지 않고 official_status가 unconfirmed', () => {
    const r = buildEstimates(input())!;
    expect(r.official_status).toBe('unconfirmed');
    expect(
      r.rows.every(
        (x) =>
          x.primary_method !== 'M1b-same' &&
          x.primary_method !== 'M1b-dong' &&
          x.primary_method !== 'M2',
      ),
    ).toBe(true);
    expect(r.rows.every((x) => x.B_target_man === null && x.cross_check === null)).toBe(true);
    const a = r.rows.find((x) => x.complex_id === 'kapt:A')!;
    expect(a.primary_method).toBe('M1a-same');
    expect(a.mid_man! % 100).toBe(0); // 100만 원 단위
    expect(a.nearby_presale_per_m2).toBe(3000);
    const e = r.rows.find((x) => x.complex_id === 'kapt:E')!; // 직거래뿐
    expect(e.mid_man).toBeNull();
    expect(e.excluded.direct_deal).toBe(1);
    expect(e.reasons[0]).toMatch(/^추정 없음/);
  });

  it('공시가격 확정: 같은 단지 배수법 + 교차검증', () => {
    const r = buildEstimates(input({ official: OFFICIAL, realization: 0.69 }))!;
    expect(r.official_status).toBe('confirmed');
    const a = r.rows.find((x) => x.complex_id === 'kapt:A')!;
    expect(a.primary_method).toBe('M1b-same');
    expect(a.B_target_man).toBe(145000);
    expect(a.cross_check!.m2_man).toBe(Math.round(145000 / 0.69 / 100) * 100);
    expect(a.comps[0]!.r).not.toBeNull();
  });

  it('estimateUnit: 공시가격 있을 때 B × 배수, 없을 때 ㎡당 × 면적, trace 포함', () => {
    const off = buildEstimates(input())!;
    const u = estimateUnit(
      { complexId: 'kapt:A', areaM2: 84.9, floor: 10 },
      { estimates: asFile(off), official: null },
    );
    expect(isNoEstimate(u)).toBe(false);
    if (isNoEstimate(u)) return;
    const row = off.rows.find((x) => x.complex_id === 'kapt:A')!;
    expect(u.value.basis).toBe('per_m2');
    expect(u.value.mid).toBe(Math.round((row.per_m2!.mid * 84.9) / 100) * 100);
    expect(u.trace.formula).toMatch(/㎡당 .* × 전용 84.9㎡/);
    expect(u.trace.assumptions.map((a) => a.key)).toEqual(
      expect.arrayContaining(['base_month', 'method', 'n_comps', 'grade']),
    );
    expect(u.trace.warnings.map((w) => w.code)).toContain('official_unconfirmed');

    const on = buildEstimates(input({ official: OFFICIAL, realization: 0.69 }))!;
    const file = { ...asFile(on), official_status: 'confirmed' as const };
    const u2 = estimateUnit(
      { complexId: 'kapt:A', areaM2: 84.9, floor: 20 },
      { estimates: file, official: OFFICIAL.by_bucket },
    );
    if (isNoEstimate(u2)) throw new Error('추정이 있어야 함');
    const rowOn = on.rows.find((x) => x.complex_id === 'kapt:A')!;
    expect(u2.value.basis).toBe('official_multiple');
    expect(u2.value.mid).toBe(Math.round((150000 * rowOn.r!.mid) / 100) * 100);
    expect(u2.trace.formula).toMatch(/공시가격 .*같은 층.* × 배수/);

    const none = estimateUnit(
      { complexId: 'kapt:E', areaM2: 84.9, floor: 3 },
      { estimates: asFile(off), official: null },
    );
    expect(isNoEstimate(none)).toBe(true);
  });

  it('결과물 검사: 쓰면 안 되는 말·동/호 필드를 막는다', () => {
    const r = buildEstimates(input())!;
    const loaded = {
      input: input(),
      sources: [{ title: 't', url: 'https://www.data.go.kr/', fetched_at: 'x' }],
      officialSources: [],
      realizationRule: null,
      officialReason: '',
    } as LoadedInputs;
    const files = toFiles(r, loaded, 'now');
    expect(checkOutputs(files)).toEqual([]);
    files.estimates.rows[0]!.reasons.push('적정가');
    expect(checkOutputs(files).join()).toMatch(/적정가/);
  });
});

describe('B-4 백테스트 누수', () => {
  it('학습 구간 밖 거래는 지수·추정에 들어가지 않는다', () => {
    const base = input();
    const cutoff = '2026-03';
    const a = buildEstimates({ ...base, cutoffMonth: cutoff })!;
    // 평가 구간 거래를 터무니없이 바꿔도 학습 결과는 같아야 한다
    const poisoned = base.trades.map((t) =>
      t.contract_date.slice(0, 7) > cutoff ? { ...t, price_man: t.price_man * 9 } : t,
    );
    const b = buildEstimates({ ...base, trades: poisoned, cutoffMonth: cutoff })!;
    expect(b.index).toEqual(a.index);
    expect(b.rows).toEqual(a.rows);
    expect(a.index.months.every((m) => m.month <= cutoff)).toBe(true);
  });

  it('runBacktest: 구간은 확정월 기준(검증 3개월 → 평가 3개월), 고른 설정으로 rolling 한 번', () => {
    const r = runBacktest(input(), { official: 'off', modes: ['rolling', 'ahead'] });
    expect(r.last_confirmed_month).toBe('2026-06');
    expect(r.periods.evaluation).toEqual(['2026-04', '2026-05', '2026-06']);
    expect(r.periods.validation).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(r.validation).toHaveLength(6);
    expect(r.rolling!.overall.n).toBeGreaterThan(0);
    expect(r.rolling!.cutoffs.map((c) => c.cutoff)).toEqual(['2026-03', '2026-04', '2026-05']);
    expect(r.ahead!.cutoffs.every((c) => c.cutoff === '2026-03')).toBe(true);
  });
});

describe('원칙: 공시가격 원자료', () => {
  it('public/data 어디에도 동·호 단위 공시가격 원자료가 없다', () => {
    const root = path.resolve(__dirname, '../public/data');
    const walk = (d: string): string[] =>
      fs
        .readdirSync(d, { withFileTypes: true })
        .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    for (const f of walk(root).filter((x) => x.endsWith('.json'))) {
      const text = fs.readFileSync(f, 'utf8');
      expect(/"ho"\s*:/.test(text), `${f}에 호 필드`).toBe(false);
      expect(/"price_won"\s*:/.test(text), `${f}에 원 단위 공시가격`).toBe(false);
      expect(/"building_pk"\s*:/.test(text), `${f}에 건축물대장 PK`).toBe(false);
    }
  });

  it('estimates.json: 미확정이면 official-summary.json이 없다', () => {
    const est = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '../public/data/gangnam/estimates.json'), 'utf8'),
    ) as EstimatesFile;
    const summary = path.resolve(__dirname, '../public/data/gangnam/official-summary.json');
    if (est.official_status === 'unconfirmed') expect(fs.existsSync(summary)).toBe(false);
    expect(PARAMS.OUTLIER_BAND).toBe(0.35);
  });
});
