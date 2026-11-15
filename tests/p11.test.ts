/**
 * P11 순수 함수: A-1 보증금 ≥ 추정 시세(경계·집계·정렬 제외·문구), A-2 오피스텔 합치기(2년 문턱·override),
 * A-3 이름 없음 표시·검색, A-4 열 선택, B-2 대시보드 설정, B-3 지번 주소·장소·링크(쿼리 키 하나),
 * C-1 운영 라우트·dist 검사, C-3 기준일 60일 경계.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  combinedRows,
  computeRegions,
  depositGeRows,
  dongComplexes,
  lowestComplexes,
  sortRegions,
  type RegionsInput,
  type RentRow,
} from '../src/engine/regions';
import { depositRatio, isDepositGe, isDepositNear } from '../src/engine/regionFlags';
import { DEPOSIT_GE_NOTES, depositGeTitle, depositNearText } from '../src/lib/depositNotes';
import {
  addressFromPnu,
  buildDashboardLink,
  placeForComplex,
  type DashboardConfig,
} from '../src/engine/placeAddress';
import {
  DEFAULT_DASHBOARD_URL,
  dashboardConfig,
  resolveDashboardBase,
} from '../src/config/dashboard';
import {
  autoMergeable,
  groupOfficetels,
  overrideDecision,
  MERGE_BUILD_YEAR_TOLERANCE,
  type OffiTradeRecord,
} from '../scripts/officetel/group';
import { parseOfficetelOverrides, readOfficetelOverrides } from '../scripts/officetel/overrides';
import { isJibunOnlyName, officetelDisplayName, JIBUN_ONLY_NOTE } from '../src/lib/officetelNotes';
import { searchAll } from '../src/lib/estimateView';
import {
  columnTier,
  defaultOptionalColumns,
  toggleColumn,
  visibleColumns,
} from '../src/lib/regionColumns';
import { daysBetween, isStale, monthEnd, dataDates, STALE_DAYS } from '../src/lib/dataDates';
import { buildRoutes, DEV_PATHS } from '../src/router';
import { checkDist } from '../scripts/check-dist';
import { depositGeCheck } from '../scripts/diag/jeonse-ratio';
import { makePlaceLookup } from '../src/lib/placeView';
import type { RouteObject } from 'react-router-dom';
import type { OfficetelComplex } from '../src/data/officetel';
import type { Complex } from '../src/data/gangnam';

// ── A-1 ────────────────────────────────────────────────────────

const A = '1168010100';
const rent = (complex_id: string, jeonse: number | null): RentRow => ({
  complex_id,
  area_band: '30',
  bjd_code: A,
  jeonse_median_man: jeonse,
  jeonse_per_m2_median: null,
  jeonse_per_m2_p25: null,
  jeonse_per_m2_p75: null,
  wolse_deposit_per_m2_median: null,
  jeonse_n: 5,
  jeonse_p25_man: null,
  jeonse_p75_man: null,
  wolse_deposit_median_man: null,
  jeonse_area_median_m2: 84,
  sale_area_median_m2: 84,
  jeonse_renewal_n: 0,
  wolse_recent: [],
  wolse_n: 0,
  renewal_n: 0,
  conv_rate: null,
  conv_scope: null,
  conv_n: 0,
  flags: [],
});
const est = (complex_id: string, mid: number) => ({
  complex_id,
  area_band: '30',
  target_area_m2: 84,
  low_man: mid * 0.9,
  mid_man: mid,
  high_man: mid * 1.1,
  grade: 'B' as const,
  n_comps: 4,
});
/** 비율: ge12 1.2 · ge10 1.0(경계) · near8 0.8(경계) · near99 0.99 · low5 0.5 */
function a1Input(p: Partial<RegionsInput> = {}): RegionsInput {
  const ids: [string, number][] = [
    ['ge12', 12000],
    ['ge10', 10000],
    ['near8', 8000],
    ['near99', 9900],
    ['low5', 5000],
  ];
  return {
    dongs: [{ bjd_code: A, dong_name: '역삼동' }],
    complexes: ids.map(([id]) => ({ complex_id: id, name: id, bjd_code: A })),
    estimates: ids.map(([id]) => est(id, 10000)),
    rents: ids.map(([id, j]) => rent(id, j)),
    dongChange: [],
    changeWindow: null,
    gosi: null,
    band: '30',
    maxPriceMan: 100000,
    gradeABOnly: false,
    requiredGrowth: null,
    today: '2026-11-15',
    mode: 'jeonse',
    equityMan: 100000,
    acqCostRate: null,
    wolseUserDepositMan: null,
    ...p,
  };
}

describe('P11 A-1 받을 보증금 ≥ 추정 시세', () => {
  it('비율 경계: 1.0은 포함(ge), 0.8은 near에 포함, 1.0은 near 아님', () => {
    expect(depositRatio(10000, 10000)).toBe(1);
    expect(isDepositGe(1)).toBe(true);
    expect(isDepositGe(0.9999)).toBe(false);
    expect(isDepositNear(0.8)).toBe(true);
    expect(isDepositNear(0.7999)).toBe(false);
    expect(isDepositNear(1)).toBe(false);
    expect(depositRatio(null, 10000)).toBeNull();
    expect(depositRatio(5000, 0)).toBeNull();
  });

  it('조건 맞음 건수에서 빼고 따로 센다(1.0 경계 포함), 0.8 행은 남는다', () => {
    const [r] = computeRegions(a1Input());
    expect(r!.matches.deposit_ge_estimate).toBe(2);
    expect(r!.matches.mid_basis).toBe(3);
    expect(r!.matches.low_basis).toBe(3);
    // 실거주 모드에는 생기지 않는다
    const [live] = computeRegions(a1Input({ mode: 'live' }));
    expect(live!.matches.deposit_ge_estimate).toBe(0);
    expect(live!.matches.mid_basis).toBe(5);
  });

  it('필요한 내 돈 적은 순(단지 목록·빈 상태·함께 보기)에서 빠진다', () => {
    const x = a1Input();
    const list = dongComplexes(x, A).map((m) => m.complex_id);
    expect(list).not.toContain('ge12');
    expect(list).not.toContain('ge10');
    expect(list[0]).toBe('near99');
    expect(lowestComplexes(x).map((m) => m.complex_id)).not.toContain('ge10');
    const res = combinedRows(
      { apartment: x },
      { types: ['apartment'], grade: null, bjd: null, matchesOnly: false },
    );
    expect(res.rows.map((r) => r.complex_id)).toEqual(['near99', 'near8', 'low5']);
    expect(res.deposit_ge.map((r) => r.complex_id).sort()).toEqual(['ge10', 'ge12']);
    expect(res.subtotals.apartment.matches).toBe(3);
    expect(res.deposit_ge_by_type.apartment).toBe(2);
  });

  it('동 필요한 내 돈 중앙값과 정렬도 ge 행을 뺀 값', () => {
    const [r] = computeRegions(a1Input());
    // 남은 행 보증금 9900·8000·5000 → 중앙값 8000, 추정 중심 10000 → 2000
    expect(r!.funds!.deposit_man).toBe(8000);
    expect(r!.funds!.value).toBe(2000);
    const sorted = sortRegions([r!], 'funds_needed', 'asc');
    expect(sorted[0]!.funds!.value).toBe(2000);
  });

  it('depositGeRows: 묶음에 보일 행(동·이름 순), 비율과 flag', () => {
    const g = depositGeRows(a1Input());
    expect(g.map((r) => r.complex_id)).toEqual(['ge10', 'ge12']);
    expect(g[0]!.deposit_ratio).toBe(1);
    expect(g[0]!.flags).toContain('deposit_ge_estimate');
    expect(depositGeRows(a1Input({ mode: 'live' }))).toEqual([]);
  });

  it('0.8 ≤ 비율 < 1.0 문구와 묶음 문구(사실만)', () => {
    expect(depositNearText(0.8)).toBe('보증금이 추정 시세의 80%예요');
    expect(depositNearText(0.999)).toBe('보증금이 추정 시세의 99%예요');
    expect(depositGeTitle(3)).toBe('받을 보증금이 추정 시세 이상인 곳 3곳');
    expect(DEPOSIT_GE_NOTES[0]).toBe(
      '받을 보증금이 추정 시세보다 많거나 같아요. 이 가격에 팔면 보증금을 다 돌려주지 못할 수 있어요.',
    );
    expect(DEPOSIT_GE_NOTES[1]).toBe(
      '추정 시세와 보증금 모두 추정치예요. 근거를 열어 사례 수를 확인해 주세요.',
    );
  });

  it('월세 모드는 월세 보증금으로 다시 판정한다', () => {
    const x = a1Input({ mode: 'wolse', wolseUserDepositMan: 10000 });
    expect(computeRegions(x)[0]!.matches.deposit_ge_estimate).toBe(5);
    expect(
      computeRegions(a1Input({ mode: 'wolse', wolseUserDepositMan: 3000 }))[0]!.matches
        .deposit_ge_estimate,
    ).toBe(0);
  });

  it('diag depositGeCheck: 판정 1~5(월세 섞임은 원자료로 다시 센다)', () => {
    const rows = depositGeCheck({
      asset: 'apartment',
      complexes: new Map([['ge12', { name: '가', dong_name: '역삼동' }]]),
      estimates: [
        {
          ...est('ge12', 10000),
          grade: 'C',
          primary_method: 'M1a-same',
          comps: [{ contract_date: '2026-09-01' }],
        },
      ],
      rentRows: [{ ...rent('ge12', 12000), jeonse_n: 2 }],
      rawRents: [
        {
          complex_id: 'ge12',
          area_m2: 84,
          monthly_man: 0,
          contract_date: '2026-03-01',
          contract_kind: '신규',
        },
        {
          complex_id: 'ge12',
          area_m2: 84,
          monthly_man: 0,
          contract_date: '2026-04-01',
          contract_kind: '신규',
        },
        {
          complex_id: 'ge12',
          area_m2: 84,
          monthly_man: 50,
          contract_date: '2026-04-01',
          contract_kind: '신규',
        },
      ],
      periodFrom: '2025-12',
      renewalSplit: true,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.ratio).toBeCloseTo(1.2);
    expect(rows[0]!.checks).toEqual({
      jeonse_n_ge3: false,
      grade_b_or_better: false,
      area_gap_ok: true,
      no_wolse_mixed: true,
      periods_overlap: true,
    });
    expect(rows[0]!.recount).toEqual({ jeonse: 2, wolse: 1 });
  });
});

// ── A-2 ────────────────────────────────────────────────────────

const ot = (p: Partial<OffiTradeRecord> = {}): OffiTradeRecord => ({
  building_name: '에스케이허브',
  bjd_code: A,
  dong_name: '역삼동',
  build_year: 2004,
  area_m2: 30,
  floor: 5,
  price_man: 20000,
  contract_date: '2026-01-01',
  deal_type: '중개거래',
  cancelled: false,
  jibun: '708-26',
  pnu: '1168010100107080026',
  ...p,
});

describe('P11 A-2 오피스텔 합치기', () => {
  it('건축연도 최빈값 차이 2년까지 합치고 3년이면 나눈다', () => {
    expect(MERGE_BUILD_YEAR_TOLERANCE).toBe(2);
    expect(autoMergeable('에스케이허브', 2004, '에스케이허브젠', 2006)).toBe(true);
    expect(autoMergeable('에스케이허브', 2004, '에스케이허브젠', 2007)).toBe(false);
    const two = groupOfficetels(
      [ot(), ot(), ot({ building_name: '에스케이허브젠', build_year: 2006 })],
      [],
    );
    expect(two.complexes).toHaveLength(1);
    expect(two.merges[0]!.decided_by).toBe('auto');
    expect(two.merges[0]!.evidence.map((e) => e.build_year_mode)).toEqual([2004, 2006]);
    const three = groupOfficetels(
      [ot(), ot(), ot({ building_name: '에스케이허브젠', build_year: 2007 })],
      [],
    );
    expect(three.complexes).toHaveLength(2);
  });

  it('override split이 자동 규칙보다 우선, merge는 자동 규칙이 나눠도 합친다, null이면 자동', () => {
    const trades = [ot(), ot(), ot({ building_name: '에스케이허브젠', build_year: 2005 })];
    const split = groupOfficetels(
      trades,
      [],
      [],
      [{ names: ['에스케이허브', '에스케이허브젠'], bjd_code: A, decision: 'split' }],
    );
    expect(split.complexes).toHaveLength(2);
    expect(split.splits).toHaveLength(1);
    const nul = groupOfficetels(
      trades,
      [],
      [],
      [{ names: ['에스케이허브', '에스케이허브젠'], bjd_code: A, decision: null }],
    );
    expect(nul.complexes).toHaveLength(1);
    const far = [ot(), ot(), ot({ building_name: '에스케이허브젠', build_year: 2010 })];
    const merge = groupOfficetels(
      far,
      [],
      [],
      [{ names: ['에스케이허브', '에스케이허브젠'], bjd_code: A, decision: 'merge' }],
    );
    expect(merge.complexes).toHaveLength(1);
    expect(merge.merges[0]!.decided_by).toBe('override');
    // 다른 법정동의 결정은 쓰지 않는다
    expect(
      overrideDecision(
        [{ names: ['a', 'b'], bjd_code: '1168010500', decision: 'split' }],
        A,
        'a',
        'b',
      ),
    ).toBeNull();
  });

  it('대표 PNU = 실거래 PNU 최빈값', () => {
    const g = groupOfficetels(
      [ot(), ot(), ot({ pnu: '1168010100108310045', jibun: '831-45' })],
      [],
    );
    expect(g.complexes[0]!.pnu).toBe('1168010100107080026');
    expect(g.complexes[0]!.pnu_distinct).toBe(2);
  });

  it('officetel-overrides.yaml: 두 쌍이 decision null로 들어 있고 형식 오류는 막는다', () => {
    const o = readOfficetelOverrides();
    expect(o).toHaveLength(2);
    expect(o.every((x) => x.decision === null)).toBe(true);
    expect(o.map((x) => x.names[0])).toEqual(['에스케이허브', 'LG선릉에클라트B']);
    expect(() => parseOfficetelOverrides("- names: ['a']\n  bjd_code: '1168010100'\n")).toThrow();
    expect(() =>
      parseOfficetelOverrides("- names: ['a','b']\n  bjd_code: '1168010100'\n  decision: maybe\n"),
    ).toThrow();
  });
});

// ── A-3 ────────────────────────────────────────────────────────

const offi = (p: Partial<OfficetelComplex>): OfficetelComplex => ({
  officetel_id: 'OF-1168010100-aaaaaaaa',
  name: '(96)',
  name_norm: '지번96',
  name_variants: ['(96)'],
  bjd_code: A,
  dong_name: '역삼동',
  build_year: 2020,
  trade_count_36m: 0,
  rent_count_36m: 3,
  direct_deal_36m: 0,
  area_m2: { min: 20, max: 25, median: 22 },
  floor: null,
  area_bands: ['O1'],
  pnu: '1168010100100960000',
  ...p,
});

describe('P11 A-3 이름 없이 지번만 있는 오피스텔', () => {
  it('표시 "이름 없음 · 지번 96", 안내 문구', () => {
    expect(isJibunOnlyName(offi({}))).toBe(true);
    expect(officetelDisplayName(offi({}))).toBe('이름 없음 · 지번 96');
    expect(officetelDisplayName(offi({ name: '(143-19)', name_norm: '지번143-19' }))).toBe(
      '이름 없음 · 지번 143-19',
    );
    expect(officetelDisplayName(offi({ name: '쉐르빌', name_norm: '쉐르빌' }))).toBe('쉐르빌');
    expect(JIBUN_ONLY_NOTE).toBe('단지 이름이 없는 거래를 지번으로 묶었어요');
  });
  it('검색: "지번 96"으로 찾고 결과 이름은 표시 이름', () => {
    const hits = searchAll([], [offi({})], '지번 96');
    expect(hits).toHaveLength(1);
    expect(hits[0]!.name).toBe('이름 없음 · 지번 96');
    expect(searchAll([], [offi({})], '이름 없음')).toHaveLength(1);
  });
});

// ── A-4 ────────────────────────────────────────────────────────

describe('P11 A-4 S12 열 선택', () => {
  const live = { mode: 'live' as const, officetel: false };
  const jeonse = { mode: 'jeonse' as const, officetel: false };
  it('기본: 늘 보임 + 전세가율·필요 상승률, 숨김 열은 없음', () => {
    expect(visibleColumns(live, undefined)).toEqual([
      'dong',
      'matches',
      'median_price',
      'jeonse_ratio',
      'required_g',
      'gosi',
    ]);
    expect(visibleColumns(jeonse, undefined)).toEqual([
      'dong',
      'matches',
      'median_price',
      'funds',
      'jeonse_ratio',
      'required_g',
      'gosi',
    ]);
  });
  it('늘 보이는 열은 끌 수 없다(저장 값이 비어도 보인다)', () => {
    expect(toggleColumn(live, undefined, 'dong')).toEqual(defaultOptionalColumns(live));
    expect(visibleColumns(live, [])).toEqual(['dong', 'matches', 'median_price', 'gosi']);
    expect(visibleColumns(jeonse, [])).toEqual(['dong', 'matches', 'funds', 'gosi']);
    expect(columnTier('funds', jeonse)).toBe('always');
  });
  it('켜고 끄기, 오피스텔이면 3년 변동률 두 열 없음', () => {
    const on = toggleColumn(live, undefined, 'conv_rate');
    expect(on).toEqual(['jeonse_ratio', 'required_g', 'conv_rate']);
    expect(visibleColumns(live, on)).toContain('conv_rate');
    const off = toggleColumn(live, on, 'jeonse_ratio');
    expect(visibleColumns(live, off)).not.toContain('jeonse_ratio');
    const o = { mode: 'live' as const, officetel: true };
    expect(visibleColumns(o, ['change_3y', 'jeonse_change_3y'])).not.toContain('change_3y');
  });
});

// ── B-2·B-3 ───────────────────────────────────────────────────

const CFG: DashboardConfig = {
  base: 'https://propedia-prototype.vercel.app',
  lookupPath: '/lookup.html',
  addressParam: 'q',
};

describe('P11 B-2 대시보드 설정', () => {
  it('환경변수 있음·없음·끝 슬래시', () => {
    expect(resolveDashboardBase(undefined)).toBe(DEFAULT_DASHBOARD_URL);
    expect(resolveDashboardBase('')).toBe(DEFAULT_DASHBOARD_URL);
    expect(resolveDashboardBase('http://localhost:8000')).toBe('http://localhost:8000');
    expect(resolveDashboardBase('http://localhost:8000/')).toBe('http://localhost:8000');
    expect(resolveDashboardBase('https://x.example.com///')).toBe('https://x.example.com');
    expect(resolveDashboardBase('javascript:alert(1)')).toBe(DEFAULT_DASHBOARD_URL);
    expect(dashboardConfig('http://127.0.0.1:8000/')).toEqual({
      base: 'http://127.0.0.1:8000',
      lookupPath: '/lookup.html',
      addressParam: 'q',
    });
  });
});

describe('P11 B-3 지번 주소', () => {
  it('일반·부번·산·앞자리 0', () => {
    expect(addressFromPnu('1168011000105270000', '압구정동')).toEqual({
      address: '서울특별시 강남구 압구정동 527',
      pnu: '1168011000105270000',
    });
    expect(addressFromPnu('1168011000105270001', '압구정동').address).toBe(
      '서울특별시 강남구 압구정동 527-1',
    );
    expect(addressFromPnu('1168011400200120000', '일원동').address).toBe(
      '서울특별시 강남구 일원동 산 12',
    );
    expect(addressFromPnu('1168010100100090007', '역삼동').address).toBe(
      '서울특별시 강남구 역삼동 9-7',
    );
  });
  it('강남구 밖·형식 오류·동 이름 오류는 null과 사유', () => {
    expect(addressFromPnu('1165010100105270000', '서초동')).toEqual({
      address: null,
      reason: 'out_of_gangnam',
    });
    expect(addressFromPnu('116801100010527', '압구정동')).toEqual({
      address: null,
      reason: 'pnu_format',
    });
    expect(addressFromPnu('1168011000305270000', '압구정동').address).toBeNull();
    expect(addressFromPnu('1168011000105270000', '압구정').address).toBeNull();
    expect(addressFromPnu('1168011000100000000', '압구정동')).toEqual({
      address: null,
      reason: 'lot_number_zero',
    });
  });
  it('대시보드 JIBUN_RE 형식과 맞다', () => {
    const RE =
      /^\s*(?:서울(?:특별시|시)?\s*)?([가-힣]+구)\s*([가-힣0-9]+동)\s*(산\s*)?(\d{1,4})(?:\s*-\s*(\d{1,4}))?\s*(?:번지)?\s*$/;
    for (const p of ['1168011000105270000', '1168011000105270001', '1168011400200120000'])
      expect(
        RE.test(addressFromPnu(p, p.startsWith('11680114') ? '일원동' : '압구정동').address!),
      ).toBe(true);
  });
  it('placeForComplex: 아파트 대표 필지, 오피스텔 대표 PNU → 실거래 최빈값 → 없음', () => {
    expect(
      placeForComplex({
        asset_type: 'apartment',
        source: 'kapt',
        pnu: '1168011000105270000',
        dong_name: '압구정동',
      }),
    ).toMatchObject({ address: '서울특별시 강남구 압구정동 527', basis: 'kapt_representative' });
    expect(
      placeForComplex({
        asset_type: 'apartment',
        source: 'rtms_only',
        pnu: '1168011000105280000',
        dong_name: '압구정동',
      }),
    ).toMatchObject({ basis: 'trade_jibun' });
    expect(
      placeForComplex({
        asset_type: 'apartment',
        source: 'kapt',
        pnu: null,
        dong_name: '압구정동',
      }),
    ).toEqual({ address: null, reason: 'no_pnu' });
    expect(
      placeForComplex({ asset_type: 'officetel', pnu: '1168010100107080026', dong_name: '역삼동' }),
    ).toMatchObject({ address: '서울특별시 강남구 역삼동 708-26', basis: 'trade_mode' });
    expect(
      placeForComplex({
        asset_type: 'officetel',
        pnu: null,
        dong_name: '역삼동',
        trade_pnus: ['1168010100108310045', '1168010100107080026', '1168010100107080026'],
      }),
    ).toMatchObject({
      address: '서울특별시 강남구 역삼동 708-26',
      warnings: ['trade_pnu_multiple'],
    });
    expect(placeForComplex({ asset_type: 'officetel', pnu: null, dong_name: '역삼동' })).toEqual({
      address: null,
      reason: 'no_pnu',
    });
  });
  it('makePlaceLookup: 아파트·오피스텔 id로 찾고 모르는 id는 null', () => {
    const look = makePlaceLookup(
      [
        {
          complex_id: 'kapt:1',
          source: 'kapt',
          pnu: '1168011000105270000',
          dong_name: '압구정동',
        } as Pick<Complex, 'complex_id' | 'source' | 'pnu' | 'dong_name'>,
      ],
      [offi({})],
    );
    expect(look('kapt:1').address).toBe('서울특별시 강남구 압구정동 527');
    expect(look('OF-1168010100-aaaaaaaa').address).toBe('서울특별시 강남구 역삼동 96');
    expect(look('nope').address).toBeNull();
  });
});

describe('P11 B-3 대시보드 링크', () => {
  it('한글·공백·하이픈 인코딩, 쿼리 키는 하나뿐', () => {
    const url = buildDashboardLink({ address: '서울특별시 강남구 압구정동 527-1' }, CFG);
    expect(url).toBe(
      `https://propedia-prototype.vercel.app/lookup.html?q=${encodeURIComponent('서울특별시 강남구 압구정동 527-1')}`,
    );
    const u = new URL(url);
    expect([...u.searchParams.keys()]).toEqual(['q']);
    expect(u.searchParams.get('q')).toBe('서울특별시 강남구 압구정동 527-1');
    expect(u.hash).toBe('');
    expect(url).not.toMatch(/[ 가-힣]/);
    expect(new URL(buildDashboardLink({ address: 'a&b=c#d' }, CFG)).searchParams.get('q')).toBe(
      'a&b=c#d',
    );
  });
  it('입력은 {address} 하나뿐(다른 필드는 타입 오류, 런타임에도 쓰지 않음)', () => {
    const extra = { address: '서울특별시 강남구 압구정동 527', cashMan: 987654 };
    // @ts-expect-error 다른 필드를 넘기면 타입 오류
    const url = buildDashboardLink(extra, CFG);
    expect(url).not.toContain('987654');
    expect([...new URL(url).searchParams.keys()]).toEqual(['q']);
  });
});

// ── C-1·C-3 ───────────────────────────────────────────────────

const allPaths = (rs: RouteObject[]): string[] =>
  rs.flatMap((r) => [...(r.path ? [r.path] : []), ...allPaths(r.children ?? [])]);

describe('P11 C-1 운영 빌드에서 /dev 라우트 없음', () => {
  it('buildRoutes(false)에는 /dev가 없고 true에는 있다(S13 포함)', () => {
    const prod = allPaths(buildRoutes(false));
    expect(prod.filter((p) => p.startsWith('/dev'))).toEqual([]);
    expect(prod).toContain('/analyze/map');
    expect(prod).toContain('*');
    const dev = allPaths(buildRoutes(true));
    for (const p of DEV_PATHS) expect(dev).toContain(p);
  });
  it('checkDist: /dev 문자열·evals·검수 파일을 찾아낸다', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p11-dist-'));
    fs.mkdirSync(path.join(d, 'assets'));
    fs.writeFileSync(path.join(d, 'assets', 'a.js'), 'const x="/analyze/map";');
    expect(checkDist(d)).toEqual([]);
    fs.writeFileSync(path.join(d, 'assets', 'b.js'), 'const r="/dev/rules";');
    fs.writeFileSync(path.join(d, 'gosi-review.yaml'), 'x');
    fs.mkdirSync(path.join(d, 'evals'));
    fs.writeFileSync(path.join(d, 'evals', 'price_backtest.json'), '{}');
    const hits = checkDist(d);
    expect(hits.some((h) => h.needle === '/dev/rules')).toBe(true);
    expect(hits.some((h) => h.file === 'gosi-review.yaml')).toBe(true);
    expect(hits.some((h) => h.file.includes('price_backtest'))).toBe(true);
    fs.rmSync(d, { recursive: true, force: true });
  });
});

describe('P11 C-3 데이터 기준일', () => {
  it('60일은 오래되지 않음, 61일부터 오래됨', () => {
    expect(STALE_DAYS).toBe(60);
    expect(daysBetween('2026-09-16', '2026-11-15')).toBe(60);
    expect(isStale('2026-09-16', '2026-11-15')).toBe(false);
    expect(isStale('2026-09-15', '2026-11-15')).toBe(true);
    expect(isStale(null, '2026-11-15')).toBe(false);
  });
  it('기준월은 그 달 마지막 날로 비교', () => {
    expect(monthEnd('2026-09')).toBe('2026-09-30');
    expect(monthEnd('2024-02')).toBe('2024-02-29');
    const d = dataDates(
      {
        estimatesBaseMonth: '2026-10',
        ratesLastMonth: '2026-08',
        gosiGeneratedAt: '2026-11-14T15:30:00Z',
      },
      '2026-11-15',
    );
    expect(d.map((x) => [x.key, x.shown, x.stale])).toEqual([
      ['estimates', '2026-10', false],
      ['rates', '2026-08', true],
      ['gosi', '2026-11-15', false],
    ]);
  });
});
