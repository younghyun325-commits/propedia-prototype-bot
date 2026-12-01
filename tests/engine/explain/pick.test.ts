/** A06-2 D-4 고르는 규칙: 1번째 price, 2번째 strength(필수 조건 먼저 → 우선순위 → 없으면 T02), 3번째 caution > weakness > unknown, 같은 사실 두 번 안 씀 */
import { describe, expect, it } from 'vitest';
import { explainCard, pickSentences, suppressForCautions } from '../../../src/engine/explain/pick';
import { masterFacts, factLookup } from '../../../src/engine/explain/facts';
import type { CondResult, ListupItem, ListupProfile } from '../../../src/engine/listup/types';
import type { IntakeFields } from '../../../src/domain/intakeStored';
import { est, f, money, row } from '../../listup/helpers';

const cond = (id: CondResult['id'], state: CondResult['state'], extra: Partial<CondResult> = {}): CondResult => ({ id, state, fact_ids: [], ...extra });
const ROW = row('kapt:A1', {
  households: 2123,
  approved_ym: '2018-03',
  approved_date: '2018-03-02',
  approved_year: 2018,
  summary: { est: { '30': est(164_000, 150_000, 170_000) }, station: { name: '대치', dist_m: 320 }, academy_r1km: 120, school: { name: '대치초', dist_m: 410 }, regulation_ids: ['land-permit-seoul-apt'] },
});
const PRICE = cond('price_margin', 'met', { value: 170_000, threshold: 0.95, fact_ids: ['price.est.30.range80'], area: '30' });
const item = (conds: CondResult[], extra: Partial<ListupItem> = {}): ListupItem =>
  ({
    cx_id: 'kapt:A1',
    url_id: 'kapt-A1',
    name: '가',
    bjd: '1168010600',
    dong_name: '대치동',
    type: 'apt',
    fitAreas: ['30'],
    priceBasis: { kind: 'estimate', area: '30', p50: 164_000, low80: 150_000, high80: 170_000 },
    priceGroup: 'known_fit',
    conds: [PRICE, ...conds],
    metCount: 0,
    unmetCount: 0,
    unknownCount: conds.filter((c) => c.state === 'unknown').length,
    mustUnknown: [],
    ...extra,
  }) as ListupItem;
const prof = (fields: IntakeFields = { use: f('live') }): ListupProfile => ({ fields, money: money(176_000, 190_000) });
const pick = (it: ListupItem, p = prof()) => pickSentences(it, factLookup(masterFacts(ROW, it, null), null), p, { today: '2026-12-01' });
const ids = (xs: { template_id?: string }[]) => xs.map((x) => x.template_id);

const STATION = cond('station_near', 'met', { value: 320, threshold: 500, fact_ids: ['transit.station.dist_m'] });
const LARGE = cond('large_complex', 'met', { value: 2123, threshold: 1000, fact_ids: ['complex.households'] });
const SCHOOL = cond('school_near', 'met', { value: 410, threshold: 600, fact_ids: ['edu.school.dist_m'] });

describe('A06-2 pickSentences', () => {
  it('1번째 price(T01 — T02도 맞으면 T01), 2번째 우선순위 역 > 대단지, 3번째 caution(토지거래허가 + 실거주)', () => {
    const s = pick(item([LARGE, STATION], { ruleStatus: 'unverified' }));
    expect(ids(s)).toEqual(['T01_price_in_band', 'T10_station', 'T17_land_permit_live']);
  });
  it('필수 조건이 있으면 그 강점을 맨 앞으로(대단지 필수 → 역보다 먼저)', () => {
    const s = pick(item([LARGE, STATION]), prof({ use: f('live'), must: f(['large_complex']) }));
    expect(ids(s)[1]).toBe('T08_large_complex');
  });
  it('강점이 없으면 2번째는 T02(여유 금액)', () => {
    const s = pick(item([]));
    expect(ids(s).slice(0, 2)).toEqual(['T01_price_in_band', 'T02_price_margin']);
  });
  it('3번째: caution이 없으면 weakness(가장 중요한 ✗ — 필수 먼저), 그다음 unknown', () => {
    const unmetSchool = cond('school_near', 'unmet', { value: 900, threshold: 600, fact_ids: ['edu.school.dist_m'] });
    const unmetLarge = cond('large_complex', 'unmet', { value: 742, threshold: 1000, fact_ids: ['complex.households'] });
    let s = pick(item([STATION, unmetSchool, unmetLarge]), prof({ use: f('investment' as never) }));
    expect(ids(s)[2]).toBe('T15_unmet');
    expect(s[2]!.text).toContain("'대단지' 기준(1,000세대 이상)");
    s = pick(item([STATION, unmetSchool, unmetLarge]), prof({ use: f('investment' as never), must: f(['large_complex']) }));
    expect(s.map((x) => x.text).join(' ')).toContain('대단지');
    const unknowns = (['commute', 'school_near', 'academy'] as const).map((id) => cond(id, 'unknown', { value: null }));
    s = pick(item([STATION, ...unknowns]), prof({ use: f('investment' as never) }));
    expect(ids(s)[2]).toBe('T19_unknown_many');
  });
  it('같은 사실을 두 문장이 쓰지 않는다(대단지 강점이 세대수를 쓰면 채우기 세대수는 안 씀)', () => {
    const s = pick(item([LARGE]));
    const all = s.flatMap((x) => x.fact_ids);
    expect(new Set(all).size).toBe(all.length);
  });
  it('결과는 2~3문장이고 가드를 통과한다(explainCard)', () => {
    for (const it of [item([LARGE, STATION, SCHOOL], { ruleStatus: 'unverified' }), item([]), item([], { priceGroup: 'no_budget' })]) {
      const r = explainCard(it, factLookup(masterFacts(ROW, it, null), null), prof(), { today: '2026-12-01' });
      expect(r.guard.failures).toEqual([]);
      expect(r.sentences.length).toBeGreaterThanOrEqual(2);
      expect(r.sentences.length).toBeLessThanOrEqual(3);
    }
  });
  it('가드가 실패하면 explainCard는 빈 목록(화면은 설명 자리를 비움) — 자료가 없어 문장이 1개뿐이면 문장 수 규칙에 걸림', () => {
    const it = item([], { priceBasis: null, priceGroup: 'unknown_only', fitAreas: [] });
    const lookup = factLookup(masterFacts(undefined, it, null), null);
    expect(pickSentences(it, lookup, prof(), { today: '2026-12-01' })).toHaveLength(1);
    const r = explainCard(it, lookup, prof(), { today: '2026-12-01' });
    expect(r.guard.failures.map((x) => x.code)).toEqual(['SENTENCE_COUNT']);
    expect(r.sentences).toEqual([]);
  });
});

describe('A07-0 A-2 주의 줄과 겹치는 문장 빼기(suppress)', () => {
  const pickS = (it: ListupItem, kinds: string[], p = prof()) =>
    pickSentences(it, factLookup(masterFacts(ROW, it, null), null), p, { today: '2026-12-01', suppress: suppressForCautions(kinds) });
  it('주의 줄 종류 → 틀 대응 4가지', () => {
    expect(suppressForCautions(['over_budget', 'range_overlap', 'grade_cap', 'land_permit_live'])).toEqual(['T04_known_over_budget', 'T03_range_overlap', 'T18_grade_cap', 'T17_land_permit_live']);
    expect(suppressForCautions(['모름'])).toEqual([]);
  });
  const cases: { kind: string; tpl: string; it: () => ListupItem }[] = [
    { kind: 'land_permit_live', tpl: 'T17_land_permit_live', it: () => item([LARGE, STATION], { ruleStatus: 'unverified' }) },
    { kind: 'grade_cap', tpl: 'T18_grade_cap', it: () => item([STATION], { type: 'officetel', gradeCap: 'B' }) },
    { kind: 'range_overlap', tpl: 'T03_range_overlap',     it: () =>
      item([], {
        priceNote: 'range_overlap',
        priceGroup: 'known_fit',
        priceBasis: { kind: 'estimate', area: '30', p50: 195_000, low80: 180_000, high80: 205_000 },
        conds: [{ ...PRICE, value: 205_000 }, STATION],
      } as Partial<ListupItem>),
  },
    {
      kind: 'over_budget',
      tpl: 'T04_known_over_budget',
      it: () => item([STATION], { priceNote: 'known_areas_over_budget', priceGroup: 'unknown_only', priceBasis: null, unknownAreas: ['40'], fitAreas: ['40'] } as Partial<ListupItem>),
    },
  ];
  for (const c of cases)
    it(`${c.kind}: 겹치는 ${c.tpl}가 빠지고 다른 문장이 채워짐(2~3문장, 가드 통과)`, () => {
      const it0 = c.it();
      expect(ids(pickS(it0, []))).toContain(c.tpl);
      const s = pickS(it0, [c.kind]);
      expect(ids(s)).not.toContain(c.tpl);
      expect(s.length).toBeGreaterThanOrEqual(2);
      const r = explainCard(it0, factLookup(masterFacts(ROW, it0, null), null), prof(), { today: '2026-12-01', suppress: suppressForCautions([c.kind]) });
      expect(r.guard.failures).toEqual([]);
      expect(ids(r.sentences)).not.toContain(c.tpl);
    });
  it('빼고 나서 2문장이 안 되면 채우기 틀(T23·T24)로', () => {
    const it0 = item([], { ruleStatus: 'unverified', priceBasis: null, priceGroup: 'unknown_only', fitAreas: [] });
    const s = pickS(it0, ['land_permit_live']);
    expect(ids(s)).not.toContain('T17_land_permit_live');
    expect(s.length).toBeGreaterThanOrEqual(2);
    expect(ids(s).some((x) => x === 'T23_households' || x === 'T24_approved')).toBe(true);
  });
});
