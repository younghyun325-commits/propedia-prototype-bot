/**
 * P12 순수 함수: A store migrate·기본값·옛 키 삭제·S01 필수 조건·returnTo, B rent-ranges 계산(신규만·5건 문턱·분위·
 * 보증금 구간 경계·자치구 합계)·기준치 문구·동 검색, C 교육 항목·'빼고 볼 매물' 삭제, 금지어.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ANALYSIS_STORE_VERSION,
  assetViewOf,
  emptySections,
  hasAnyInput,
  listingAssetTypes,
  listingUse,
  migrateAnalysisState,
  useAnalysisStore,
} from '../src/store/analysis';
import { missingFields } from '../src/store/validation';
import { EDUCATION_IDS } from '../src/config/preferences';
import { RANGE_PARAMS, buildRentRanges, depositBin, quartiles } from '../scripts/rents/ranges';
import type { RangeRecord } from '../scripts/rents/ranges';
import { checkRentRangesFile, toRentRangesFile } from '../scripts/build-rent-ranges';
import { RentRangesFileSchema } from '../src/data/rentRanges';
import {
  baselineLines,
  dongRangeRows,
  jeonseLine,
  noDataSggText,
  wolseLine,
} from '../src/lib/rentRangeView';
import { searchAll } from '../src/lib/estimateView';
import { FORBIDDEN_WORDS, forbiddenIn } from '../src/lib/wording';
import { columnAvailable } from '../src/lib/regionColumns';
import type { Complex } from '../src/data/gangnam';

const ROOT = path.resolve(__dirname, '..');

// ── A-1 store migrate ───────────────────────────────────────────
describe('P12 A-1 store migrate(v2 → v3)', () => {
  const v2 = (over: Record<string, unknown>) => ({
    conditions: {
      dealType: 'sale',
      propertyType: 'apt',
      sizeBand: '30',
      regions: ['11680'],
      preferences: ['station_10min', 'elementary'],
      exclusions: ['basement_rooftop'],
    },
    funding: { cashMan: 10000 },
    opportunity: { holdYears: 7, jeonseDepositMan: 50000 },
    regions: { band: '30', combinedType: 'officetel' },
    analysisId: 'x',
    updatedAt: 1,
    recent: [],
    ...over,
  });

  // P13에서 v4(regions.mapBjd → map.bjd)로 올림. v3 → v4는 tests/p13.test.ts
  it('버전은 19(A09a-2 확인 요청 임시 저장)', () => expect(ANALYSIS_STORE_VERSION).toBe(19));

  it.each([
    ['apartment', ['apartment']],
    ['officetel', ['officetel']],
    ['both', ['apartment', 'officetel']],
  ] as const)('regions.assetType %s → listing.assetTypes', (from, to) => {
    const base = v2({});
    const s = migrateAnalysisState(
      {
        ...base,
        opportunity: { use: 'wolse' },
        regions: { assetType: from },
      },
      2,
    ) as unknown as ReturnType<typeof emptySections>;
    expect(s.listing.assetTypes).toEqual(to);
    expect(s.listing.use).toBe('wolse');
  });

  it('값이 없으면 기본값 아파트·실거주', () => {
    const s = migrateAnalysisState(v2({}), 2) as unknown as ReturnType<typeof emptySections>;
    expect(s.listing).toEqual({ assetTypes: ['apartment'], use: 'live' });
    expect(emptySections().listing).toEqual({ assetTypes: ['apartment'], use: 'live' });
  });

  it('opportunity.use → listing.use(전세)', () => {
    const s = migrateAnalysisState(
      v2({ opportunity: { use: 'jeonse', jeonseDepositMan: 1 } }),
      2,
    ) as unknown as ReturnType<typeof emptySections>;
    expect(s.listing.use).toBe('jeonse');
    expect(s.opportunity).toEqual({ jeonseDepositMan: 1 });
  });

  it('옛 키가 남지 않는다(지금 상태와 최근 분석 스냅샷 모두), 초품아는 preferences.education으로', () => {
    const old = v2({
      opportunity: { use: 'jeonse' },
      regions: { assetType: 'both', combinedType: 'all' },
    });
    const s = migrateAnalysisState({ ...old, recent: [{ id: 'r', sections: old }] }, 2) as Record<
      string,
      unknown
    >;
    const json = JSON.stringify(s);
    for (const k of [
      '"exclusions"',
      '"dealType"',
      '"propertyType"',
      '"assetType"',
      '"combinedType"',
    ])
      expect(json).not.toContain(k);
    const opp = (s as { opportunity: Record<string, unknown> }).opportunity;
    expect(opp).not.toHaveProperty('use');
    const c = (s as { conditions: { preferences: string[] } }).conditions;
    // P47 v14 D121: 옛 역 조건(역세권 10분)은 '역 가까움'으로 옮기고 한 번 안내
    expect(c.preferences).toEqual(['station_near']);
    // P17 v7: 옛 id 배열은 기본 기준으로 바뀐다(초품아 300m)
    expect((s as { preferences: unknown }).preferences).toEqual({
      education: [{ key: 'elementary', threshold: 300 }],
      stationMigrated: true,
    });
    const r = (s as { recent: { sections: { listing: unknown } }[] }).recent[0]!;
    expect(r.sections.listing).toEqual({ assetTypes: ['apartment', 'officetel'], use: 'jeonse' });
    expect((s as { nav: unknown }).nav).toEqual({});
  });

  it('v1은 버리고, v7은 섹션 그대로 + P18 연락 준비 빈 값 + P31 조건 프로필 옮기기 전(null)', () => {
    const s = migrateAnalysisState({ foo: 1 }, 1) as Record<string, unknown>;
    expect(s).not.toHaveProperty('foo');
    const v7 = { listing: { assetTypes: ['officetel'], use: 'wolse' }, favorites: [] };
    // P53 v15: 목적 unset, 옛 활용 방식(월세)이 기본값과 달라 사용자가 고른 것으로 본다 · P56 v16: 목적별 답은 빈 객체
    expect(migrateAnalysisState(v7, 7)).toEqual({
      ...v7,
      contactPlan: [],
      callPrep: {},
      callLogs: [],
      interestAsked: {},
      conditionProfile: null,
      purpose: 'unset',
      pathTouchedByUser: true,
      purposeAnswers: { first_home: {}, move_up: {}, remote_investor: {} },
      // A02 v17: 새 흐름 프로필은 없음
      profile: null,
      profileHistory: [],
      // A05-2 v18: 확인 담기는 빈 목록
      checkCart: [],
      // A09a-2 v19: 확인 요청 임시 저장은 없음
      checkDraft: null,
    });
  });

  it('읽기 함수: 비어 있으면 기본값, 순서는 아파트 → 오피스텔, 둘이면 both', () => {
    expect(listingAssetTypes({ listing: { assetTypes: [] } })).toEqual(['apartment']);
    expect(listingAssetTypes({ listing: { assetTypes: ['officetel', 'apartment'] } })).toEqual([
      'apartment',
      'officetel',
    ]);
    expect(listingUse({ listing: {} })).toBe('live');
    expect(assetViewOf({ listing: { assetTypes: ['officetel'] } })).toBe('officetel');
    expect(assetViewOf({ listing: { assetTypes: ['apartment', 'officetel'] } })).toBe('both');
    // listing 기본값만 있으면 입력이 없는 것으로 본다
    expect(hasAnyInput(emptySections())).toBe(false);
    expect(hasAnyInput({ ...emptySections(), listing: { use: 'jeonse' } })).toBe(true);
  });
});

// ── A-5 필수 조건·returnTo ──────────────────────────────────────
describe('P12 A-5 S01 필수 조건과 nav.returnTo', () => {
  beforeEach(() => useAnalysisStore.getState().reset());

  it('매물 유형 1개 이상·활용 방식 선택이 S01 완료 조건', () => {
    const base = {
      ...emptySections(),
      conditions: { sizeMode: 'size' as const, sizeBand: '30' as const, regions: ['11680'] },
    };
    expect(missingFields('conditions', base)).toEqual([]);
    expect(
      missingFields('conditions', { ...base, listing: { assetTypes: [], use: 'live' } }),
    ).toEqual(['매물 유형']);
    expect(
      missingFields('conditions', { ...base, listing: { assetTypes: ['officetel'] } }),
    ).toEqual(['활용 방식']);
  });

  it('returnTo는 저장되고 reset·복원 때 지워진다', () => {
    const st = useAnalysisStore.getState;
    st().setReturnTo('S10');
    expect(st().nav.returnTo).toBe('S10');
    st().setReturnTo(undefined);
    expect(st().nav).toEqual({});
    st().setReturnTo('S12');
    st().reset();
    expect(st().nav).toEqual({});
  });

  it('활용 방식에 맞지 않는 열(실거주의 필요한 내 돈)은 열 선택 목록에 없다', () => {
    expect(columnAvailable('funds', { mode: 'live', officetel: false })).toBe(false);
    expect(columnAvailable('funds', { mode: 'jeonse', officetel: false })).toBe(true);
    expect(columnAvailable('change_3y', { mode: 'live', officetel: true })).toBe(false);
  });
});

// ── B-1 rent-ranges 계산 ────────────────────────────────────────
const rec = (p: Partial<RangeRecord>): RangeRecord => ({
  property_type: 'apt',
  sgg_cd: '11680',
  bjd_code: '1168010600',
  dong_name: '대치동',
  area_m2: 84,
  deposit_man: 100000,
  monthly_man: 0,
  contract_date: '2026-10-01',
  contract_kind: '신규',
  ...p,
});
const SGG = { code: '11680', name: '강남구' };
const DONGS = [
  { code: '1168010600', name: '대치동' },
  { code: '1168010300', name: '개포동' },
];
const rowOf = (
  b: ReturnType<typeof buildRentRanges>,
  bjd: string | null,
  asset: 'apartment' | 'officetel',
  band: string,
) => b.rows.find((r) => r.bjd_code === bjd && r.asset_type === asset && r.band === band)!;

describe('P12 B-1 rent-ranges 계산', () => {
  it('신규만 쓴다(갱신·빈 값은 건수만), 최근 12개월', () => {
    const recs = [
      ...Array.from({ length: 5 }, (_, i) => rec({ deposit_man: 100000 + i * 1000 })),
      rec({ contract_kind: '갱신' }),
      rec({ contract_kind: null }),
      rec({ contract_date: '2025-10-31' }), // 12개월 밖(2025-11~2026-10)
    ];
    const b = buildRentRanges(recs, SGG, DONGS);
    expect(b.period).toEqual({ from: '2025-11', to: '2026-10' });
    expect(b.counts).toMatchObject({ used: 5, renewal_excluded: 1, kind_unknown_excluded: 1 });
    expect(rowOf(b, '1168010600', 'apartment', '30').jeonse.n).toBe(5);
  });

  it('5건 문턱: 4건이면 값 null·건수만, 5건이면 분위', () => {
    const four = buildRentRanges(
      Array.from({ length: 4 }, () => rec({})),
      SGG,
      DONGS,
    );
    const r4 = rowOf(four, '1168010600', 'apartment', '30');
    expect(r4.jeonse).toEqual({ n: 4, deposit: { p25: null, median: null, p75: null } });
    expect(RANGE_PARAMS.min_n).toBe(5);
    expect(quartiles([1, 2, 3, 4])).toEqual({ p25: null, median: null, p75: null });
    // type 7 분위: [10,20,30,40,50] → 20·30·40
    expect(quartiles([50, 10, 40, 20, 30])).toEqual({ p25: 20, median: 30, p75: 40 });
    expect(quartiles([1, 2, 3, 4, 5, 6])).toEqual({ p25: 2.3, median: 3.5, p75: 4.8 });
  });

  it('월세 보증금 구간 경계(아래 포함·위 미포함)', () => {
    expect(depositBin(0)).toBe('lt1000');
    expect(depositBin(999)).toBe('lt1000');
    expect(depositBin(1000)).toBe('1000_5000');
    expect(depositBin(5000)).toBe('5000_10000');
    expect(depositBin(10000)).toBe('10000_30000');
    expect(depositBin(29999)).toBe('10000_30000');
    expect(depositBin(30000)).toBe('gte30000');
  });

  it('월세 분위·보증금 구간별 중앙값(구간 5건 미만이면 null), 전세와 나눔', () => {
    const w = (dep: number, rent: number) => rec({ deposit_man: dep, monthly_man: rent });
    const recs = [
      ...[100, 110, 120, 130, 140].map((m) => w(1000, m)),
      ...[200, 210].map((m) => w(10000, m)),
      rec({ deposit_man: 90000 }),
    ];
    const r = rowOf(buildRentRanges(recs, SGG, DONGS), '1168010600', 'apartment', '30');
    expect(r.jeonse.n).toBe(1);
    expect(r.wolse.n).toBe(7);
    expect(r.wolse.rent.median).toBe(130);
    const bins = Object.fromEntries(r.wolse.by_deposit.map((x) => [x.bin, x]));
    expect(bins['1000_5000']).toEqual({ bin: '1000_5000', n: 5, rent_median: 120 });
    expect(bins['10000_30000']).toEqual({ bin: '10000_30000', n: 2, rent_median: null });
    expect(r.wolse.by_deposit.map((x) => x.bin)).toEqual([
      'lt1000',
      '1000_5000',
      '5000_10000',
      '10000_30000',
      'gte30000',
    ]);
  });

  it('자치구 합계 행(bjd null)은 동 거래를 모두 합친다, 유형·평형대 분리, 다른 구 거래는 뺀다', () => {
    const recs = [
      ...Array.from({ length: 3 }, () => rec({})),
      ...Array.from({ length: 3 }, () => rec({ bjd_code: '1168010300', dong_name: '개포동' })),
      rec({ area_m2: 30 }), // 10평대
      rec({ property_type: 'officetel', area_m2: 30 }), // O2
      rec({ sgg_cd: '11650', bjd_code: '1165010100' }),
    ];
    const b = buildRentRanges(recs, SGG, DONGS);
    expect(rowOf(b, null, 'apartment', '30').jeonse.n).toBe(6);
    expect(rowOf(b, null, 'apartment', '30').jeonse.deposit.median).toBe(100000);
    expect(rowOf(b, '1168010600', 'apartment', '30').jeonse.deposit.median).toBeNull();
    expect(rowOf(b, null, 'apartment', '10').jeonse.n).toBe(1);
    expect(rowOf(b, null, 'officetel', 'O2').jeonse.n).toBe(1);
    expect(b.counts.outside_sgg).toBe(1);
    // 행 수 = (합계 1 + 동 2) × (아파트 4 + 오피스텔 4)
    expect(b.rows).toHaveLength(3 * 8);
  });

  it('결과 파일은 스키마·크기·금지어 검사를 통과한다, 시점 보정 없음 표시', () => {
    const f = toRentRangesFile(
      [rec({})],
      DONGS,
      [{ title: 't', url: 'https://www.data.go.kr/', fetched_at: 'x' }],
      'now',
    );
    const content = JSON.stringify(f);
    expect(checkRentRangesFile(JSON.parse(content), content)).toEqual([]);
    expect(f.time_adjusted).toBe(false);
    expect(f.notes[0]).toBe('최근 12개월 신규 계약 실거래 그대로(시점 보정 없음)');
  });

  it('실제 public/data/gangnam/rent-ranges.json: 스키마, gzip 30KB 이하, 14개 동 × 8 + 합계 8행', async () => {
    const { gzipSync } = await import('node:zlib');
    const text = fs.readFileSync(path.join(ROOT, 'public/data/gangnam/rent-ranges.json'), 'utf8');
    const f = RentRangesFileSchema.parse(JSON.parse(text));
    expect(gzipSync(Buffer.from(text)).length).toBeLessThanOrEqual(30 * 1024);
    expect(f.rows).toHaveLength(15 * 8);
    expect(f.params.contract_kind).toBe('신규');
    // 5건 미만 칸은 값이 없다
    for (const r of f.rows) {
      if (r.jeonse.n < 5) expect(r.jeonse.deposit.median).toBeNull();
      for (const b of r.wolse.by_deposit) if (b.n < 5) expect(b.rent_median).toBeNull();
    }
  });
});

// ── B-2 기준치 문구 ─────────────────────────────────────────────
describe('P12 B-2 전월세 기준치 문구', () => {
  const file = toRentRangesFile(
    [
      ...[80000, 90000, 100000, 110000, 120000].map((d) => rec({ deposit_man: d })),
      ...[100, 200, 300, 400, 500].map((m) => rec({ deposit_man: 5000, monthly_man: m })),
    ],
    DONGS,
    [{ title: 't', url: 'https://www.data.go.kr/', fetched_at: 'x' }],
    'now',
  );
  const bands = { apartment: '30' as const, officetel: 'O2' as const };

  it('전세: "강남구 아파트 30평대 전세 중앙값 … (보통 …~…, n건)"', () => {
    const [l] = baselineLines({
      file,
      regions: ['11680'],
      assetTypes: ['apartment'],
      use: 'jeonse',
      bands,
    });
    expect(l!.text).toBe('강남구 아파트 30평대 전세 중앙값 10억 원 (보통 9억~11억 원, 5건)');
  });

  it('월세: 보증금 중앙값·월세 중앙값·월세 보통 범위·건수', () => {
    const [l] = baselineLines({
      file,
      regions: ['11680'],
      assetTypes: ['apartment'],
      use: 'wolse',
      bands,
    });
    expect(l!.text).toBe(
      '강남구 아파트 30평대 월세 보증금 중앙값 5천만 원, 월세 중앙값 300만 원 (월세는 보통 200만~400만 원, 5건)',
    );
  });

  it('다른 구는 강남구 값으로 대신하지 않고 "자료가 없어요", 여러 구는 한 줄씩, 유형마다', () => {
    const lines = baselineLines({
      file,
      regions: ['11680', '11650'],
      assetTypes: ['apartment', 'officetel'],
      use: 'jeonse',
      bands,
    });
    expect(lines.map((l) => l.kind)).toEqual(['line', 'line', 'no_data']);
    expect(lines[2]!.text).toBe(noDataSggText('서초구'));
    expect(lines[2]!.text).toBe('서초구는 아직 자료가 없어요(지금은 강남구만 있어요).');
    expect(lines[1]!.text).toMatch(/^강남구 오피스텔 전용 25~40㎡ 전세: 거래가 적어/);
  });

  it('동 행 표 데이터: 평형대 순서', () => {
    expect(dongRangeRows(file, '1168010600', 'apartment').map((r) => r.band)).toEqual([
      '10',
      '20',
      '30',
      '40+',
    ]);
    const r = dongRangeRows(file, null, 'apartment').find((x) => x.band === '30')!;
    expect(jeonseLine(r, '강남구')).toContain('5건');
    expect(wolseLine(r, '강남구')).toContain('월세는 보통');
  });
});

// ── B-3 Ctrl K 법정동 검색 ──────────────────────────────────────
describe('P12 B-3 Ctrl K 법정동 검색', () => {
  const apt = (id: string, name: string, bjd: string, dong: string) =>
    ({
      complex_id: id,
      name,
      bjd_code: bjd,
      dong_name: dong,
      trade_count_36m: 10,
    }) as unknown as Complex;
  it('동 이름으로 찾으면 법정동이 맨 위, 단지도 함께', () => {
    const hits = searchAll(
      [apt('a', '은마', '1168010600', '대치동'), apt('b', '래미안', '1168010600', '대치동')],
      [],
      '대치',
    );
    expect(hits[0]).toMatchObject({
      type: 'dong',
      name: '대치동',
      bjd_code: '1168010600',
      trades: 2,
    });
    expect(hits.filter((h) => h.type === 'dong')).toHaveLength(1);
    expect(hits.slice(1).every((h) => h.type === 'apartment')).toBe(true);
    expect(searchAll([apt('a', '은마', '1168010600', '대치동')], [], '은마')[0]!.type).toBe(
      'apartment',
    );
  });
});

// ── C 선호 조건 정리 ────────────────────────────────────────────
describe('P12 C 선호 조건', () => {
  it('교육 항목은 preferences.education에 저장(초품아 포함)', () => {
    expect(EDUCATION_IDS).toContain('elementary');
    expect(EDUCATION_IDS).toHaveLength(6);
  });

  it("'빼고 볼 매물' 키(exclusions·EXCLUSIONS)가 src에 남지 않는다", () => {
    const walk = (d: string): string[] =>
      fs
        .readdirSync(d, { withFileTypes: true })
        .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    const hits = walk(path.join(ROOT, 'src'))
      .filter((f) => /\.(tsx?)$/.test(f))
      .filter((f) =>
        /exclusions|EXCLUSIONS|exclusionLabel|빼고 볼 매물/.test(fs.readFileSync(f, 'utf8')),
      )
      .map((f) => path.relative(ROOT, f));
    // store/analysis.ts는 migrate에서 옛 키를 지우는 코드만 있다
    expect(hits).toEqual([path.join('src', 'store', 'analysis.ts')]);
    const store = fs.readFileSync(path.join(ROOT, 'src/store/analysis.ts'), 'utf8');
    expect(store.match(/exclusions/g)).toHaveLength(2); // 주석 1 + delete 1
    expect(Object.keys(emptySections().conditions)).toEqual([]);
  });
});

describe('P12 금지어', () => {
  it("'적당'·'싸다'·'비싸다'가 목록에 있다", () => {
    for (const w of ['적당', '싸다', '비싸다']) expect(FORBIDDEN_WORDS).toContain(w as never);
    expect(forbiddenIn('이 가격은 적당해요')).toEqual(['적당']);
    expect(forbiddenIn('비싸다')).toEqual(expect.arrayContaining(['비싸다']));
  });
});
