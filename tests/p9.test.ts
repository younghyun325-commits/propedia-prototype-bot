/**
 * P9: 받는 보증금 자금 계획(engine/funding), 이상치 flags(engine/regionFlags), S12 모드·커버리지·필요 상승률 안내,
 * 고시 검수 루프(gosi-review.yaml), 기한 3상태, link_basis 문구, rent-compare 새 필드, Node 버전 확인, 전세가율 진단.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { diagnoseDong } from '../scripts/diag/jeonse-ratio';
import { nodeVersionProblem } from '../scripts/import-gosi';
import { buildRentRows, type RentRecord } from '../scripts/rents/compare';
import {
  normalizeReview,
  transformGosi,
  type Extraction,
  type ExtractionItem,
  type PrototypeDb,
} from '../scripts/gosi/transform';
import type { EstimateRow } from '../src/data/estimates';
import {
  LINK_BASIS_TEXT,
  LINK_VERIFIED_TEXT,
  deadlineState,
  linkBasisText,
  type GosiFile,
} from '../src/data/gosi';
import type { RentCompareRow } from '../src/data/rentCompare';
import { RulesFileSchema } from '../src/data/types';
import {
  DEPOSIT_UNREFLECTED_RULES,
  acqCostRateFromRules,
  depositForRow,
  fundsNeeded,
  maxPriceWithDeposit,
} from '../src/engine/funding';
import {
  FLAG_PARAMS,
  convRateFlags,
  isAreaMismatch,
  jeonseRatioFlags,
  rebuildNote,
} from '../src/engine/regionFlags';
import {
  REGION_SORT_KEYS,
  computeRegions,
  coverageLine,
  defaultSortDir,
  dongComplexes,
  lowestComplexes,
  noEstimateReason,
  noMatchesAnywhere,
  requiredGFlatNote,
  sortRegions,
  totalCoverage,
  type RegionsInput,
} from '../src/engine/regions';
import { auxDeposit, fundingCompositionLine, s09DepositAux } from '../src/lib/depositAux';
import { DEPOSIT_NOTES } from '../src/lib/depositNotes';
import { reviewYamlSnippet } from '../src/lib/gosiView';
import { forbiddenIn } from '../src/lib/wording';
import { EXAMPLE_SECTIONS } from '../src/store/example';

const ROOT = path.resolve(__dirname, '..');
const RULES = RulesFileSchema.parse(
  JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/rules.json'), 'utf8')),
).rules;
const AS_OF = '2026-11-15';

// ── B-3 엔진 ──────────────────────────────────────────────

describe('maxPriceWithDeposit', () => {
  it('보증금 0이면 보유 자산 그대로', () => {
    const r = maxPriceWithDeposit({
      equity: 100000,
      acqCostRate: 0,
      depositReceived: 0,
      extraLoanMan: 0,
    });
    expect(r.value.maxPrice).toBe(100000);
    expect(r.value.warnings).toEqual([]);
  });
  it('손계산: equity 100,000 / 보증금 50,000 / 취득비용 0 → 150,000, fundsNeeded(150,000) = 100,000', () => {
    const r = maxPriceWithDeposit({
      equity: 100000,
      acqCostRate: 0,
      depositReceived: 50000,
      extraLoanMan: 0,
    });
    expect(r.value.maxPrice).toBe(150000);
    const f = fundsNeeded({
      price: 150000,
      acqCostRate: 0,
      depositReceived: 50000,
      extraLoanMan: 0,
    });
    expect(f.value.fundsNeeded).toBe(100000);
  });
  it('취득비용 규칙 null이면 0으로 계산하고 excluded에 남긴다', () => {
    const r = maxPriceWithDeposit({
      equity: 100000,
      acqCostRate: null,
      depositReceived: 50000,
      extraLoanMan: 0,
    });
    expect(r.value.maxPrice).toBe(150000);
    expect(r.value.excluded.map((e) => e.label)).toEqual(['취득 부대비용(규칙 확인 전)']);
    // 지금 rules.json은 취득세·매수 중개보수가 null이라 null
    expect(acqCostRateFromRules(RULES, AS_OF)).toBeNull();
  });
  it('취득비용이 있으면 (equity + D) ÷ (1 + rate)', () => {
    const r = maxPriceWithDeposit({
      equity: 100000,
      acqCostRate: 0.05,
      depositReceived: 5000,
      extraLoanMan: 0,
    });
    expect(r.value.maxPrice).toBeCloseTo(100000, 6);
    expect(r.value.breakdown.acqCost).toBeCloseTo(5000, 6);
    expect(r.value.excluded).toEqual([]);
  });
  it('추가 대출이 있으면 더하고 loan_rule_unverified 경고', () => {
    const r = maxPriceWithDeposit({
      equity: 100000,
      acqCostRate: 0,
      depositReceived: 50000,
      extraLoanMan: 10000,
    });
    expect(r.value.maxPrice).toBe(160000);
    expect(r.value.warnings.map((w) => w.code)).toEqual(['loan_rule_unverified']);
  });
});

describe('fundsNeeded', () => {
  it('보증금이 매입가보다 크면 0으로 두고 deposit_exceeds_price', () => {
    const f = fundsNeeded({
      price: 50000,
      acqCostRate: null,
      depositReceived: 60000,
      extraLoanMan: 0,
    });
    expect(f.value.fundsNeeded).toBe(0);
    expect(f.value.warnings.map((w) => w.code)).toEqual(['deposit_exceeds_price']);
    expect(f.trace.formula).toContain('취득비용 반영 안 됨');
  });
});

describe('depositForRow', () => {
  const row = { jeonse_median_man: 80000, wolse_deposit_median_man: 10000 };
  it('4가지 경우와 basis', () => {
    expect(depositForRow(row, 'live')).toEqual({ deposit: 0, deposit_basis: 'none' });
    expect(depositForRow(row, 'jeonse')).toEqual({ deposit: 80000, deposit_basis: 'row_jeonse' });
    expect(depositForRow({ ...row, jeonse_median_man: null }, 'jeonse')).toEqual({
      deposit: null,
      deposit_basis: 'none',
    });
    expect(depositForRow(row, 'wolse', 5000)).toEqual({
      deposit: 5000,
      deposit_basis: 'user_input',
    });
    expect(depositForRow(row, 'wolse')).toEqual({ deposit: 10000, deposit_basis: 'row_wolse' });
    expect(
      depositForRow({ jeonse_median_man: null, wolse_deposit_median_man: null }, 'wolse'),
    ).toEqual({
      deposit: null,
      deposit_basis: 'none',
    });
  });
});

describe('B-1 규칙 3종', () => {
  it('값 null·verified false·출처 칸 비어 있음', () => {
    for (const k of DEPOSIT_UNREFLECTED_RULES) {
      const r = RULES.find((x) => x.rule_key === k)!;
      expect(r).toBeDefined();
      expect(r.value).toBeNull();
      expect(r.verified).toBe(false);
      expect(r.source_title).toBeNull();
      expect(r.source_url).toBeNull();
    }
  });
});

// ── A-2 flags ──────────────────────────────────────────────

describe('flags 경계', () => {
  const codes = (xs: { flag: string }[]) => xs.map((x) => x.flag);
  it('전세가율 25% 미만·75% 초과(경계값은 붙지 않음)', () => {
    expect(codes(jeonseRatioFlags(0.2499, 5))).toEqual(['jeonse_ratio_low']);
    expect(codes(jeonseRatioFlags(0.25, 5))).toEqual([]);
    expect(codes(jeonseRatioFlags(0.75, 5))).toEqual([]);
    expect(codes(jeonseRatioFlags(0.7501, 5))).toEqual(['jeonse_ratio_high']);
  });
  it('전환율 3% 미만 또는 8% 초과', () => {
    expect(codes(convRateFlags(0.0299, 5))).toEqual(['conv_rate_odd']);
    expect(codes(convRateFlags(0.03, 5))).toEqual([]);
    expect(codes(convRateFlags(0.08, 5))).toEqual([]);
    expect(codes(convRateFlags(0.0801, 5))).toEqual(['conv_rate_odd']);
  });
  it('행 수 3 미만이면 thin_data, 면적 차이 3㎡ 초과면 area_mismatch', () => {
    expect(codes(jeonseRatioFlags(0.5, 2))).toEqual(['thin_data']);
    expect(codes(jeonseRatioFlags(0.5, 3))).toEqual([]);
    expect(isAreaMismatch(84, 87)).toBe(false);
    expect(isAreaMismatch(84, 87.1)).toBe(true);
    expect(isAreaMismatch(null, 87.1)).toBe(false);
    expect(codes(jeonseRatioFlags(0.5, 4, 1))).toEqual(['area_mismatch']);
    expect(FLAG_PARAMS.area_diff_m2).toBe(3);
  });
  it('재건축 줄은 사업·항목이 있을 때만', () => {
    expect(rebuildNote(0)).toBeNull();
    expect(rebuildNote(2)).toBe(
      '이 동에는 재건축·정비 관련 고시 2건이 있어요. 사업을 앞둔 단지는 전세가가 낮게 형성되는 경우가 있어요.',
    );
  });
});

// ── S12 엔진(모드·커버리지·안내) ─────────────────────────────

const A = '1168010100';
const B = '1168010600';
const C = '1168011000';
const est = (id: string, mid: number | null, grade: 'A' | 'B' | 'C' | null = 'A'): EstimateRow =>
  ({
    complex_id: id,
    area_band: '30',
    target_area_m2: 84,
    B_target_man: null,
    low_man: mid === null ? null : mid * 0.9,
    mid_man: mid,
    high_man: mid === null ? null : mid * 1.1,
    grade: mid === null ? null : grade,
    primary_method: null,
    range_basis: null,
    dispersion: null,
    r_scope: null,
    top_floor: null,
    floor_basis: 'none',
    per_m2: null,
    r: null,
    cross_check: null,
    n_comps: 0,
    comps: [],
    excluded: { direct_deal: 0, outlier: 0 },
    nearby_presale_per_m2: null,
    reasons: [],
  }) as EstimateRow;
const rent = (
  id: string,
  bjd: string,
  jeonse: number | null,
  p: Partial<RentCompareRow> = {},
): RentCompareRow => ({
  complex_id: id,
  area_band: '30',
  bjd_code: bjd,
  jeonse_median_man: jeonse,
  jeonse_n: 5,
  jeonse_p25_man: null,
  jeonse_p75_man: null,
  wolse_deposit_median_man: 20000,
  jeonse_per_m2_median: null,
  jeonse_per_m2_p25: null,
  jeonse_per_m2_p75: null,
  wolse_deposit_per_m2_median: null,
  jeonse_area_median_m2: 84,
  sale_area_median_m2: 84,
  jeonse_renewal_n: 0,
  wolse_recent: [],
  wolse_n: 3,
  renewal_n: 0,
  conv_rate: 0.04,
  conv_scope: 'complex',
  conv_n: 3,
  flags: [],
  ...p,
});

const project = (
  bjd: string,
  name: string,
  deadlines: { starts_on: string | null; due_on: string }[] = [],
) => ({
  project_key: `p-${bjd}`,
  name,
  aliases: [],
  project_type: 'rebuild',
  track: 'unknown',
  bjd_code: bjd,
  sub_stage_code: 'RB02',
  stage_label: '정비계획 입안·주민공람',
  stage_as_of: '2026-10-06',
  sub_status: null,
  stage_note: null,
  area_m2: null,
  location_text: null,
  land_use: null,
  deadlines: deadlines.map((d) => ({
    kind: 'public_review',
    title: '공람',
    how_to_submit: null,
    places: [],
    evidence: null,
    pdf_page: null,
    ...d,
  })),
  related_history: [],
  facts: [],
  doc_id: 'D1',
});

function input(p: Partial<RegionsInput> = {}): RegionsInput {
  const gosi: Pick<GosiFile, 'items' | 'projects' | 'by_bjd'> = {
    items: [],
    projects: [
      project(C, '압구정 재건축 정비구역', [{ starts_on: '2026-10-06', due_on: '2026-11-06' }]),
    ],
    by_bjd: {
      [A]: { item_keys: [], project_keys: [] },
      [B]: { item_keys: [], project_keys: [] },
      [C]: { item_keys: [], project_keys: [`p-${C}`] },
    },
  };
  return {
    dongs: [
      { bjd_code: A, dong_name: '역삼동' },
      { bjd_code: B, dong_name: '대치동' },
      { bjd_code: C, dong_name: '압구정동' },
    ],
    complexes: [
      { complex_id: 'a1', name: '역삼1', bjd_code: A },
      { complex_id: 'a2', name: '역삼2', bjd_code: A },
      { complex_id: 'a3', name: '역삼3', bjd_code: A },
      { complex_id: 'b1', name: '대치1', bjd_code: B },
      { complex_id: 'b2', name: '대치2', bjd_code: B },
      { complex_id: 'b3', name: '대치3', bjd_code: B },
      { complex_id: 'c1', name: '압구정1', bjd_code: C },
      { complex_id: 'c2', name: '압구정2', bjd_code: C },
      { complex_id: 'c3', name: '압구정3', bjd_code: C },
      { complex_id: 'c4', name: '압구정4', bjd_code: C },
    ],
    estimates: [
      est('a1', 150000),
      est('a2', 160000),
      est('a3', 170000),
      est('b1', 250000),
      est('b2', 260000),
      est('b3', null),
      est('c1', 500000),
      est('c2', 520000),
      est('c3', 540000),
      est('c4', 560000, 'C'),
    ],
    rents: [
      rent('a1', A, 90000), // 60%
      rent('a2', A, 96000),
      rent('a3', A, 102000),
      rent('b1', B, 120000), // 48%
      rent('b2', B, null),
      rent('c1', C, 80000), // 16%
      rent('c2', C, 83200),
      rent('c3', C, 86400, { conv_rate: 0.02 }),
    ],
    dongChange: [],
    changeWindow: null,
    gosi,
    band: '30',
    maxPriceMan: 165000,
    gradeABOnly: false,
    requiredGrowth: (a) => ({
      status: 'ok',
      // 테스트용: 보증금 비율이 다르면 다른 값
      g: a.depositMan === undefined ? 0.0263 : 0.0263 + a.depositMan / a.priceMan / 100,
      trace: { formula: 'f', rules: [], assumptions: [], warnings: [] },
    }),
    today: '2026-11-15',
    equityMan: 100000,
    acqCostRate: null,
    officialConfirmed: false,
    ...p,
  };
}
const byDong = (x: RegionsInput) =>
  Object.fromEntries(computeRegions(x).map((r) => [r.dong_name, r]));

describe('S12 모드별 판정', () => {
  it('같은 보유 자산에서 실거주·전세 결과가 다르다', () => {
    const live = byDong(input({ mode: 'live', maxPriceMan: 100000 }));
    const jeonse = byDong(input({ mode: 'jeonse' }));
    expect(live['역삼동']!.matches.mid_basis).toBe(0);
    // 전세: 150,000 − 90,000 = 60,000 / 160,000 − 96,000 = 64,000 / 170,000 − 102,000 = 68,000 ≤ 100,000
    expect(jeonse['역삼동']!.matches.mid_basis).toBe(3);
    // 대치: b1 250,000 − 120,000 = 130,000 > 100,000, b2 전세 없음 → no_deposit_data
    expect(jeonse['대치동']!.matches.mid_basis).toBe(0);
    expect(jeonse['대치동']!.matches.no_deposit_data).toBe(1);
    // 압구정: c4는 전세 행이 없어 no_deposit_data
    expect(jeonse['압구정동']!.matches.no_deposit_data).toBe(1);
  });
  it('하한 기준도 같은 방식(하한 − 보증금)', () => {
    const r = byDong(input({ mode: 'jeonse', equityMan: 105000 }))['대치동']!;
    // 하한 225,000 − 120,000 = 105,000 ≤ 105,000
    expect(r.matches.mid_basis).toBe(0);
    expect(r.matches.low_basis).toBe(1);
  });
  it('필요한 내 돈(동 중앙 시세 − 동 보증금 중앙값)과 basis', () => {
    const r = byDong(input({ mode: 'jeonse' }))['역삼동']!;
    expect(r.funds?.value).toBe(160000 - 96000);
    expect(r.funds?.deposit_basis).toBe('row_jeonse');
    expect(byDong(input({ mode: 'live' }))['역삼동']!.funds).toBeNull();
  });
  it('월세 모드: 직접 넣은 보증금이 있으면 user_input', () => {
    const r = byDong(input({ mode: 'wolse', wolseUserDepositMan: 30000 }))['역삼동']!;
    expect(r.funds?.deposit_basis).toBe('user_input');
    expect(r.funds?.value).toBe(160000 - 30000);
    const w = byDong(input({ mode: 'wolse', equityMan: 1e7 }))['역삼동']!;
    expect(w.funds?.deposit_basis).toBe('row_wolse');
    expect(w.required_g.status === 'ok' && w.required_g.rent_basis).toBe('dong_converted');
  });
  it('동별 필요 상승률이 전세 모드에서 동마다 다르다(전세가율이 다르므로)', () => {
    const rows = computeRegions(input({ mode: 'jeonse', equityMan: 1000000 }));
    const gs = rows.flatMap((r) =>
      r.required_g.status === 'ok' && r.required_g.value !== null ? [r.required_g.value] : [],
    );
    expect(gs.length).toBe(3);
    expect(new Set(gs.map((g) => g.toFixed(6))).size).toBe(3);
    expect(requiredGFlatNote(rows, 'jeonse', false)).toBeNull();
  });
});

describe('A-4 필요 상승률이 모든 동에서 같을 때', () => {
  it('차이 없음(실거주·대출 없음) / 대출 있음 / 차이 있음', () => {
    const rows = computeRegions(input({ maxPriceMan: 1000000 }));
    expect(requiredGFlatNote(rows, 'live', false)).toBe(
      '지금 조건(대출 없음·실거주)에서는 집값과 상관없이 비교 기준 수익률과 같아져서 동마다 차이가 없어요. 전세나 월세로 바꾸면 동마다 달라져요.',
    );
    const withLoan = requiredGFlatNote(rows, 'live', true)!;
    expect(withLoan).not.toContain('대출 없음');
    expect(withLoan).toContain('실거주');
    const diff = computeRegions(
      input({
        maxPriceMan: 1000000,
        requiredGrowth: (a) => ({
          status: 'ok',
          g: a.priceMan / 1e7,
          trace: { formula: '', rules: [], assumptions: [], warnings: [] },
        }),
      }),
    );
    expect(requiredGFlatNote(diff, 'live', false)).toBeNull();
  });
});

describe('A-2 동별 flags와 재건축 줄', () => {
  it('압구정동 전세가율 낮음 + 사업 있으면 재건축 줄, 사업 없는 동에는 안 붙는다', () => {
    const rows = byDong(input());
    const low = rows['압구정동']!.flags.jeonse_ratio.find((f) => f.flag === 'jeonse_ratio_low')!;
    expect(low.reason).toContain('재건축·정비 관련 고시 1건');
    const noProj = byDong(input({ gosi: { items: [], projects: [], by_bjd: {} } }))[
      '압구정동'
    ]!.flags.jeonse_ratio.find((f) => f.flag === 'jeonse_ratio_low')!;
    expect(noProj.reason).not.toContain('재건축');
    expect(rows['역삼동']!.flags.jeonse_ratio).toEqual([]);
  });
  it('전환율 범위 밖·자료 적음', () => {
    const r = byDong(input())['대치동']!;
    expect(r.flags.jeonse_ratio.map((f) => f.flag)).toEqual(['thin_data']);
  });
});

describe('A-5 기한 3상태(화면을 보는 날짜)', () => {
  const d = { starts_on: '2026-11-01', due_on: '2026-11-06' };
  it('시작 전 upcoming, 종료일 당일까지 open, 다음 날 ended', () => {
    expect(deadlineState(d, '2026-10-31')).toBe('upcoming');
    expect(deadlineState(d, '2026-11-01')).toBe('open');
    expect(deadlineState(d, '2026-11-06')).toBe('open');
    expect(deadlineState(d, '2026-11-07')).toBe('ended');
  });
  it('regions open_deadlines는 today로 센다', () => {
    expect(byDong(input({ today: '2026-11-06' }))['압구정동']!.gosi.open_deadlines).toBe(1);
    expect(byDong(input({ today: '2026-11-07' }))['압구정동']!.gosi.open_deadlines).toBe(0);
  });
});

describe('A-6 커버리지', () => {
  it('비율 계산과 문구(공시가격 확정 시 뒷문장 빠짐)', () => {
    const rows = computeRegions(input());
    expect(totalCoverage(rows)).toEqual({ rows: 10, estimated: 9, ratio: 0.9 });
    expect(rows.find((r) => r.dong_name === '대치동')!.coverage).toEqual({
      rows: 3,
      estimated: 2,
      ratio: 2 / 3,
    });
    expect(coverageLine(rows, false)).toBe(
      '지금 보는 평형대에서 강남구 단지 10곳 중 9곳(90%)의 추정 시세가 있어요. 공시가격이 확정되면 늘어나요.',
    );
    expect(coverageLine(rows, true)).not.toContain('공시가격');
    expect(noEstimateReason(false)).toBe('같은 단지·평형대 거래 3건 미만 + 공시가격 미확정');
    expect(noEstimateReason(true)).toBe('같은 단지·평형대 거래 3건 미만');
  });
});

describe('정렬 7종·빈 상태 두 모드', () => {
  it('정렬 7종, 필요한 내 돈은 적은 순이 기본·값 없음은 뒤', () => {
    expect(REGION_SORT_KEYS).toHaveLength(7);
    expect(defaultSortDir('funds_needed')).toBe('asc');
    const rows = computeRegions(input({ mode: 'jeonse' }));
    expect(sortRegions(rows, 'funds_needed', 'asc').map((r) => r.dong_name)).toEqual([
      '역삼동',
      '대치동',
      '압구정동',
    ]);
    expect(sortRegions(rows, 'funds_needed', 'desc').map((r) => r.dong_name)).toEqual([
      '압구정동',
      '대치동',
      '역삼동',
    ]);
    const live = computeRegions(input());
    for (const k of REGION_SORT_KEYS)
      expect(sortRegions(live, k, defaultSortDir(k))).toHaveLength(3);
  });
  it('실거주 빈 상태: 추정 시세 낮은 5곳과 최대 매입가 차액', () => {
    const x = input({ maxPriceMan: 100000 });
    expect(noMatchesAnywhere(computeRegions(x))).toBe(true);
    const low = lowestComplexes(x);
    expect(low.map((c) => c.complex_id)).toEqual(['a1', 'a2', 'a3', 'b1', 'b2']);
    expect(low[0]!.over_by).toBe(50000);
  });
  it('전세 빈 상태: 필요한 내 돈 적은 5곳과 보유 자산 차액', () => {
    const x = input({ mode: 'jeonse', equityMan: 50000 });
    expect(noMatchesAnywhere(computeRegions(x))).toBe(true);
    const low = lowestComplexes(x);
    expect(low.map((c) => c.complex_id)).toEqual(['a1', 'a2', 'a3', 'b1', 'c1']);
    expect(low[0]!.funds_needed).toBe(60000);
    expect(low[0]!.over_by).toBe(10000);
  });
  it('행 펼침 단지 목록: 보증금·필요한 내 돈·basis·flags', () => {
    const list = dongComplexes(input({ mode: 'jeonse' }), C);
    expect(list).toHaveLength(0);
    const all = dongComplexes(input({ mode: 'jeonse', equityMan: 1e7 }), C);
    expect(all.map((c) => c.complex_id)).toEqual(['c1', 'c2', 'c3']);
    expect(all[0]).toMatchObject({
      deposit_man: 80000,
      deposit_basis: 'row_jeonse',
      funds_needed: 420000,
    });
    expect(all[0]!.flags).toContain('jeonse_ratio_low');
  });
});

// ── A-3 고시 검수 루프 ────────────────────────────────────────

const xItem = (key: string, p: Partial<ExtractionItem> = {}): ExtractionItem => ({
  item_key: key,
  item_type: 'stat',
  title: `${key} 제목`,
  summary: null,
  scope_type: 'SAENGHWAL',
  scope_ref: ['압구정·청담'],
  scope_note: null,
  pdf_page: 12,
  evidence: '원문 근거 문장',
  effective_from: null,
  effective_to: null,
  target_note: null,
  needs_review: true,
  tier: 'background',
  tier_class: null,
  reference_rank: null,
  ...p,
});
const BJD = [
  { bjd_code: '1168010600', dong_name: '대치동', saenghwal: '대치·도곡' },
  { bjd_code: '1168011000', dong_name: '압구정동', saenghwal: '압구정·청담' },
];
function runGosi(review: unknown, keys = ['D2-01', 'D2-02', 'D2-03', 'D2-04']) {
  const ex: Extraction = {
    doc_id: 'D2',
    extracted_at: '2026-10-25T10:00:00+09:00',
    document: { title: '생활권계획', gosi_no: null, published_at: '2018-03-01' },
    items: keys.map((k) => xItem(k)),
    projects: [],
  };
  const db: PrototypeDb = {
    build_at: null,
    documents: [],
    evidence_ok: Object.fromEntries(keys.map((k) => [k, true])),
    projects: [],
    facts: [],
    parcels: [],
    review_queue: [
      {
        ref_key: 'D2-01',
        item_type: 'scope_uncertain',
        title: 't',
        reason: '적용 범위 확인',
        proposed: '{"current":{"tier":"background"}}',
      },
    ],
    page_paths: { 'D2:12': '/pages/D2/p012.jpg' },
  };
  return transformGosi({
    extractions: [ex],
    db,
    bjd: BJD,
    stageLabels: null,
    stageLabelsFrom: null,
    complexes: [],
    builtOn: '2026-11-15',
    generatedAt: '2026-11-15T00:00:00Z',
    repo: 'r',
    commit: null,
    review: review === undefined ? null : { file: 'data-src/manual/gosi-review.yaml', raw: review },
  });
}

describe('A-3 검수 양식', () => {
  it('양식이 없으면 모두 pending_review(items에 넣지 않음), 사유·쪽 경로·제안 값', () => {
    const r = runGosi(undefined);
    expect(r.file.items).toEqual([]);
    expect(r.file.pending_review.map((p) => p.key)).toEqual(['D2-01', 'D2-02', 'D2-03', 'D2-04']);
    const p = r.file.pending_review[0]!;
    expect(p).toMatchObject({
      reason: '적용 범위 확인',
      review_kind: 'scope_uncertain',
      page_path: '/pages/D2/p012.jpg',
      evidence: '원문 근거 문장',
    });
    expect(p.proposed).toEqual({ current: { tier: 'background' } });
    expect(r.file.pending_review[1]!.reason).toBe('검수 필요로 표시된 항목');
    expect(r.file.excluded.needs_review).toBe(4);
  });
  it('accept·reject·skip·fix', () => {
    const r = runGosi([
      { key: 'D2-01', decision: 'accept', checked_on: '2026-11-15', note: '확인' },
      { key: 'D2-02', decision: 'reject', checked_on: '2026-11-15' },
      { key: 'D2-03', decision: 'skip' },
      {
        key: 'D2-04',
        decision: 'accept',
        checked_on: '2026-11-15',
        fix: { scope_type: 'BJD', scope_ref: ['1168010600'] },
      },
    ]);
    const acc = r.file.items.find((i) => i.item_key === 'D2-01')!;
    expect(acc.review).toEqual({
      state: 'manual_accepted',
      checked_on: '2026-11-15',
      note: '확인',
      fixed: false,
    });
    expect(acc.bjd_codes).toEqual(['1168011000']);
    expect(acc.evidence).toBe('원문 근거 문장');
    const fixed = r.file.items.find((i) => i.item_key === 'D2-04')!;
    expect(fixed.review?.fixed).toBe(true);
    expect(fixed.scope_type).toBe('BJD');
    expect(fixed.bjd_codes).toEqual(['1168010600']);
    expect(r.file.items.find((i) => i.item_key === 'D2-02')).toBeUndefined();
    expect(r.file.excluded.manual_rejected).toBe(1);
    expect(r.file.pending_review.map((p) => p.key)).toEqual(['D2-03']);
    expect(r.file.review).toEqual({
      file: 'data-src/manual/gosi-review.yaml',
      accepted: 2,
      rejected: 1,
      skipped: 1,
    });
  });
  it('양식에만 있는 key는 경고하고 무시, 같은 key는 마지막 항목', () => {
    const r = runGosi([
      { key: 'D9-99', decision: 'accept', checked_on: '2026-11-15' },
      { key: 'D2-01', decision: 'accept', checked_on: '2026-11-15' },
      { key: 'D2-01', decision: 'reject', checked_on: '2026-11-15' },
    ]);
    expect(r.warnings.some((w) => w.includes('D9-99') && w.includes('무시'))).toBe(true);
    expect(r.warnings.some((w) => w.includes('D2-01') && w.includes('마지막'))).toBe(true);
    expect(r.file.items.find((i) => i.item_key === 'D2-01')).toBeUndefined();
    expect(r.file.excluded.manual_rejected).toBe(1);
  });
  it('빈 양식([])·형식 틀린 항목', () => {
    expect(normalizeReview([]).entries.size).toBe(0);
    expect(normalizeReview([{ key: 'x', decision: 'maybe' }]).warnings).toHaveLength(1);
    expect(normalizeReview([{ key: 'x', decision: 'accept' }]).warnings[0]).toContain('checked_on');
  });
  it('/dev/gosi 버튼 YAML 조각을 양식이 그대로 읽는다', () => {
    const p = {
      key: 'D2-04',
      title: '범위',
      scope_type: 'SAENGHWAL' as const,
      scope_ref: ['압구정·청담'],
    };
    for (const c of ['accept', 'reject', 'skip'] as const) {
      const y = reviewYamlSnippet(p, c, '2026-11-15');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const YAML = require('yaml') as typeof import('yaml');
      const n = normalizeReview(YAML.parse(y));
      expect(n.warnings).toEqual([]);
      expect(n.entries.get('D2-04')?.decision).toBe(c);
    }
  });
});

describe('A-8 link_basis 문구', () => {
  it('세 값의 문구, verified면 필지 목록과 같은 필지', () => {
    expect(LINK_BASIS_TEXT.map_reading).toBe('고시 도면을 보고 읽은 필지예요(검수 전)');
    expect(linkBasisText({ link_basis: 'map_reading', verified: false })).toBe(
      '고시 도면을 보고 읽은 필지예요(검수 전)',
    );
    expect(linkBasisText({ link_basis: 'map_reading', verified: true })).toBe(LINK_VERIFIED_TEXT);
    expect(LINK_VERIFIED_TEXT).toBe('고시의 필지 목록과 같은 필지예요');
    expect(linkBasisText({ link_basis: 'parcel_table', verified: false })).toBe(
      LINK_BASIS_TEXT.parcel_table,
    );
    expect(linkBasisText({ link_basis: 'representative_only', verified: false })).toContain(
      '대표 지번',
    );
  });
  it('gosi.json 한양7 연결은 verified false라 검수 전 문구', () => {
    const g = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'public/data/gangnam/gosi.json'), 'utf8'),
    ) as GosiFile;
    const l = g.complex_links.find((x) => x.project_key === 'apgujeong-6-1-hanyang7');
    if (!l) return;
    expect(l.verified).toBe(false);
    expect(linkBasisText(l)).toContain('검수 전');
  });
});

// ── B-2 rent-compare 새 필드 ─────────────────────────────────

let seq = 0;
const rr = (p: Partial<RentRecord> = {}): RentRecord => ({
  complex_id: 'kapt:A',
  bjd_code: '1168010600',
  area_m2: 84,
  floor: 5 + (seq++ % 10),
  deposit_man: 100000,
  monthly_man: 0,
  contract_date: '2026-10-01',
  contract_kind: '신규',
  ...p,
});
const CX = new Map([
  ['kapt:A', { bjd_code: '1168010600' }],
  ['kapt:B', { bjd_code: '1168010600' }],
]);

describe('rent-compare 새 필드', () => {
  it('전세 분위(3건 이상), 월세 보증금 중앙값, 면적 중앙값, 갱신 전세 건수', () => {
    const rows = buildRentRows(
      [
        rr({ deposit_man: 80000 }),
        rr({ deposit_man: 90000 }),
        rr({ deposit_man: 100000 }),
        rr({ deposit_man: 110000 }),
        rr({ deposit_man: 120000, contract_kind: '갱신' }),
        rr({ deposit_man: 10000, monthly_man: 200 }),
        rr({ deposit_man: 20000, monthly_man: 150 }),
        rr({ deposit_man: 30000, monthly_man: 100 }),
      ],
      CX,
      [{ complex_id: 'kapt:A', area_m2: 89 }],
    ).rows;
    const a = rows[0]!;
    expect(a.jeonse_median_man).toBe(95000);
    expect(a.jeonse_p25_man).toBe(87500);
    expect(a.jeonse_p75_man).toBe(102500);
    expect(a.wolse_deposit_median_man).toBe(20000);
    expect(a.jeonse_area_median_m2).toBe(84);
    expect(a.sale_area_median_m2).toBe(89);
    expect(a.jeonse_renewal_n).toBe(1);
    // P10 A-2: 전세 ㎡당 × 대상 면적(매매 89㎡)으로 보정하면 차이 5㎡ ≤ 10㎡라 area_mismatch를 떼어 낸다
    expect(a.flags).not.toContain('area_mismatch');
    expect(a.jeonse_per_m2_median).not.toBeNull();
  });
  it('2건이면 분위·월세 보증금 중앙값 null, thin_data', () => {
    const a = buildRentRows([rr(), rr(), rr({ deposit_man: 1000, monthly_man: 100 })], CX).rows[0]!;
    expect(a.jeonse_p25_man).toBeNull();
    expect(a.wolse_deposit_median_man).toBeNull();
    expect(a.flags).toContain('thin_data');
  });
  it('같은 동·평형대 전세가 한 단지에 70% 넘게 몰리면 concentrated', () => {
    const recs = [...Array(8)].map(() => rr()).concat([rr({ complex_id: 'kapt:B' })]);
    const rows = buildRentRows(recs, CX).rows;
    expect(rows.every((r) => r.flags.includes('concentrated'))).toBe(true);
    const even = buildRentRows(
      [rr(), rr(), rr({ complex_id: 'kapt:B' }), rr({ complex_id: 'kapt:B' })],
      CX,
    ).rows;
    expect(even.some((r) => r.flags.includes('concentrated'))).toBe(false);
  });
});

// ── B-4·B-6 보조 표시 ─────────────────────────────────────────

describe('S09 보조 표시·S11 자금 구성', () => {
  const s = EXAMPLE_SECTIONS;
  it('보증금 0·입력·단지값 순서, 기존 최대 매입가 입력은 건드리지 않는다', () => {
    const base = { ...s, opportunity: {} };
    expect(auxDeposit(base, null, null)).toEqual({ deposit: 0, source: 'none' });
    expect(auxDeposit(base, { jeonse_median_man: 70000 }, null)).toEqual({
      deposit: 70000,
      source: 'complex',
    });
    expect(
      auxDeposit(
        {
          ...base,
          listing: { use: 'jeonse' },
          opportunity: { jeonseDepositMan: 50000 },
        },
        { jeonse_median_man: 70000 },
        null,
      ),
    ).toEqual({ deposit: 50000, source: 's10' });
    expect(auxDeposit(base, { jeonse_median_man: 70000 }, 30000)).toEqual({
      deposit: 30000,
      source: 'input',
    });
    const before = JSON.stringify(base);
    const aux = s09DepositAux({
      sections: base,
      equityMan: 100000,
      complexRow: null,
      inputMan: 50000,
      rules: RULES,
      asOf: AS_OF,
    });
    expect(aux.calc.value.maxPrice).toBe(150000);
    expect(aux.text).toBe('받을 보증금 5억 원을 더하면 최대 15억 원까지 볼 수 있어요');
    expect(JSON.stringify(base)).toBe(before);
  });
  it('S11 한 줄: 취득비용 규칙 확인 전이면 "취득비용 반영 안 됨"', () => {
    const l = fundingCompositionLine(150000, 50000, RULES, AS_OF);
    expect(l.text).toBe(
      '매입가 15억 원 + 취득비용 반영 안 됨 − 받을 보증금 5억 원 = 필요한 내 돈 10억 원',
    );
  });
});

// ── 문구·Node·진단 ────────────────────────────────────────────

describe('문구 금지어', () => {
  it('갭투자·추천·유리 등이 금지어이고, P9 화면·문구 파일에 없다', () => {
    for (const w of [
      '갭투자',
      '추천',
      '유리',
      '불리',
      '유망',
      '저평가',
      '고평가',
      '보장',
      '효율적',
    ])
      expect(forbiddenIn(w)).toEqual([w]);
    const files = [
      'src/pages/analyze/S09FundingResultPage.tsx',
      'src/pages/analyze/S11RequiredReturnPage.tsx',
      'src/pages/analyze/S12RegionsPage.tsx',
      'src/pages/dev/GosiPage.tsx',
      'src/lib/depositNotes.ts',
      'src/lib/depositAux.ts',
      'src/engine/funding.ts',
      'src/engine/regionFlags.ts',
      'src/engine/regions.ts',
      'src/components/DepositNotes.tsx',
    ];
    for (const f of files) {
      const src = fs
        .readFileSync(path.join(ROOT, f), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
      expect([f, forbiddenIn(src)]).toEqual([f, []]);
    }
    for (const t of DEPOSIT_NOTES) expect(forbiddenIn(t)).toEqual([]);
  });
});

describe('A-7 node:sqlite 요건', () => {
  it('22.5 미만이면 사유, 이상이면 null', () => {
    expect(nodeVersionProblem('20.11.0')).toContain('22.5.0');
    expect(nodeVersionProblem('22.4.9')).not.toBeNull();
    expect(nodeVersionProblem('22.5.0')).toBeNull();
    expect(nodeVersionProblem('v24.15.0')).toBeNull();
  });
  it('npm build·vercel 설정에 import:gosi가 없다', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    for (const k of ['build', 'prebuild', 'postbuild'])
      expect(pkg.scripts[k] ?? '').not.toContain('import:gosi');
    expect(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).not.toContain('import:gosi');
  });
});

describe('A-1 전세가율 진단 판정', () => {
  it('같은 키·면적·갱신 제외·집중·범위 판정', () => {
    const d = diagnoseDong({
      complexes: [
        { complex_id: 'x', name: 'X', build_year: 1980 },
        { complex_id: 'y', name: 'Y', build_year: 2010 },
      ],
      estimates: [
        {
          complex_id: 'x',
          area_band: '30',
          mid_man: 500000,
          grade: 'A',
          n_comps: 3,
          comps: [{ area_m2: 84, floor: 5, contract_date: '2026-01-01' }],
        },
      ],
      rentRows: [{ complex_id: 'x', area_band: '30', jeonse_median_man: 80000, jeonse_n: 3 }],
      rents: [
        {
          complex_id: 'x',
          area_m2: 84,
          floor: 3,
          deposit_man: 70000,
          monthly_man: 0,
          contract_date: '2026-05-01',
          contract_kind: '신규',
        },
        {
          complex_id: 'x',
          area_m2: 84,
          floor: 4,
          deposit_man: 80000,
          monthly_man: 0,
          contract_date: '2026-06-01',
          contract_kind: '신규',
        },
        {
          complex_id: 'x',
          area_m2: 84,
          floor: 5,
          deposit_man: 90000,
          monthly_man: 0,
          contract_date: '2026-07-01',
          contract_kind: '신규',
        },
        {
          complex_id: 'x',
          area_m2: 84,
          floor: 6,
          deposit_man: 40000,
          monthly_man: 0,
          contract_date: '2026-07-01',
          contract_kind: '갱신',
        },
        {
          complex_id: 'y',
          area_m2: 84,
          floor: 6,
          deposit_man: 100000,
          monthly_man: 0,
          contract_date: '2026-07-01',
          contract_kind: '신규',
        },
      ],
      band: '30',
      periodFrom: '2025-12',
    });
    expect(d.checks).toMatchObject({
      same_key: true,
      area_within_3: true,
      renewal_mixed: false,
      renewal_excluded: 1,
      concentrated: true,
      top1_id: 'x',
      median_in_range: true,
    });
    expect(d.rows.find((r) => r.complex_id === 'x')!.ratio).toBeCloseTo(0.16);
    expect(d.sample).toHaveLength(4);
  });
});
