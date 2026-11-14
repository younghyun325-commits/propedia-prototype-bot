/**
 * P8 C S12 지역 목록 엔진(src/engine/regions.ts): 조건 맞는 단지 수(중심·하한, 등급 필터, 추정 없음 제외),
 * 전세가율·전환율 중앙값과 n, 3년 변동률 null, 필요 상승률 상태, 정렬 6종·방향, 필터, 빈 상태, 합성 지표 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { EstimateRow } from '../src/data/estimates';
import type { GosiFile } from '../src/data/gosi';
import type { RentCompareRow } from '../src/data/rentCompare';
import {
  REGION_SORT_KEYS,
  areaWideItems,
  computeRegions,
  dongComplexes,
  filterRegions,
  lowestComplexes,
  noMatchesAnywhere,
  sortRegions,
  type RegionsInput,
} from '../src/engine/regions';
import { forbiddenIn } from '../src/lib/wording';

const A = '1168010100'; // 역삼동
const B = '1168010600'; // 대치동
const C = '1168011000'; // 압구정동

const est = (
  complex_id: string,
  mid: number | null,
  grade: 'A' | 'B' | 'C' | null,
  band: '20' | '30' = '30',
): EstimateRow =>
  ({
    complex_id,
    area_band: band,
    target_area_m2: 84,
    B_target_man: null,
    low_man: mid === null ? null : mid * 0.9,
    mid_man: mid,
    high_man: mid === null ? null : mid * 1.1,
    grade,
    primary_method: mid === null ? null : 'M1a-same',
    range_basis: mid === null ? null : 'calibrated',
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
  complex_id: string,
  jeonse: number | null,
  conv: number | null,
  scope: 'complex' | 'dong' | null,
  bjd = A,
): RentCompareRow => ({
  complex_id,
  area_band: '30',
  bjd_code: bjd,
  jeonse_median_man: jeonse,
  jeonse_n: 3,
  jeonse_p25_man: null,
  jeonse_p75_man: null,
  wolse_deposit_median_man: null,
  jeonse_per_m2_median: null,
  jeonse_per_m2_p25: null,
  jeonse_per_m2_p75: null,
  wolse_deposit_per_m2_median: null,
  jeonse_area_median_m2: null,
  sale_area_median_m2: null,
  jeonse_renewal_n: 0,
  wolse_recent: [],
  wolse_n: 0,
  renewal_n: 0,
  conv_rate: conv,
  conv_scope: scope,
  conv_n: 3,
  flags: [],
});

const gosi: Pick<GosiFile, 'items' | 'projects' | 'by_bjd'> = {
  items: [
    {
      item_key: 'D1-01',
      doc_id: 'D1',
      item_type: 'notice',
      title: 't',
      summary: null,
      tier: 'applies',
      tier_class: 'a',
      effective_from: null,
      effective_to: null,
      target_note: null,
      pdf_page: 1,
      evidence: 'e',
      scope_type: 'BJD',
      scope_ref: [C],
      scope_note: null,
      scope_basis: 'bjd',
      bjd_codes: [C],
      review: null,
    },
    {
      item_key: 'D3-01',
      doc_id: 'D3',
      item_type: 'plan',
      title: 't',
      summary: null,
      tier: 'applies',
      tier_class: 'c',
      effective_from: null,
      effective_to: null,
      target_note: null,
      pdf_page: 1,
      evidence: 'e',
      scope_type: 'SGG',
      scope_ref: ['11680'],
      scope_note: null,
      scope_basis: 'sgg_all',
      bjd_codes: [A, B, C],
      review: null,
    },
    {
      item_key: 'D6-01',
      doc_id: 'D6',
      item_type: 'notice',
      title: 't',
      summary: null,
      tier: 'applies',
      tier_class: 'a',
      effective_from: null,
      effective_to: null,
      target_note: null,
      pdf_page: 1,
      evidence: 'e',
      scope_type: 'SIDO',
      scope_ref: ['11'],
      scope_note: null,
      scope_basis: 'city_wide',
      bjd_codes: [],
      review: null,
    },
  ],
  projects: [
    {
      project_key: 'p1',
      name: '사업1',
      aliases: [],
      project_type: 'rebuild',
      track: 'unknown',
      bjd_code: C,
      sub_stage_code: 'RB02',
      stage_label: '정비계획 입안·주민공람',
      stage_as_of: '2026-10-06',
      sub_status: null,
      stage_note: null,
      area_m2: null,
      location_text: null,
      land_use: null,
      deadlines: [
        {
          kind: 'public_review',
          title: '공람',
          starts_on: null,
          due_on: '2026-12-01',
          how_to_submit: null,
          places: [],
          evidence: null,
          pdf_page: null,
        },
      ],
      related_history: [],
      facts: [],
      doc_id: 'D1',
    },
  ],
  by_bjd: {
    [A]: { item_keys: ['D3-01'], project_keys: [] },
    [B]: { item_keys: ['D3-01'], project_keys: [] },
    [C]: { item_keys: ['D1-01', 'D3-01'], project_keys: ['p1'] },
  },
};

function input(p: Partial<RegionsInput> = {}): RegionsInput {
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
      { complex_id: 'a4', name: '역삼4', bjd_code: A },
      { complex_id: 'b1', name: '대치1', bjd_code: B },
      { complex_id: 'c1', name: '압구정1', bjd_code: C },
    ],
    estimates: [
      est('a1', 20000, 'A'),
      est('a2', 25000, 'B'),
      est('a3', 22000, 'C'),
      est('a4', null, null),
      est('a1', 10000, 'A', '20'), // 다른 평형대는 세지 않음
      est('b1', 30000, 'A'),
      est('c1', 60000, 'B'),
    ],
    rents: [
      rent('a1', 10000, 0.05, 'complex'),
      rent('a2', 15000, 0.04, 'dong'),
      rent('a3', null, 0.06, 'complex'),
    ],
    dongChange: [
      { bjd_code: A, change_pct: 12.3, n: 300 },
      { bjd_code: B, change_pct: null, n: 10 },
    ],
    changeWindow: { from: '2023-12', to: '2026-10' },
    gosi,
    band: '30',
    maxPriceMan: 23000,
    gradeABOnly: false,
    today: '2026-11-15',
    requiredGrowth: (a) => ({
      status: 'ok',
      g: a.priceMan / 1e6,
      trace: { formula: 'f', rules: [], assumptions: [], warnings: [] },
    }),
    ...p,
  };
}

const byDong = (rows: ReturnType<typeof computeRegions>) =>
  Object.fromEntries(rows.map((r) => [r.dong_name, r]));

describe('조건 맞는 단지 수', () => {
  it('중심 기준·하한 기준·등급별, 추정 없음은 세지 않고 따로', () => {
    const r = byDong(computeRegions(input()))['역삼동']!;
    // 중심 ≤ 23,000: a1(20,000 A), a3(22,000 C) / 하한(×0.9) ≤ 23,000: a1, a2(22,500), a3
    expect(r.matches.mid_basis).toBe(2);
    expect(r.matches.low_basis).toBe(3);
    expect(r.matches.by_grade).toEqual({ A: 1, B: 0, C: 1 });
    expect(r.matches.no_estimate).toBe(1);
    expect(r.matches.estimated).toBe(3);
  });
  it('등급 A·B만 셈', () => {
    const r = byDong(computeRegions(input({ gradeABOnly: true })))['역삼동']!;
    expect(r.matches.mid_basis).toBe(1);
    expect(r.matches.low_basis).toBe(2);
    expect(r.matches.by_grade).toEqual({ A: 1, B: 0, C: 0 });
  });
  it('최대 매입가가 없으면 조건 필터 없이(null)', () => {
    const r = byDong(computeRegions(input({ maxPriceMan: null })))['역삼동']!;
    expect(r.matches.mid_basis).toBeNull();
    expect(r.matches.low_basis).toBeNull();
    expect(r.required_g).toEqual({ status: 'no_funding' });
  });
});

describe('사실 지표', () => {
  it('추정 시세 중앙값과 행 수', () => {
    const r = byDong(computeRegions(input()))['역삼동']!;
    expect(r.median_price).toEqual({ value: 22000, n: 3 });
  });
  it('전세가율: 전세 중앙값과 추정 중심이 둘 다 있는 행만', () => {
    const r = byDong(computeRegions(input()))['역삼동']!;
    // a1 10000/20000 = 0.5, a2 15000/25000 = 0.6 → 중앙값 0.55
    expect(r.jeonse_ratio.n).toBe(2);
    expect(r.jeonse_ratio.value).toBeCloseTo(0.55);
  });
  it('전환율: 단지 기준(complex) 행만', () => {
    const r = byDong(computeRegions(input()))['역삼동']!;
    expect(r.conv_rate).toEqual({ value: 0.055, n: 2 });
  });
  it('3년 변동률: null은 그대로', () => {
    const rows = byDong(computeRegions(input()));
    expect(rows['역삼동']!.change_3y).toEqual({ value: 12.3, n: 300 });
    expect(rows['대치동']!.change_3y.value).toBeNull();
    expect(rows['압구정동']!.change_3y).toEqual({ value: null, n: 0 });
  });
});

describe('필요 연 상승률', () => {
  // P10 A-4: 기준이 '조건 맞는 단지×평형대 중앙값'으로 바뀌어, 조건 맞는 행이 없는 동은 no_matches(계산 안 함)
  it('조건 맞는 행이 없는 동은 계산하지 않고 no_matches', () => {
    let calls = 0;
    const rows = byDong(
      computeRegions(
        input({
          requiredGrowth: (p) => {
            calls++;
            return {
              status: 'ok',
              g: p.priceMan,
              trace: { formula: '', rules: [], assumptions: [], warnings: [] },
            };
          },
        }),
      ),
    );
    expect(rows['대치동']!.required_g).toEqual({ status: 'no_matches' });
    expect(rows['압구정동']!.required_g).toEqual({ status: 'no_matches' });
    expect(rows['역삼동']!.required_g.status).toBe('ok');
    expect(calls).toBe(1);
  });
  it('추정이 없으면 no_price, 엔진이 pending이면 그대로', () => {
    const rows = byDong(
      computeRegions(
        input({
          estimates: [est('a1', 20000, 'A')],
          requiredGrowth: () => ({ status: 'pending', ruleKeys: ['x'] }),
        }),
      ),
    );
    expect(rows['역삼동']!.required_g).toEqual({ status: 'pending', ruleKeys: ['x'] });
    expect(rows['대치동']!.required_g).toEqual({ status: 'no_price' });
  });
});

describe('계획·사업 고시', () => {
  it('동에만 붙은 항목(구 전체·시 전체 제외), 사업 단계별, 진행 중 기한', () => {
    const rows = byDong(computeRegions(input()));
    expect(rows['압구정동']!.gosi).toMatchObject({
      applies_by_class: { a: 1, b: 0, c: 0 },
      projects_by_stage: { '정비계획 입안·주민공람': 1 },
      open_deadlines: 1,
      count: 2,
    });
    expect(rows['역삼동']!.gosi.count).toBe(0);
    expect(areaWideItems(gosi).map((i) => i.item_key)).toEqual(['D3-01', 'D6-01']);
  });
  it('고시 데이터가 없어도 계산한다(0)', () => {
    const r = byDong(computeRegions(input({ gosi: null })))['압구정동']!;
    expect(r.gosi.count).toBe(0);
  });
});

describe('정렬·필터', () => {
  const rows = computeRegions(input());
  const names = (xs: { dong_name: string }[]) => xs.map((x) => x.dong_name);
  it('정렬 7종(P9 필요한 내 돈 포함)과 오름·내림, 값 없음은 방향과 상관없이 뒤', () => {
    expect(REGION_SORT_KEYS).toEqual([
      'matches',
      'median_price',
      'jeonse_ratio',
      'change_3y',
      'gosi',
      'name',
      'funds_needed',
    ]);
    expect(names(sortRegions(rows, 'matches', 'desc'))).toEqual(['역삼동', '대치동', '압구정동']);
    expect(names(sortRegions(rows, 'matches', 'asc'))).toEqual(['대치동', '압구정동', '역삼동']);
    expect(names(sortRegions(rows, 'median_price', 'desc'))).toEqual([
      '압구정동',
      '대치동',
      '역삼동',
    ]);
    expect(names(sortRegions(rows, 'median_price', 'asc'))).toEqual([
      '역삼동',
      '대치동',
      '압구정동',
    ]);
    expect(names(sortRegions(rows, 'jeonse_ratio', 'asc'))).toEqual([
      '역삼동',
      '대치동',
      '압구정동',
    ]);
    expect(names(sortRegions(rows, 'jeonse_ratio', 'desc'))).toEqual([
      '역삼동',
      '대치동',
      '압구정동',
    ]);
    expect(names(sortRegions(rows, 'change_3y', 'asc'))[0]).toBe('역삼동');
    expect(names(sortRegions(rows, 'change_3y', 'desc'))[0]).toBe('역삼동');
    expect(names(sortRegions(rows, 'gosi', 'desc'))[0]).toBe('압구정동');
    expect(names(sortRegions(rows, 'gosi', 'asc')).at(-1)).toBe('압구정동');
    expect(names(sortRegions(rows, 'name', 'asc'))).toEqual(['대치동', '압구정동', '역삼동']);
    expect(names(sortRegions(rows, 'name', 'desc'))).toEqual(['역삼동', '압구정동', '대치동']);
  });
  it('필터: 고시 있는 동만 / 조건 맞는 단지 있는 동만 / 둘 다', () => {
    expect(names(filterRegions(rows, { gosiOnly: true, matchesOnly: false }))).toEqual([
      '압구정동',
    ]);
    expect(names(filterRegions(rows, { gosiOnly: false, matchesOnly: true }))).toEqual(['역삼동']);
    expect(filterRegions(rows, { gosiOnly: true, matchesOnly: true })).toEqual([]);
    expect(filterRegions(rows, { gosiOnly: false, matchesOnly: false })).toHaveLength(3);
    // 최대 매입가가 없으면 '조건 맞는 단지' 필터는 적용하지 않는다
    expect(
      filterRegions(computeRegions(input({ maxPriceMan: null })), {
        gosiOnly: false,
        matchesOnly: true,
      }),
    ).toHaveLength(3);
  });
});

describe('단지 목록과 빈 상태', () => {
  it('동 단지 목록: 중심 ≤ 최대 매입가, 추정 시세 낮은 순, 전세가율', () => {
    const list = dongComplexes(input(), A);
    expect(list.map((c) => c.name)).toEqual(['역삼1', '역삼3']);
    expect(list[0]!.jeonse_ratio).toBeCloseTo(0.5);
  });
  it('어느 동에도 없으면 빈 상태 + 낮은 단지 5곳과 차액', () => {
    const x = input({ maxPriceMan: 15000 });
    const rows = computeRegions(x);
    expect(noMatchesAnywhere(rows)).toBe(true);
    const low = lowestComplexes(x);
    expect(low.map((c) => c.complex_id)).toEqual(['a1', 'a3', 'a2', 'b1', 'c1']);
    expect(low[0]!.over_by).toBe(5000);
    expect(noMatchesAnywhere(computeRegions(input()))).toBe(false);
    expect(noMatchesAnywhere(computeRegions(input({ maxPriceMan: null })))).toBe(false);
  });
});

describe('합성 지표·판단 문구 없음', () => {
  it('결과 행 어디에도 score·rank 키가 없다', () => {
    const keys = (v: unknown): string[] =>
      Array.isArray(v)
        ? v.flatMap(keys)
        : v && typeof v === 'object'
          ? Object.entries(v).flatMap(([k, x]) => [k, ...keys(x)])
          : [];
    const all = keys(computeRegions(input()));
    expect(all.filter((k) => /score|rank|composite|index_value/i.test(k))).toEqual([]);
  });
  it('S12 화면 파일에 쓰면 안 되는 말이 없다(추천·유망·저평가·살 만한·호재·수혜)', () => {
    const src = fs
      .readFileSync(path.resolve(__dirname, '../src/pages/analyze/S12RegionsPage.tsx'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    expect(forbiddenIn(src)).toEqual([]);
    for (const w of ['추천', '유망', '저평가', '살 만한', '호재', '수혜'])
      expect(forbiddenIn(w)).toEqual([w]);
  });
});
