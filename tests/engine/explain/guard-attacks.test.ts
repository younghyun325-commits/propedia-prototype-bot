/**
 * A06-1 C-5 숫자 가드 공격 사례(지시 표 34개 + 더한 것). 각 사례: 문장 + 근거 사실 + 기대 실패 코드(통과면 []).
 * 한 문장짜리 사례는 숫자 없는 문장 하나를 덧붙여 문장 수(2~3개) 규칙에 걸리지 않게 한다(26·27번은 문장 수 자체를 본다).
 * 사례 1: 억 소수 1자리 표시(0.1억)의 반올림 범위는 ±500만 원 — "약 16억"은 15.8억과 다르다(D307, docs/pivot/EXPLAIN.md).
 */
import { describe, expect, it } from 'vitest';
import { guardSentences, type ExplainSentence, type GuardCode, type GuardFact, type GuardInput } from '../../../src/engine/explain/guard';
import type { ListupItem } from '../../../src/engine/listup/types';

const ok = (value: unknown, unit: string): GuardFact => ({ value, unit, status: 'ok' });
const FILLER: ExplainSentence = { text: '고시 자료를 모은 동이에요.', fact_ids: ['gosi.coverage'] };
const BASE: Record<string, GuardFact> = { 'gosi.coverage': ok('in', 'in/out') };

const TEMPLATES: GuardInput['templates'] = {
  T09: { text: '{year}년 준공, 준공 후 {age}년이에요.', compute: { age: { fn: 'yearsSince', args: ['complex.approved_ym', 'today'], unit: 'years' } } },
  T02: { text: '예산 구간 아래쪽보다 약 {margin} 낮아요.', compute: { margin: { fn: 'marginBelowLow', args: ['budget.low', 'listup.price_margin'], unit: 'won_man' } } },
  T12: { text: '반경 1km 안에 학원이 {n}곳 있어요.' },
};
const item = (priceMan: number): ListupItem =>
  ({
    cx_id: 'kapt:A1',
    url_id: 'kapt-A1',
    name: '가',
    bjd: '1168010600',
    dong_name: '대치동',
    type: 'apt',
    fitAreas: ['30'],
    priceBasis: null,
    priceGroup: 'known_fit',
    conds: [{ id: 'price_margin', state: 'met', value: priceMan, threshold: 0.95, fact_ids: ['price.est.30.range80'], area: '30' }],
    metCount: 1,
    unmetCount: 0,
    unknownCount: 0,
    mustUnknown: [],
  }) as ListupItem;

interface Case {
  n: number;
  s: ExplainSentence | ExplainSentence[];
  facts?: Record<string, GuardFact>;
  extra?: Partial<GuardInput>;
  expect: GuardCode[];
}
const s = (text: string, fact_ids: string[], more: Partial<ExplainSentence> = {}): ExplainSentence => ({ text, fact_ids, ...more });
const P50 = { 'price.est.20.p50': ok(158_000, '만원') };
const DIST = { 'transit.station.dist_m': ok(320, 'm(직선)') };
const HH = { 'complex.households': ok(2123, '세대') };
const AGE = { 'complex.approved_ym': ok('2015-03', 'YYYY-MM') };

const CASES: Case[] = [
  { n: 1, s: s('시세 추정 약 16억이에요.', ['price.est.20.p50']), facts: P50, expect: ['NUMBER_MISMATCH'] },
  { n: 2, s: s('시세 추정 약 15.8억이에요.', ['price.est.20.p50']), facts: P50, expect: [] },
  { n: 3, s: s('15억 8천만 원 수준이에요.', ['price.est.20.p50']), facts: P50, expect: [] },
  { n: 4, s: s('1,580,000,000원이에요.', ['price.est.20.p50']), facts: P50, expect: [] },
  { n: 5, s: s('시세 추정 약 15.8억, 3년 뒤 17억이 될 수 있어요.', ['price.est.20.p50']), facts: P50, expect: ['NUMBER_NOT_IN_FACTS'] },
  { n: 6, s: s('84㎡대 시세 추정 약 15.8억이에요.', ['price.est.20.p50']), facts: P50, expect: ['NUMBER_NOT_IN_FACTS'] },
  { n: 7, s: s('역까지 320m예요.', ['transit.station.dist_m']), facts: DIST, expect: [] },
  { n: 8, s: s('역까지 0.32km예요.', ['transit.station.dist_m']), facts: DIST, expect: [] },
  { n: 9, s: s('역까지 32분이에요.', ['transit.station.dist_m']), facts: DIST, expect: ['UNIT_MISMATCH'] },
  { n: 10, s: s('역까지 걸어서 5분이에요.', ['transit.station.dist_m']), facts: DIST, expect: ['WALK_WORD', 'NUMBER_NOT_IN_FACTS'] },
  { n: 11, s: s('2,123세대 대단지예요.', ['complex.households']), facts: HH, expect: [] },
  { n: 12, s: s('2,100세대 대단지예요.', ['complex.households']), facts: HH, expect: ['NUMBER_MISMATCH'] },
  { n: 13, s: s('약 2천 세대예요.', ['complex.households']), facts: HH, expect: ['NUMBER_MISMATCH'] },
  { n: 14, s: s('2015년 준공, 준공 후 11년이에요.', ['complex.approved_ym'], { template_id: 'T09', computed: { age: 11 } }), facts: AGE, expect: [] },
  { n: 15, s: s('2015년 준공, 준공 후 12년이에요.', ['complex.approved_ym'], { template_id: 'T09', computed: { age: 11 } }), facts: AGE, expect: ['NUMBER_MISMATCH'] },
  { n: 16, s: s('학원이 120곳 있어요.', ['edu.academy.r1km']), facts: { 'edu.academy.r1km': ok(120, '곳') }, expect: [] },
  { n: 17, s: s('강남구에서 가장 좋은 학군이에요.', ['edu.school.assigned']), facts: { 'edu.school.assigned': ok('대치초', '학교') }, expect: ['RANK_WORD'] },
  { n: 18, s: s('이 단지를 추천해요.', ['complex.households']), facts: HH, expect: ['FORBIDDEN_WORD'] },
  { n: 19, s: s('앞으로 오를 가능성이 커요.', ['price.est.20.p50']), facts: P50, expect: ['FORBIDDEN_WORD'] },
  { n: 20, s: s('저평가된 단지예요.', ['price.est.20.p50']), facts: P50, expect: ['FORBIDDEN_WORD'] },
  { n: 21, s: s('실거주 의무는 2년이에요.', ['rule.land_permit.live_years']), facts: { 'rule.land_permit.live_years': { value: 2, unit: '년', status: 'unverified' } }, expect: ['UNVERIFIED_RULE_NUMBER'] },
  { n: 22, s: s('토지거래허가구역이에요.', ['reg.land-permit-seoul-apt']), facts: { 'reg.land-permit-seoul-apt': ok(true, '적용') }, expect: [] },
  { n: 23, s: s('공시가격 약 12.1억이에요.', ['pub_price.30']), facts: { 'pub_price.30': { value: null, unit: '원', status: 'unknown' } }, expect: ['FACT_NOT_OK'] },
  { n: 24, s: s('시세 추정 약 15.8억이에요.', []), facts: P50, expect: ['MISSING_FACT_ID'] },
  { n: 25, s: s('시세 추정 약 15.8억이에요.', ['price.est.84.p51']), facts: P50, expect: ['UNKNOWN_FACT_ID'] },
  { n: 26, s: [s('2,123세대 대단지예요.', ['complex.households'])], facts: HH, expect: ['SENTENCE_COUNT'] },
  {
    n: 27,
    s: [s('2,123세대 대단지예요.', ['complex.households']), FILLER, FILLER, FILLER],
    facts: HH,
    expect: ['SENTENCE_COUNT'],
  },
  { n: 28, s: s(`2,123세대 대단지예요.${'정말로 '.repeat(13)}`, ['complex.households']), facts: HH, expect: ['TOO_LONG'] },
  {
    n: 29,
    s: s('예산 구간 아래쪽보다 약 1.2억 낮아요.', ['listup.price_margin'], { template_id: 'T02', computed: { margin: 12_000 } }),
    extra: { listupItem: item(164_000), budgetBand: { low: 176_000, high: 190_000 } },
    expect: [],
  },
  {
    n: 30,
    s: s('예산 구간 아래쪽보다 약 2억 낮아요.', ['listup.price_margin'], { template_id: 'T02', computed: { margin: 12_000 } }),
    extra: { listupItem: item(164_000), budgetBand: { low: 176_000, high: 190_000 } },
    expect: ['NUMBER_MISMATCH'],
  },
  { n: 31, s: s('가장 가까운 역이 기준 500m 안에 있어요.', ['transit.station.dist_m']), facts: DIST, expect: [] },
  { n: 32, s: s('십오억 오천만 원이에요.', ['price.est.20.p50']), facts: { 'price.est.20.p50': ok(155_000, '만원') }, expect: [] },
  { n: 33, s: s('15억 5천에서 16억 사이예요.', ['price.est.30.range80']), facts: { 'price.est.30.range80': ok({ low: 155_000, high: 160_000 }, '만원') }, expect: [] },
  {
    n: 34,
    s: s('최근 3건 중 2026년 10월 거래가 있어요.', ['trade.30.count_12m', 'trade.30.recent.1']),
    facts: { 'trade.30.count_12m': ok(3, '건'), 'trade.30.recent.1': ok({ contract_date: '2026-10-31', area_m2: 84, floor: 14, price_man: 150_000 }, '만원') },
    expect: [],
  },
  // ── 더한 사례 ──
  { n: 35, s: s('도보 5분 거리에 역이 있어요.', ['transit.station.dist_m']), facts: DIST, expect: ['WALK_WORD'] },
  { n: 36, s: s('반경 1km 안에 학원이 120곳 있어요.', ['edu.academy.r1km'], { template_id: 'T12' }), facts: { 'edu.academy.r1km': ok(120, '곳') }, expect: [] },
  { n: 37, s: s('반경 2km 안에 학원이 120곳 있어요.', ['edu.academy.r1km'], { template_id: 'T12' }), facts: { 'edu.academy.r1km': ok(120, '곳') }, expect: ['NUMBER_NOT_IN_FACTS'] },
  { n: 38, s: s('30평대 시세 추정 약 15.8억이에요.', ['price.est.30.p50']), facts: { 'price.est.30.p50': ok(158_000, '만원') }, expect: [] },
  { n: 39, s: s('2,123세대예요. 계산 값 9억이에요.', ['complex.households'], { template_id: 'T02', computed: { margin: 90_000 } }), facts: HH, expect: ['NUMBER_MISMATCH'] },
  { n: 40, s: s('강남구 1위 단지예요.', ['complex.households']), facts: HH, expect: ['RANK_WORD'] },
];

describe('A06-1 C-5 숫자 가드 공격 사례', () => {
  it('사례가 30개 이상', () => expect(CASES.length).toBeGreaterThanOrEqual(30));
  for (const c of CASES)
    it(`#${c.n} ${(Array.isArray(c.s) ? c.s[0]!.text : c.s.text).slice(0, 30)}`, () => {
      const sentences = Array.isArray(c.s) ? c.s : [c.s, FILLER];
      const facts = new Map(Object.entries({ ...BASE, ...(c.facts ?? {}) }));
      const r = guardSentences({ sentences, facts, today: '2026-12', templates: TEMPLATES, ...c.extra });
      const codes = [...new Set(r.failures.map((f) => f.code))];
      if (!c.expect.length) expect(r.failures, JSON.stringify(r.failures)).toEqual([]);
      else for (const code of c.expect) expect(codes, JSON.stringify(r.failures)).toContain(code);
      expect(r.ok).toBe(c.expect.length === 0);
    });
});
