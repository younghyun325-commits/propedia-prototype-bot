/**
 * P10 A(전세 지수·면적 보정·필요한 내 돈 범위·필요 상승률 기준·전세 변동률 문구·고시 coverage)와
 * B(오피스텔 id·묶기·구간·지수 선택·방법·등급 상한·범위 대체·대출 없음·함께 보기·고지·금지어) 순수 함수 테스트.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { computeIndex, computeJeonseIndex, type JeonseRecord } from '../scripts/estimate/index';
import { buildRentRows, type RentRecord } from '../scripts/rents/compare';
import {
  adjustedJeonse,
  adjustedJeonseRange,
  areaMismatchAfterAdjust,
  indexChangeOver,
  jeonseRatio,
  RENT_ADJUST_PARAMS,
} from '../src/engine/rentAdjust';
import { fundsNeededRange } from '../src/engine/funding';
import {
  combinedRows,
  computeRegions,
  dongComplexes,
  sortRegions,
  REGION_SORT_LABEL,
  type EstimateRow,
  type RegionRow,
  type RegionsInput,
  type RentRow,
} from '../src/engine/regions';
import { jeonseDropNote, reverseJeonseNote } from '../src/lib/depositNotes';
import { gosiCoverage, gosiCoverageLine, GOSI_NO_DATA_TEXT } from '../src/data/gosi';
import { officetelBand, areaBand } from '../src/engine/areaBand';
import { groupOfficetels, officetelId, officetelNorm } from '../scripts/officetel/group';
import {
  NO_GRADE_A_REASON,
  buildOfficetelEstimates,
  calibrateOfficetel,
  chooseOfficetelIndex,
  officetelGrade,
  pickOfficetelMethod,
  type OffiErr,
  type OffiSale,
} from '../scripts/estimate/build-officetels';
import { OFFICETEL_ID_RE } from '../src/data/officetel';
import { buildOfficetelRegionsInput } from '../src/lib/regionsModel';
import { emptySections } from '../src/store/analysis';
import {
  OFFICETEL_NOTE_GRADE,
  OFFICETEL_NOTE_INDEX,
  OFFICETEL_NOTE_RULES,
  officetelBacktestNote,
  officetelNotes,
} from '../src/lib/officetelNotes';
import { FORBIDDEN_WORDS, forbiddenIn } from '../src/lib/wording';
import { addMonths, monthRange } from '../src/engine/estimate';
import type { FundingModel } from '../src/lib/fundingModel';

const A = '1168010600';
const B = '1168010300';

// ── A-1 전세 지수 ──────────────────────────────────────────────

/** 셀 4개 × 매달 n건, 월 0.5% 상승. 마지막 달은 10건(provisional) */
function synthJeonse(months: string[], perMonth = 40, last = 10): JeonseRecord[] {
  const out: JeonseRecord[] = [];
  months.forEach((m, i) => {
    const n = i === months.length - 1 ? last : perMonth;
    for (let k = 0; k < n; k++) {
      const cell = k % 4;
      const area = 60 + cell * 10;
      const base = 500 + cell * 50; // 셀마다 ㎡당 수준이 다르다
      out.push({
        complex_id: `kapt:${cell}`,
        bjd_code: A,
        area_m2: area,
        deposit_man: base * area * Math.pow(1.005, i),
        monthly_man: 0,
        contract_date: `${m}-15`,
        contract_kind: '신규',
      });
    }
  });
  return out;
}

describe('A-1 전세 지수', () => {
  const months = monthRange('2023-12', '2026-11');
  const period = { from: '2023-12', to: '2026-11' };
  const names = new Map([[A, '대치동']]);
  it('합성 데이터(월 0.5% 상승)를 복원하고, 30건 미만 달은 provisional', () => {
    const r = computeJeonseIndex(synthJeonse(months), {
      baseMonth: '2026-10',
      period,
      dongNames: names,
    })!;
    expect(r.index.base_month).toBe('2026-10');
    const raw = new Map(r.index.months.map((m) => [m.month, m]));
    expect(raw.get('2026-10')!.raw).toBeCloseTo(100, 6);
    expect(raw.get('2026-09')!.raw!).toBeCloseTo(100 / 1.005, 4);
    expect(raw.get('2023-12')!.raw!).toBeCloseTo(100 / Math.pow(1.005, 34), 3);
    expect(raw.get('2026-11')!.provisional).toBe(true);
    expect(raw.get('2026-10')!.provisional).toBe(false);
    // 첫 달 smoothed는 첫 두 달 평균이라 34개월보다 조금 짧다
    const ch = r.dong_change_3y[0]!.change_pct!;
    expect(ch).toBeGreaterThan((Math.pow(1.005, 33) - 1) * 100);
    expect(ch).toBeLessThan((Math.pow(1.005, 34) - 1) * 100);
  });
  it('월세 거래와 갱신·빈 값 계약은 섞이지 않는다', () => {
    const base = synthJeonse(months);
    const noisy = [
      ...base,
      ...base
        .slice(0, 200)
        .map((r) => ({ ...r, monthly_man: 300, deposit_man: r.deposit_man * 0.1 })),
      ...base
        .slice(0, 200)
        .map((r) => ({ ...r, contract_kind: '갱신', deposit_man: r.deposit_man * 3 })),
      ...base
        .slice(0, 50)
        .map((r) => ({ ...r, contract_kind: null, deposit_man: r.deposit_man * 3 })),
    ];
    const opts = { baseMonth: '2026-10', period, dongNames: names };
    const a = computeJeonseIndex(base, opts)!;
    const b = computeJeonseIndex(noisy, opts)!;
    expect(b.index.trades_used).toBe(a.index.trades_used);
    expect(b.index.months.map((m) => m.raw)).toEqual(a.index.months.map((m) => m.raw));
  });
  it('매매 지수와 독립: 매매 거래를 받지 않고, 같은 기준월만 쓴다', () => {
    const j = computeJeonseIndex(synthJeonse(months), {
      baseMonth: '2026-10',
      period,
      dongNames: names,
    })!;
    // 매매는 월 1% 상승으로 따로 만든 지수 — 전세 지수 값과 다르다
    const sale = synthJeonse(months).map((r) => ({
      complex_id: r.complex_id!,
      area_m2: r.area_m2,
      price_man:
        (r.deposit_man / Math.pow(1.005, months.indexOf(r.contract_date.slice(0, 7)))) *
        Math.pow(1.01, months.indexOf(r.contract_date.slice(0, 7))),
      month: r.contract_date.slice(0, 7),
    }));
    const s = computeIndex(sale, { period, baseMonth: '2026-10' })!;
    expect(s.months.find((m) => m.month === '2026-09')!.raw!).toBeCloseTo(100 / 1.01, 3);
    expect(j.index.months.find((m) => m.month === '2026-09')!.raw!).toBeCloseTo(100 / 1.005, 3);
  });
});

// ── A-2 면적 보정 ──────────────────────────────────────────────

const jrow = (p: Partial<RentRow> = {}): RentRow => ({
  complex_id: 'kapt:A',
  area_band: '30',
  bjd_code: A,
  jeonse_median_man: 50000,
  jeonse_n: 5,
  jeonse_p25_man: 45000,
  jeonse_p75_man: 55000,
  jeonse_per_m2_median: 600,
  jeonse_per_m2_p25: 550,
  jeonse_per_m2_p75: 650,
  wolse_deposit_median_man: 10000,
  wolse_deposit_per_m2_median: 120,
  jeonse_area_median_m2: 84,
  sale_area_median_m2: 84,
  jeonse_renewal_n: 0,
  wolse_recent: [],
  wolse_n: 3,
  renewal_n: 0,
  conv_rate: 0.05,
  conv_scope: 'complex',
  conv_n: 3,
  flags: [],
  ...p,
});

describe('A-2 adjustedJeonse·jeonseRatio', () => {
  it('basis 3종', () => {
    expect(adjustedJeonse(jrow(), 84)).toMatchObject({ value_man: 600 * 84, basis: 'per_m2' });
    expect(adjustedJeonse(jrow({ jeonse_per_m2_median: null }), 84)).toMatchObject({
      value_man: 50000,
      basis: 'median_fallback',
    });
    expect(
      adjustedJeonse(jrow({ jeonse_per_m2_median: null, jeonse_median_man: null }), 84),
    ).toMatchObject({ value_man: null, basis: 'none' });
    expect(adjustedJeonse(null, 84).basis).toBe('none');
  });
  it('area_gap 경계: 10㎡는 경고 없음, 10㎡ 넘으면 area_gap_large(보정은 한다)', () => {
    expect(RENT_ADJUST_PARAMS.area_gap_large_m2).toBe(10);
    expect(adjustedJeonse(jrow(), 94).warnings).toEqual([]);
    expect(adjustedJeonse(jrow(), 74).warnings).toEqual([]);
    const big = adjustedJeonse(jrow(), 94.1);
    expect(big.warnings).toEqual(['area_gap_large']);
    expect(big.value_man).toBeCloseTo(600 * 94.1);
    expect(big.area_gap_m2).toBeCloseTo(10.1);
  });
  it('보정값은 추정 대상 면적에 비례하고, 보정 전후 전세가율이 다르다', () => {
    expect(adjustedJeonse(jrow(), 120).value_man! / adjustedJeonse(jrow(), 60).value_man!).toBe(2);
    const r = jeonseRatio(100000, jrow(), 100);
    expect(r.value).toBeCloseTo(0.6);
    expect(r.value).not.toBeCloseTo(50000 / 100000); // 보정 전 값으로 만든 비율과 다르다
    expect(r.basis).toBe('per_m2');
    expect(r.unadjusted_man).toBe(50000);
    expect(r.adjusted_man).toBe(60000);
  });
  it('보증금 범위: ㎡당 25·75% 분위 × 대상 면적', () => {
    expect(adjustedJeonseRange(jrow(), 100)).toEqual({
      low: 55000,
      mid: 60000,
      high: 65000,
      basis: 'per_m2',
    });
  });
  it('area_mismatch는 보정으로 풀리면 떼고, 보정 뒤에도 10㎡ 넘게 다르면 남는다', () => {
    // 전세 84㎡ vs 매매 89㎡(P9 기준이면 area_mismatch) — 대상 89㎡로 보정하면 차이 5㎡
    const recs: RentRecord[] = [80000, 90000, 100000].map((d) => ({
      complex_id: 'kapt:A',
      bjd_code: A,
      area_m2: 84,
      floor: 5,
      deposit_man: d,
      monthly_man: 0,
      contract_date: '2026-10-01',
      contract_kind: '신규',
    }));
    const cx = new Map([['kapt:A', { bjd_code: A }]]);
    const sales = [{ complex_id: 'kapt:A', area_m2: 89 }];
    const fixed = buildRentRows(recs, cx, sales, 5, { jeonseTau: () => 1 }).rows[0]!;
    expect(fixed.flags).not.toContain('area_mismatch');
    const far = buildRentRows(recs, cx, sales, 5, {
      jeonseTau: () => 1,
      targetArea: () => 100,
    }).rows[0]!;
    expect(far.flags).toContain('area_mismatch');
    expect(
      areaMismatchAfterAdjust(jrow({ jeonse_per_m2_median: null, sale_area_median_m2: 89 }), 89),
    ).toBe(true);
  });
  it('시점 보정: τ를 곱한 ㎡당, 보정 전 jeonse_median_man은 그대로', () => {
    const recs: RentRecord[] = [
      { month: '2026-01', d: 50000 },
      { month: '2026-06', d: 55000 },
      { month: '2026-10', d: 60000 },
    ].map(({ month, d }) => ({
      complex_id: 'kapt:A',
      bjd_code: A,
      area_m2: 100,
      floor: 5,
      deposit_man: d,
      monthly_man: 0,
      contract_date: `${month}-01`,
      contract_kind: '신규',
    }));
    const tau = (m: string) => ({ '2026-01': 1.2, '2026-06': 1.1, '2026-10': 1 })[m] ?? null;
    const row = buildRentRows(recs, new Map([['kapt:A', { bjd_code: A }]]), [], 5, {
      jeonseTau: tau,
    }).rows[0]!;
    expect(row.jeonse_median_man).toBe(55000);
    // 50000×1.2 = 60000, 55000×1.1 = 60500, 60000 → ÷100㎡ → 600·605·600, 중앙값 600
    expect(row.jeonse_per_m2_median).toBe(600);
    expect(row.jeonse_per_m2_p75).toBe(602.5);
  });
});

// ── 지역 목록 입력 ──────────────────────────────────────────

const est = (id: string, mid: number, p: Partial<EstimateRow> = {}): EstimateRow => ({
  complex_id: id,
  area_band: '30',
  target_area_m2: 84,
  low_man: Math.round(mid * 0.9),
  mid_man: mid,
  high_man: Math.round(mid * 1.1),
  grade: 'A',
  ...p,
});

function input(p: Partial<RegionsInput> = {}): RegionsInput {
  return {
    dongs: [
      { bjd_code: A, dong_name: '대치동' },
      { bjd_code: B, dong_name: '삼성동' },
    ],
    complexes: [
      { complex_id: 'kapt:1', name: '가', bjd_code: A },
      { complex_id: 'kapt:2', name: '나', bjd_code: A },
      { complex_id: 'kapt:3', name: '다', bjd_code: A },
      { complex_id: 'kapt:4', name: '라', bjd_code: B },
    ],
    estimates: [
      est('kapt:1', 100000),
      est('kapt:2', 200000),
      est('kapt:3', 300000),
      est('kapt:4', 500000),
    ],
    rents: [
      jrow({ complex_id: 'kapt:1' }),
      jrow({ complex_id: 'kapt:2' }),
      jrow({ complex_id: 'kapt:3' }),
      jrow({ complex_id: 'kapt:4', bjd_code: B }),
    ],
    dongChange: [],
    changeWindow: null,
    gosi: null,
    band: '30',
    maxPriceMan: 250000,
    gradeABOnly: false,
    requiredGrowth: (a) => ({
      status: 'ok',
      g: a.priceMan / 1e7,
      trace: { formula: '', rules: [], assumptions: [], warnings: [] },
    }),
    today: '2026-11-15',
    ...p,
  };
}
const byDong = (rows: RegionRow[]) => Object.fromEntries(rows.map((r) => [r.dong_name, r]));

describe('A-3 필요한 내 돈 범위', () => {
  it('하한 = 추정 하한 − 보증금 상한, 상한 = 추정 상한 − 보증금 하한, 0에서 자름', () => {
    expect(
      fundsNeededRange(
        { low: 90000, mid: 100000, high: 110000 },
        { low: 40000, mid: 50000, high: 60000 },
        null,
      ),
    ).toEqual({ low: 30000, mid: 50000, high: 70000 });
    expect(
      fundsNeededRange(
        { low: 50000, mid: 60000, high: 70000 },
        { low: 50000, mid: 55000, high: 65000 },
        null,
      ),
    ).toEqual({ low: 0, mid: 5000, high: 20000 });
  });
  it('전세 모드: 행마다 범위, 상한이 보유 자산을 넘으면 over_high, 판정은 중심값', () => {
    const x = input({ mode: 'jeonse', equityMan: 50400 });
    const list = dongComplexes(x, A);
    // kapt:1: 중심 100000 − 전세 600×84 = 49600 ≤ 50400(조건 맞음), 상한 110000 − 550×84 = 63800 > 50400
    expect(list.map((c) => c.complex_id)).toEqual(['kapt:1']);
    expect(list[0]!.funds_needed).toBeCloseTo(100000 - 50400);
    expect(list[0]!.funds_range!.low).toBeCloseTo(90000 - 650 * 84);
    expect(list[0]!.funds_range!.high).toBeCloseTo(110000 - 550 * 84);
    expect(list[0]!.over_high).toBe(true);
  });
  it("정렬 '필요한 내 돈'은 중심값으로, 이름에 (중심값 기준)", () => {
    expect(REGION_SORT_LABEL.funds_needed).toBe('필요한 내 돈(중심값 기준)');
    const mk = (name: string, value: number, low: number, high: number) =>
      ({ dong_name: name, funds: { value, low, high } }) as unknown as RegionRow;
    const sorted = sortRegions(
      [mk('가', 300, 0, 900), mk('나', 200, 190, 210)],
      'funds_needed',
      'asc',
    );
    expect(sorted.map((r) => r.dong_name)).toEqual(['나', '가']);
  });
});

describe('A-4 필요 상승률 기준(조건 만족 행)', () => {
  it('0개면 no_matches, 1개면 그 행, 여럿이면 조건 맞는 행 중앙값(동 중앙 시세와 다름)', () => {
    const rows = byDong(computeRegions(input({ maxPriceMan: 250000 })));
    // 대치동: 조건 맞는 행 kapt:1·2 → 기준 150000, 동 중앙 시세 200000
    const g = rows['대치동']!.required_g;
    expect(g.status).toBe('ok');
    if (g.status === 'ok') {
      expect(g.basis_price).toBe(150000);
      expect(g.basis_n).toBe(2);
      expect(g.trace.assumptions[0]!.value).toContain('조건을 만족한 단지들의 중앙 시세 기준');
    }
    expect(rows['대치동']!.median_price.value).toBe(200000);
    expect(rows['삼성동']!.required_g).toEqual({ status: 'no_matches' });
    const one = byDong(computeRegions(input({ maxPriceMan: 150000 })))['대치동']!.required_g;
    expect(one.status === 'ok' && one.basis_price).toBe(100000);
  });
});

describe('A-5 전세 변동률 문구', () => {
  it('양수·음수·null', () => {
    expect(reverseJeonseNote(24.5)).toBe(
      '이 동 전세는 최근 3년 +24.5% 기록이에요. 전세가가 내리면 차액을 돌려줘야 해요.',
    );
    expect(reverseJeonseNote(-3.2)).toBe(
      '이 동 전세는 최근 3년 -3.2% 기록이에요. 전세가가 내리면 차액을 돌려줘야 해요.',
    );
    expect(reverseJeonseNote(null)).toBeNull();
  });
  it('6개월 하락 문턱 2%', () => {
    const idx = (drop: number) => {
      const months = monthRange('2026-01', '2026-10');
      return {
        base_month: '2026-10',
        months: months.map((m) => ({
          month: m,
          smoothed: m === '2026-04' ? 100 : m === '2026-10' ? 100 * (1 - drop) : 99,
        })),
      };
    };
    expect(indexChangeOver(idx(0.02), 6)).toBeCloseTo(-0.02);
    expect(jeonseDropNote(idx(0.019))).toBeNull();
    expect(jeonseDropNote(idx(0.02))).toBe(
      '강남구 전세 지수가 최근 6개월 2.0% 내렸어요(기준월 대비).',
    );
    expect(jeonseDropNote(idx(-0.05))).toBeNull();
    expect(jeonseDropNote(null)).toBeNull();
  });
});

describe('A-6 고시 coverage', () => {
  it('문서·항목·동·사업·검수 대기를 센다(강남구 전체 항목은 동 수에 넣지 않음)', () => {
    const f = {
      documents: [{}, {}] as never,
      items: [
        { item_key: 'i1', tier: 'applies', scope_basis: 'bjd' },
        { item_key: 'i2', tier: 'applies', scope_basis: 'sgg_all' },
        { item_key: 'i3', tier: 'background', scope_basis: 'bjd' },
      ] as never,
      projects: [{}] as never,
      by_bjd: {
        [A]: { item_keys: ['i1', 'i2'], project_keys: [] },
        [B]: { item_keys: ['i2'], project_keys: [] },
        '1168010500': { item_keys: ['i2'], project_keys: ['p1'] },
      },
      pending_review: [{}, {}, {}] as never,
    };
    const c = gosiCoverage(f, 14);
    expect(c).toEqual({
      documents: 2,
      items_applies: 2,
      dongs_with_items: 2,
      dongs_total: 14,
      projects: 1,
      pending_review: 3,
    });
    expect(gosiCoverageLine(c)).toContain('14개 동 중 2개 동에 항목이 붙어 있어요');
    expect(GOSI_NO_DATA_TEXT).toBe('자료 없음');
  });
  it('실제 gosi.json에 coverage가 있다', () => {
    const g = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '../public/data/gangnam/gosi.json'), 'utf8'),
    ) as { coverage: { dongs_total: number } };
    expect(g.coverage.dongs_total).toBe(14);
  });
});

// ── B 오피스텔 ────────────────────────────────────────────────

const ot = (p: Partial<Parameters<typeof groupOfficetels>[0][number]> = {}) => ({
  building_name: '강남오피스텔',
  bjd_code: A,
  dong_name: '대치동',
  build_year: 2010,
  area_m2: 30,
  floor: 5,
  price_man: 30000,
  contract_date: '2026-10-01',
  deal_type: '중개거래',
  cancelled: false,
  ...p,
});

describe('B-1 오피스텔 단지', () => {
  it('officetel_id 형식(OF-법정동-해시 8자리), 아파트 id와 겹치지 않음', () => {
    const id = officetelId(A, officetelNorm('강남오피스텔'));
    expect(id).toMatch(OFFICETEL_ID_RE);
    expect(id.startsWith(`OF-${A}-`)).toBe(true);
    expect(/^(kapt:|aptseq:)/.test(id)).toBe(false);
    expect(OFFICETEL_ID_RE.test('kapt:A10012345')).toBe(false);
    expect(officetelNorm('(96)')).toBe('지번96');
  });
  it('같은 이름이 다른 법정동이면 다른 단지', () => {
    const g = groupOfficetels([ot(), ot({ bjd_code: B, dong_name: '삼성동' })], []);
    expect(g.complexes).toHaveLength(2);
    expect(new Set(g.complexes.map((c) => c.officetel_id)).size).toBe(2);
  });
  it('같은 법정동 포함 관계는 합치고(merges), 숫자·차·단지가 남으면 합치지 않는다', () => {
    const g = groupOfficetels(
      [
        ot({ building_name: '에스케이허브' }),
        ot({ building_name: '에스케이허브' }),
        ot({ building_name: '에스케이허브젠' }),
      ],
      [],
    );
    expect(g.complexes).toHaveLength(1);
    expect(g.merges).toHaveLength(1);
    expect(g.merges[0]!.names).toEqual(['에스케이허브', '에스케이허브젠']);
    const h = groupOfficetels(
      [ot({ building_name: '강남타워' }), ot({ building_name: '강남타워2차' })],
      [],
    );
    expect(h.complexes).toHaveLength(2);
    expect(h.merges).toHaveLength(0);
  });
  it('직거래는 건수만', () => {
    const g = groupOfficetels([ot(), ot({ deal_type: '직거래' })], []);
    expect(g.complexes[0]!.trade_count_36m).toBe(1);
    expect(g.complexes[0]!.direct_deal_36m).toBe(1);
  });
});

describe('B-2 오피스텔 면적 구간', () => {
  it('O1~O4 경계(경계값은 위 구간), 아파트 평형대는 그대로', () => {
    expect(officetelBand(24.99)).toBe('O1');
    expect(officetelBand(25)).toBe('O2');
    expect(officetelBand(39.99)).toBe('O2');
    expect(officetelBand(40)).toBe('O3');
    expect(officetelBand(59.99)).toBe('O3');
    expect(officetelBand(60)).toBe('O4');
    expect(areaBand(49.5)).toBe('20');
  });
});

function synthOffi(n: number, opts: { months?: string[]; ids?: number } = {}): OffiSale[] {
  const months = opts.months ?? monthRange('2024-01', '2026-10');
  const out: OffiSale[] = [];
  let k = 0;
  for (const m of months)
    for (let i = 0; i < n; i++) {
      const c = k++ % (opts.ids ?? 3);
      out.push({
        trade_id: `t${k}`,
        officetel_id: `OF-${A}-0000000${c}`,
        bjd_code: A,
        area_m2: 30 + (i % 3),
        floor: 5,
        price_man: (30 + (i % 3)) * (1000 + c * 100) * (1 + (i % 5) * 0.01),
        contract_date: `${m}-10`,
        direct: false,
      });
    }
  return out;
}
const OCX = [0, 1, 2].map((c) => ({
  officetel_id: `OF-${A}-0000000${c}`,
  bjd_code: A,
  build_year: 2010,
}));
const APT_INDEX = monthRange('2024-01', '2026-10').flatMap((m, i) =>
  Array.from({ length: 40 }, (_, k) => ({
    complex_id: `kapt:${k % 4}`,
    area_m2: 84,
    price_man: 84 * 5000 * (1 + (k % 4) * 0.1) * Math.pow(1.003, i),
    month: m,
  })),
);

describe('B-3 오피스텔 지수 선택', () => {
  it('셀 100개·거래 1,500건 문턱', () => {
    expect(chooseOfficetelIndex(100, 1500)).toBe('officetel');
    expect(chooseOfficetelIndex(99, 5000)).toBe('apartment');
    expect(chooseOfficetelIndex(300, 1499)).toBe('apartment');
  });
  it('거래가 적으면 아파트 지수로 보정하고 사유에 적는다', () => {
    const r = buildOfficetelEstimates({
      complexes: OCX,
      trades: synthOffi(3),
      aptIndexTrades: APT_INDEX,
      halfLife: 6,
    })!;
    expect(r.index.basis).toBe('apartment');
    expect(r.rows[0]!.reasons.join()).toContain('아파트 지수로 시점을 보정');
  });
});

describe('B-4 방법·등급·범위', () => {
  const c = (month: string) => ({ month }) as never;
  it('방법 선택 3종과 추정 없음', () => {
    const three = [c('2026-10'), c('2026-09'), c('2026-08')];
    expect(pickOfficetelMethod({ same12: three, dong12: [], same36: three })!.method).toBe(
      'O-M1a-same',
    );
    expect(
      pickOfficetelMethod({ same12: [], dong12: [...three, ...three], same36: three })!.method,
    ).toBe('O-M1a-dong');
    expect(pickOfficetelMethod({ same12: [], dong12: three, same36: three })!.method).toBe(
      'O-M1a-ext',
    );
    expect(
      pickOfficetelMethod({ same12: three.slice(0, 2), dong12: three, same36: three.slice(0, 2) }),
    ).toBeNull();
  });
  it('등급 상한 B: A가 나오지 않는다', () => {
    expect(officetelGrade('O-M1a-same', 50, 0.01)).toBe('B');
    expect(officetelGrade('O-M1a-same', 4, 0.01)).toBe('C');
    expect(officetelGrade('O-M1a-dong', 50, 0.01)).toBe('C');
    const r = buildOfficetelEstimates({
      complexes: OCX,
      trades: synthOffi(20),
      aptIndexTrades: APT_INDEX,
      halfLife: 6,
    })!;
    expect(r.rows.length).toBeGreaterThan(0);
    expect(r.rows.some((x) => (x.grade as string | null) === 'A')).toBe(false);
    expect(r.rows.every((x) => x.reasons.includes(NO_GRADE_A_REASON))).toBe(true);
  });
  it('범위 보정: 오차 40건 미만이면 null → 사례 25~75% 분위(comps_quartile)', () => {
    const errs = (n: number): OffiErr[] =>
      Array.from({ length: n }, (_, i) => ({
        month: '2026-06',
        e: 0,
        elog: (i % 10) / 100 - 0.05,
        inRange: true,
        grade: i % 2 ? 'B' : 'C',
      }));
    expect(calibrateOfficetel(errs(39), { from: '2026-05', to: '2026-07' })).toBeNull();
    const cal = calibrateOfficetel(errs(100), { from: '2026-05', to: '2026-07' })!;
    expect(cal.by_grade.A).toBeNull();
    expect(cal.by_grade.B).not.toBeNull();
    const r = buildOfficetelEstimates({
      complexes: OCX,
      trades: synthOffi(20),
      aptIndexTrades: APT_INDEX,
      halfLife: 6,
      calibration: null,
    })!;
    expect(
      r.rows.filter((x) => x.mid_man !== null).every((x) => x.range_basis === 'comps_quartile'),
    ).toBe(true);
  });
});

describe('B-6 오피스텔 조건 판정·함께 보기', () => {
  const sections = emptySections();
  const model = {
    equityMan: 30000,
    include: { mortgage: true, credit: true },
  } as unknown as FundingModel;
  const offiFile = {
    complexes: [{ officetel_id: `OF-${A}-00000001`, name: '오', bjd_code: A }],
  } as never;
  const offiEst = {
    rows: [{ ...est(`OF-${A}-00000001`, 28000), area_band: 'O2', grade: 'B' }],
  } as never;
  it('오피스텔 입력은 대출을 더하지 않는다(최대 매입가 = 보유 자산)', () => {
    const base = input({ maxPriceMan: 90000, equityMan: 30000 });
    const o = buildOfficetelRegionsInput({
      base,
      sections,
      model,
      ctx: null,
      complexes: offiFile,
      estimates: offiEst,
      rents: null,
    });
    expect(o.maxPriceMan).toBe(30000);
    expect(o.assetType).toBe('officetel');
    expect(o.band).toBe('O2');
    expect(o.dongChange).toEqual([]);
  });
  it('함께 보기: 유형별 소계만 있고 합친 값은 없다, 필요한 내 돈 적은 순', () => {
    const base = input({ maxPriceMan: 250000, equityMan: 30000 });
    const o = buildOfficetelRegionsInput({
      base,
      sections,
      model,
      ctx: null,
      complexes: offiFile,
      estimates: offiEst,
      rents: null,
    });
    const res = combinedRows(
      { apartment: base, officetel: o },
      { types: ['apartment', 'officetel'], grade: null, bjd: null, matchesOnly: false },
    );
    expect(Object.keys(res.subtotals).sort()).toEqual(['apartment', 'officetel']);
    expect(res.subtotals.apartment).toEqual({ rows: 4, matches: 2 });
    expect(res.subtotals.officetel).toEqual({ rows: 1, matches: 1 });
    expect(JSON.stringify(res.subtotals)).not.toMatch(/total|sum/);
    expect(res.rows[0]!.asset_type).toBe('officetel');
    expect(res.rows.map((r) => r.funds_sort)).toEqual(
      [...res.rows.map((r) => r.funds_sort)].sort((a, b) => a! - b!),
    );
    expect(res.rows.length).toBeLessThanOrEqual(200);
  });
});

describe('B-7 오피스텔 고지·금지어', () => {
  it('고지 문구 1~4', () => {
    const bt = (o: number, a: number) => ({
      window: { from: '2026-08', to: '2026-10' },
      n: 100,
      no_estimate: 0,
      median_abs_error: o,
      mean_error: 0,
      within_5: 0,
      within_10: 0,
      in_range: 0,
      apartment_median_abs_error: a,
    });
    expect(officetelBacktestNote(bt(0.08, 0.06))).toBe(
      '검증 기간 오차 중앙값은 8.0%로 아파트(6.0%)보다 큽니다.',
    );
    expect(officetelBacktestNote(bt(0.05, 0.06))).toBe(
      '검증 기간 오차 중앙값은 5.0%예요(아파트 6.0%).',
    );
    const all = officetelNotes({ index_basis: 'apartment', backtest: bt(0.08, 0.06) });
    expect(all).toEqual([
      OFFICETEL_NOTE_RULES,
      OFFICETEL_NOTE_GRADE,
      '검증 기간 오차 중앙값은 8.0%로 아파트(6.0%)보다 큽니다.',
      OFFICETEL_NOTE_INDEX,
    ]);
    expect(officetelNotes(null)).toEqual([OFFICETEL_NOTE_RULES, OFFICETEL_NOTE_GRADE]);
  });
  it('S12·S06·S11이 같은 고지 컴포넌트를 쓴다', () => {
    const src = (f: string) =>
      fs.readFileSync(path.resolve(__dirname, '../src/pages/analyze', f), 'utf8');
    for (const f of ['S12RegionsPage.tsx', 'ComplexPricePanel.tsx', 'S11RequiredReturnPage.tsx'])
      expect(src(f)).toContain('<OfficetelNotes');
    expect(src('S09FundingResultPage.tsx')).toContain('OFFICETEL_S09_WARN');
  });
  it("금지어에 '아파텔'이 있고 '추천'·'유리'·'불리'도 막는다", () => {
    for (const w of [
      '아파텔',
      '추천',
      '유리',
      '불리',
      '유망',
      '저평가',
      '고평가',
      '보장',
      '갭투자',
    ])
      expect(FORBIDDEN_WORDS).toContain(w);
    expect(forbiddenIn('전용 30㎡대 아파텔')).toEqual(['아파텔']);
    expect(forbiddenIn(officetelNotes(null).join(' '))).toEqual([]);
  });
});

describe('결과물 확인', () => {
  const read = (f: string) =>
    JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/gangnam', f), 'utf8'));
  it('officetel-estimates.json: A등급 없음, grade_cap B', () => {
    const f = read('officetel-estimates.json');
    expect(f.grade_cap).toBe('B');
    expect(f.rows.some((r: { grade: string | null }) => r.grade === 'A')).toBe(false);
  });
  it('index.json에 전세 지수와 오피스텔 지수 선택 근거가 있다', () => {
    const f = read('index.json');
    expect(f.jeonse.base_month).toBe(f.base_month);
    expect(f.officetel.thresholds).toEqual({ min_cells: 100, min_trades: 1500 });
  });
  it('rent-compare.json: ㎡당 필드와 보정 설명(시점·면적 보정 전)', () => {
    const f = read('rent-compare.json');
    expect(f.adjust.notes[0]).toContain('시점·면적 보정 전');
    expect(f.adjust.jeonse_per_m2).toBe('time_adjusted');
    expect(
      f.rows.some((r: { jeonse_per_m2_median: number | null }) => r.jeonse_per_m2_median !== null),
    ).toBe(true);
  });
  it('addMonths 사용 확인(테스트 도우미)', () => {
    expect(addMonths('2026-10', -6)).toBe('2026-04');
  });
});
