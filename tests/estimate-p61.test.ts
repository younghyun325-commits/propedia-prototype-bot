/**
 * P6.1 추정 보정: 층 효과 복원, 가중 분위, 범위 보정, dispersion 등급, 설정 선택 규칙,
 * rolling 누수, r_scope 확장과 등급 상한, 금지어 허용 목록.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { computeIndex, type IndexTrade } from '../scripts/estimate/index';
import {
  buildEstimates,
  checkOutputs,
  toFiles,
  type BuildInput,
  type LoadedInputs,
} from '../scripts/estimate/build';
import { rollingEval } from '../scripts/estimate/select';
import type { SaleTrade } from '../scripts/estimate/comps';
import {
  CONFIG_CANDIDATES,
  PARAMS,
  backtestPeriods,
  calibrateRanges,
  calibratedRange,
  capGrade,
  chooseConfig,
  estimateUnit,
  floorBand,
  isNoEstimate,
  selectMethod,
  topFloorOf,
  type MethodInput,
  type PreparedComp,
} from '../src/engine/estimate';
import { halfLifeWeight, monthsBetween, quantile, weightedQuantile } from '../src/engine/stats';
import {
  FORBIDDEN_WORDS,
  PROPER_NOUN_FIELDS,
  forbiddenIn,
  scanDescriptionFields,
} from '../src/lib/wording';

// ── 층 효과 ───────────────────────────────────────────────────

describe('A-2 층 구간·층 효과', () => {
  it('층 구간: 1층 F1, 2~3층 F2, 상대층 0.4·0.8 경계는 위 구간', () => {
    expect(floorBand(1, 20)).toBe('F1');
    expect(floorBand(3, null)).toBe('F2');
    expect(floorBand(7, 20)).toBe('F3'); // 0.35
    expect(floorBand(8, 20)).toBe('F4'); // 0.4
    expect(floorBand(15, 20)).toBe('F4'); // 0.75
    expect(floorBand(16, 20)).toBe('F5'); // 0.8
    expect(floorBand(10, null)).toBeNull(); // 최고층 모름
  });

  it('최고층: K-apt → 거래 5건 이상 최대 층 → 없음', () => {
    expect(topFloorOf(25, [1, 2])).toEqual({ top: 25, basis: 'kapt' });
    expect(topFloorOf(0, [3, 9, 12, 4, 5])).toEqual({ top: 12, basis: 'trades' });
    expect(topFloorOf(null, [3, 9, 12, 4])).toEqual({ top: null, basis: 'none' });
  });

  it('합성 데이터(F1 −8%, F5 +3%)의 층 효과가 ±0.5%p 안으로 복원된다', () => {
    const months = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'];
    const target = { F1: Math.log(0.92), F2: 0, F3: 0, F4: 0, F5: Math.log(1.03) };
    const floors = [1, 2, 5, 10, 18]; // top 20 → F1 F2 F3 F4 F5
    const trades: IndexTrade[] = [];
    let k = 0;
    for (let c = 0; c < 30; c++) {
      months.forEach((m, mi) => {
        for (const f of floors) {
          const band = floorBand(f, 20)!;
          const noise = (((k++ * 7919) % 13) - 6) / 1000; // ±0.6% 결정적 잡음
          const y = Math.log(1500 + c * 20) + mi * 0.004 + target[band] + noise;
          trades.push({
            complex_id: `kapt:${c}`,
            area_m2: 84,
            price_man: Math.exp(y) * 84,
            month: m,
            floor_band: band,
          });
        }
      });
    }
    const idx = computeIndex(trades)!;
    expect(idx.converged).toBe(true);
    const pct = (e: number) => Math.exp(e) - 1;
    expect(Math.abs(pct(idx.floor_effects.F1) - -0.08)).toBeLessThan(0.005);
    expect(Math.abs(pct(idx.floor_effects.F5) - 0.03)).toBeLessThan(0.005);
    expect(idx.floor_effects.F4).toBe(0);
    expect(idx.floor_n.F1).toBe(30 * 6);
  });

  it('층 보정을 끄면 층 효과는 모두 0(같은 함수 경로)', () => {
    const t = ['2026-01', '2026-02'].flatMap((m) =>
      [1, 2, 3].map((i) => ({
        complex_id: 'kapt:A',
        area_m2: 84,
        price_man: 100000 + i,
        month: m,
      })),
    );
    const idx = computeIndex(t, { baseMonth: '2026-02' })!;
    expect(Object.values(idx.floor_effects).every((v) => v === 0)).toBe(true);
  });
});

// ── 가중 분위 ─────────────────────────────────────────────────

describe('A-3 가중 분위', () => {
  it('가중치가 모두 같으면 일반 분위(type 7)와 같다', () => {
    const xs = [5, 1, 9, 3, 7, 2];
    for (const q of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
      expect(
        weightedQuantile(
          xs.map((value) => ({ value, weight: 2 })),
          q,
        ),
      ).toBeCloseTo(quantile(xs, q), 10);
    }
  });
  it('반감기 경계: 경과 = 반감기면 0.5, 2배면 0.25, 가중 없음은 1', () => {
    expect(halfLifeWeight(6, 6)).toBe(0.5);
    expect(halfLifeWeight(12, 6)).toBe(0.25);
    expect(halfLifeWeight(12, 12)).toBe(0.5);
    expect(halfLifeWeight(0, 6)).toBe(1);
    expect(halfLifeWeight(-1, 6)).toBe(1); // 기준월 뒤 달은 1
    expect(halfLifeWeight(30, null)).toBe(1);
    expect(monthsBetween('2025-11', '2026-05')).toBe(6);
  });
  it('최근 가중이면 중앙값이 최근 사례 쪽으로 움직이지만 사례 수 조건은 실제 건수로 본다', () => {
    const comp = (month: string, pm: number): PreparedComp => ({
      trade_id: `${month}-${pm}`,
      complex_id: 'kapt:A',
      contract_date: `${month}-01`,
      month,
      area_m2: 84,
      floor: 10,
      price_man: pm * 84,
      adj_price_man: pm * 84,
      adj_per_m2: pm,
      r: null,
    });
    const same = [comp('2025-01', 1000), comp('2025-02', 1000), comp('2026-06', 1200)];
    const base: MethodInput = {
      officialConfirmed: false,
      bTarget: null,
      targetArea: 1,
      realization: null,
      same12: same,
      sameComplexR12: [],
      dongR12: [],
      same36: same,
      baseMonth: '2026-06',
    };
    const none = selectMethod({ ...base, halfLife: null })!;
    const w6 = selectMethod({ ...base, halfLife: 6 })!;
    expect(none.mid).toBeCloseTo(1000);
    expect(w6.mid).toBeGreaterThan(1050); // 최근(2026-06) 1200 쪽으로
    expect(w6.comps).toHaveLength(3); // 3건 = MIN_SAME
    expect(
      selectMethod({ ...base, same12: same.slice(0, 2), same36: same.slice(0, 2), halfLife: 6 }),
    ).toBeNull();
  });
});

// ── 범위 보정·등급 ────────────────────────────────────────────

describe('A-4 범위 보정과 dispersion 등급', () => {
  const W = { from: '2026-05', to: '2026-07' };
  it('40건 미만 등급은 바로 아래 등급과 합친다(C는 B와)', () => {
    const errs = [
      ...Array.from({ length: 50 }, (_, i) => ({ grade: 'A' as const, e: (i - 25) / 500 })),
      ...Array.from({ length: 30 }, (_, i) => ({ grade: 'B' as const, e: (i - 15) / 100 })),
      ...Array.from({ length: 12 }, (_, i) => ({ grade: 'C' as const, e: (i - 6) / 50 })),
    ];
    const cal = calibrateRanges(errs, W);
    expect(cal.by_grade.A!.merged_with).toBeNull();
    expect(cal.by_grade.A!.n).toBe(50);
    expect(cal.by_grade.B!.merged_with).toBe('C');
    expect(cal.by_grade.B!.n).toBe(42);
    expect(cal.by_grade.C!.merged_with).toBe('B');
    expect(cal.by_grade.C!.n).toBe(42);
    expect(cal.by_grade.A!.q10).toBeCloseTo(
      quantile(
        errs.slice(0, 50).map((x) => x.e),
        0.1,
      ),
      4,
    );
  });
  it('범위 = 중심 × exp(q10) ~ 중심 × exp(q90), 중심을 품도록 자른다', () => {
    const cal = {
      window: W,
      by_grade: {
        A: { q10: -0.1, q90: 0.08, n: 50, n_own: 50, merged_with: null },
        B: { q10: 0.02, q90: 0.2, n: 50, n_own: 50, merged_with: null },
        C: null,
      },
    };
    const a = calibratedRange(100000, 'A', cal)!;
    expect(a.low).toBeCloseTo(100000 * Math.exp(-0.1));
    expect(a.high).toBeCloseTo(100000 * Math.exp(0.08));
    expect(calibratedRange(100000, 'B', cal)!.low).toBe(100000);
    expect(calibratedRange(100000, 'C', cal)).toBeNull();
  });
  it('빌드 결과의 등급은 사례 분산(dispersion) 기준이고 범위는 보정값을 쓴다', () => {
    const cal = calibrateRanges(
      Array.from({ length: 120 }, (_, i) => ({
        grade: (['A', 'B', 'C'] as const)[i % 3]!,
        e: ((i % 40) - 20) / 200,
      })),
      W,
    );
    const r = buildEstimates({ ...smallInput(), calibration: cal })!;
    for (const row of r.rows.filter((x) => x.grade !== null)) {
      const d = row.dispersion!;
      if (row.grade === 'A') expect(d).toBeLessThanOrEqual(PARAMS.GRADE_A_MAX_DISPERSION);
      if (row.grade === 'C' && row.primary_method === 'M1a-same' && row.n_comps >= 3)
        expect(d).toBeGreaterThan(PARAMS.GRADE_B_MAX_DISPERSION);
      expect(row.range_basis).toBe('calibrated');
      const g = cal.by_grade[row.grade!]!;
      expect(row.high_man).toBe(
        Math.round((row.mid_man! * Math.exp(Math.max(0, g.q90))) / 100) * 100,
      );
    }
  });
});

// ── 선택 규칙 ─────────────────────────────────────────────────

describe('A-1 설정 선택', () => {
  it('구간: 확정월 2026-10 → 학습 ~2026-04, 검증 05~07, 평가 08~10', () => {
    expect(backtestPeriods('2026-10')).toEqual({
      trainEnd: '2026-04',
      validation: ['2026-05', '2026-06', '2026-07'],
      evaluation: ['2026-08', '2026-09', '2026-10'],
    });
  });
  it('가장 낮은 값과 0.2%p 이내면 더 단순한 쪽을 고른다', () => {
    expect(CONFIG_CANDIDATES[0]).toEqual({ floor: false, halfLife: null });
    // 6번째(켬·6개월)가 가장 낮지만 1번째(끔·없음)가 0.2%p 안
    expect(chooseConfig([0.061, 0.07, 0.07, 0.07, 0.07, 0.0591])).toBe(0);
    // 0.2%p 넘게 차이 나면 가장 낮은 것
    expect(chooseConfig([0.062, 0.07, 0.07, 0.07, 0.07, 0.0591])).toBe(5);
    // 같은 조건이면 끔·12개월(2번째)이 켬·없음(4번째)보다 단순
    expect(chooseConfig([0.08, 0.06, 0.07, 0.0599, 0.07, 0.07])).toBe(1);
    expect(chooseConfig([null, null, 0.05, null, null, null])).toBe(2);
  });
});

// ── rolling 누수 ──────────────────────────────────────────────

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

function smallInput(): BuildInput {
  const out: SaleTrade[] = [];
  const months = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'];
  months.forEach((m, i) => {
    for (let k = 0; k < 16; k++) {
      out.push(
        trade({
          month: m,
          floor: 1 + (k % 15),
          price_man: Math.round(200000 * 1.01 ** i * (1 + (k % 3) * 0.01)),
        }),
      );
      out.push(
        trade({
          month: m,
          complex_id: 'kapt:B',
          area_m2: 59.9,
          floor: 2 + (k % 10),
          price_man: Math.round(140000 * 1.01 ** i * (1 + (k % 5) * 0.03)),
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

describe('A-5 rolling 누수', () => {
  it('각 달의 추정에 그달 이후 거래가 들어가지 않는다', () => {
    const base = smallInput();
    const cfg = { floor: true, halfLife: 6 };
    const a = rollingEval(base, cfg, ['2026-05'], null);
    expect(a.cutoffs).toEqual([{ month: '2026-05', cutoff: '2026-04', base_month: '2026-04' }]);
    // 평가 달(5월)과 그 뒤(6월) 거래 가격을 터무니없이 바꿔도 5월 추정 중심은 같아야 한다
    const poisoned = base.trades.map((t) =>
      t.contract_date >= '2026-05' ? { ...t, price_man: t.price_man * 9 } : t,
    );
    const b = rollingEval({ ...base, trades: poisoned }, cfg, ['2026-05'], null);
    expect(b.errs.map((e) => [e.trade_id, e.mid])).toEqual(a.errs.map((e) => [e.trade_id, e.mid]));
    expect(a.errs.length).toBeGreaterThan(0);
  });
});

// ── r_scope ───────────────────────────────────────────────────

describe('A-6 배수법 사례 범위(r_scope)', () => {
  const rc = (band: '20' | '30', r: number): PreparedComp => ({
    trade_id: `${band}-${r}`,
    complex_id: 'kapt:A',
    contract_date: '2026-06-01',
    month: '2026-06',
    area_m2: band === '30' ? 84 : 59,
    floor: 10,
    price_man: 1,
    adj_price_man: 1,
    adj_per_m2: 1,
    r,
    band,
  });
  const base: MethodInput = {
    officialConfirmed: true,
    bTarget: 100000,
    targetArea: 84,
    targetBand: '30',
    realization: 0.69,
    same12: [],
    sameComplexR12: [],
    dongR12: [],
    same36: [],
  };
  it('같은 평형대 r 3건 이상이면 그것만(band)', () => {
    const r = selectMethod({
      ...base,
      sameComplexR12: [rc('30', 1.4), rc('30', 1.5), rc('30', 1.6), rc('20', 3)],
    })!;
    expect(r.method).toBe('M1b-same');
    expect(r.rScope).toBe('band');
    expect(r.comps).toHaveLength(3);
  });
  it('아니면 같은 단지 전체 평형대(complex) → 등급 최대 B', () => {
    const r = selectMethod({
      ...base,
      sameComplexR12: [rc('30', 1.5), rc('20', 1.5), rc('20', 1.5)],
    })!;
    expect(r.rScope).toBe('complex');
    expect(capGrade('A', r.rScope)).toBe('B');
  });
  it('M1b-dong: 같은 평형대 5건 미만이면 전체 평형대(dong_all_bands) → 등급 최대 C', () => {
    const d = [rc('30', 1.5), rc('20', 1.5), rc('20', 1.5), rc('20', 1.5), rc('20', 1.5)];
    const r = selectMethod({ ...base, dongR12: d })!;
    expect(r.method).toBe('M1b-dong');
    expect(r.rScope).toBe('dong_all_bands');
    expect(capGrade('B', r.rScope)).toBe('C');
    const r2 = selectMethod({
      ...base,
      dongR12: [...d, ...[1, 2, 3, 4].map(() => rc('30', 1.4))],
    })!;
    expect(r2.rScope).toBe('band');
    expect(capGrade('A', 'band')).toBe('A');
  });
});

// ── estimateUnit 층 ───────────────────────────────────────────

describe('A-2 estimateUnit 층 반영', () => {
  it('층을 주면 × exp(층효과)와 trace 한 줄, 안 주면 중간층 기준', () => {
    const r = buildEstimates({ ...smallInput(), config: { floor: true, halfLife: null } })!;
    const file = {
      generated_at: '',
      sources: [],
      base_month: r.index.base_month,
      official_status: 'unconfirmed' as const,
      official_base_year: null,
      realization: null,
      params: {},
      config: { floor: true, half_life: null, selected_on: null },
      floor_effects: { F1: -0.08, F2: -0.03, F3: -0.01, F4: 0, F5: 0.01 },
      rows: r.rows,
    };
    const mid = estimateUnit(
      { complexId: 'kapt:A', areaM2: 84.9, floor: null },
      { estimates: file, official: null },
    );
    const one = estimateUnit(
      { complexId: 'kapt:A', areaM2: 84.9, floor: 1 },
      { estimates: file, official: null },
    );
    if (isNoEstimate(mid) || isNoEstimate(one)) throw new Error('추정이 있어야 함');
    expect(mid.value.floorApplied).toBe('mid_floor');
    expect(one.value.floorApplied).toBe('floor');
    expect(one.value.floorBand).toBe('F1');
    const row = r.rows.find((x) => x.complex_id === 'kapt:A')!;
    expect(one.value.mid).toBe(Math.round((row.per_m2!.mid * 84.9 * Math.exp(-0.08)) / 100) * 100);
    expect(one.trace.assumptions.find((a) => a.key === 'floor')!.value).toMatch(/1층 → 1층/);
    // 최고층 모르는 단지(B: K-apt 없음, 거래로 최고층) — 거래 5건 이상이라 trades
    expect(r.rows.find((x) => x.complex_id === 'kapt:B')!.floor_basis).toBe('trades');
  });
});

// ── 금지어 허용 목록 ──────────────────────────────────────────

describe('A-6 금지어 검사 범위', () => {
  it('허용 목록(고유명사 필드)을 고정한다', () => {
    expect([...PROPER_NOUN_FIELDS]).toEqual([
      'name',
      'name_variants',
      'apt_name',
      'building_name',
      'dong_name',
      'road_address',
      'jibun_address',
      'kapt_addr_raw',
      'bank',
      'title',
      'label',
      // P18 중개사무소 대표자·주소(src/config/wordingAllowlist.ts)
      'rep_name',
      'address',
    ]);
  });
  it('단지명에 금지어가 있어도 통과, 설명 필드에 있으면 실패', () => {
    expect(
      scanDescriptionFields({ name: '추천타워', dong_name: '유망동', reasons: ['주 방법'] }),
    ).toEqual([]);
    // P29 I: '추천 단지'도 금지어(계획서 1장)라 두 말이 함께 걸린다
    expect(scanDescriptionFields({ rows: [{ reasons: ['추천 단지'] }] })).toEqual([
      'rows[0].reasons[0]: "추천"',
      'rows[0].reasons[0]: "추천 단지"',
    ]);
    const input = smallInput();
    const r = buildEstimates(input)!;
    const loaded = {
      input,
      sources: [{ title: '추천 출처', url: 'https://www.data.go.kr/', fetched_at: 'x' }],
      officialSources: [],
      realizationRule: null,
      officialReason: '',
    } as LoadedInputs;
    expect(checkOutputs(toFiles(r, loaded, 'now'))).toEqual([]);
    const files = toFiles(r, loaded, 'now');
    files.estimates.rows[0]!.reasons.push('저평가');
    expect(checkOutputs(files).join()).toMatch(/저평가/);
  });
  it('화면 문구(src의 .tsx·문구 상수)에 쓰면 안 되는 말이 없다', () => {
    const root = path.resolve(__dirname, '../src');
    const walk = (d: string): string[] =>
      fs
        .readdirSync(d, { withFileTypes: true })
        .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    const files = walk(root).filter(
      (f) =>
        /\.(tsx|ts)$/.test(f) &&
        !/\.test\./.test(f) &&
        !f.endsWith(path.join('lib', 'wording.ts')) &&
        // P24 '내 돈' 금지 이름 목록을 정의하는 파일
        !f.endsWith(path.join('config', 'glossary.ts')) &&
        // DS2-1 새 디자인 쉬운 말 사전 — 금지어 목록(BANNED_WORDS)을 정의하는 파일
        !f.endsWith(path.join('copy', 'glossary.ts')),
    );
    const hits: string[] = [];
    for (const f of files) {
      // 주석은 원칙 설명이라 뺀다
      const code = fs
        .readFileSync(f, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
      for (const w of forbiddenIn(code)) hits.push(`${path.relative(root, f)}: ${w}`);
    }
    expect(hits).toEqual([]);
    expect(forbiddenIn('이 단지를 추천해요')).toEqual(['추천']);
    expect(FORBIDDEN_WORDS).toContain('유리');
  });
});
