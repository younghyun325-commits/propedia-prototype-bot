/**
 * A06-2 D-5 문장 틀: 틀마다 맞는 견본 하나 → 기대 문장 글자 그대로 + 가드 통과. 정의 검사(근거 id·계산 함수·자리), 가장 긴 값을 넣어도 60자 이하.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEMPLATES, TEMPLATE_BY_ID, WHEN, renderTemplate, type ExplainEnv } from '../../../src/engine/explain/templates';
import { guardSentences, SENTENCE_MAX_CHARS, type GuardFact } from '../../../src/engine/explain/guard';
import { masterFacts, factLookup } from '../../../src/engine/explain/facts';
import { COMPUTE_FN_NAMES, type SlotDef } from '../../../src/engine/explain/spec';
import { formatEokApprox, formatKrw } from '../../../src/engine/shared/krw';
import { BAND_NAME } from '../../../src/engine/shared/bandNames';
import { josa } from '../../../src/lib/josa';
import type { CondResult, ListupItem } from '../../../src/engine/listup/types';
import { buildExplainSpec } from '../../../scripts/explain/build';
import { est, money, row } from '../../listup/helpers';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const ok = (value: unknown, unit: string): GuardFact => ({ value, unit, status: 'ok' });
const cond = (id: CondResult['id'], state: CondResult['state'], extra: Partial<CondResult> = {}): CondResult => ({ id, state, fact_ids: [], ...extra });

function itemOf(extra: Partial<ListupItem> = {}): ListupItem {
  return {
    cx_id: 'kapt:A1',
    url_id: 'kapt-A1',
    name: '가',
    bjd: '1168010600',
    dong_name: '대치동',
    type: 'apt',
    fitAreas: ['30'],
    priceBasis: { kind: 'estimate', area: '30', p50: 164_000, low80: 150_000, high80: 170_000 },
    priceGroup: 'known_fit',
    conds: [cond('price_margin', 'met', { value: 170_000, threshold: 0.95, fact_ids: ['price.est.30.range80'], area: '30' })],
    metCount: 1,
    unmetCount: 0,
    unknownCount: 0,
    mustUnknown: [],
    ...extra,
  } as ListupItem;
}
const ROW = row('kapt:A1', {
  households: 2123,
  approved_ym: '2018-03',
  approved_date: '2018-03-02',
  approved_year: 2018,
  summary: { est: { '30': { ...est(164_000, 150_000, 170_000), grade: 'B' } }, station: { name: '대치', dist_m: 320 }, academy_r1km: 120, school: { name: '대치초', dist_m: 410 }, regulation_ids: ['land-permit-seoul-apt'], pubprice_year: 2026 },
});

function envOf(item: ListupItem, extra: Partial<ExplainEnv> = {}, fileFacts: Record<string, GuardFact> = {}): ExplainEnv {
  const facts = factLookup(masterFacts(ROW, item, extra.vars?.hub ?? null), null);
  const merged = { get: (id: string) => fileFacts[id] ?? facts.get(id), ids: () => [...facts.ids(), ...Object.keys(fileFacts)] };
  return { item, facts: merged, money: money(176_000, 190_000), today: '2026-12-01', use: 'live', ...extra, vars: { area: '30', ...(extra.vars ?? {}) } } as ExplainEnv;
}

const CASES: { id: string; env: () => ExplainEnv; text: string }[] = [
  { id: 'T01_price_in_band', env: () => envOf(itemOf()), text: '시세 추정(30평대) 약 16.4억으로 예산 구간 안에 들어와요.' },
  { id: 'T02_price_margin', env: () => envOf(itemOf()), text: '예산 구간 아래쪽보다 약 6천만 원 낮아요.' },
  { id: 'T03_range_overlap', env: () => envOf(itemOf({ priceNote: 'range_overlap' })), text: '예산이 시세 추정 범위 안에 걸려 있어 여유가 없어요.' },
  {
    id: 'T04_known_over_budget',
    env: () => envOf(itemOf({ priceNote: 'known_areas_over_budget', unknownAreas: ['40p'], priceGroup: 'unknown_only' }), { vars: { uarea: '40p', uband_josa: '40평대 이상은' } }),
    text: '아는 평형은 예산을 넘고, 40평대 이상은 가격 자료가 없어요.',
  },
  { id: 'T05_trades', env: () => envOf(itemOf({ priceBasis: { kind: 'trades', area: '30', median: 161_000, count: 5, from: '2024-12-01', to: '2026-11-30' } })), text: '최근 실거래 중앙값(30평대, 5건) 약 16.1억이에요.' },
  { id: 'T06_price_unknown', env: () => envOf(itemOf({ priceBasis: { kind: 'unknown', area: '30', reason: 'no_estimate_no_trades' }, priceGroup: 'unknown_only' })), text: '시세 추정과 최근 실거래가 부족해 가격을 판단하지 못했어요.' },
  { id: 'T07_no_budget', env: () => envOf(itemOf({ priceGroup: 'no_budget' })), text: '현금·소득 구간을 확인하면 예산과 비교해 드려요.' },
  { id: 'T22_price_estimate', env: () => envOf(itemOf()), text: '시세 추정(30평대)은 약 16.4억이에요.' },
  {
    id: 'T13_commute',
    env: () => envOf(itemOf({ conds: [cond('commute', 'met', { value: 24, threshold: 40, fact_ids: ['transit.commute.gangnam_station'] })] }), { vars: { hub: 'gangnam_station', hub_name: '강남역' } }),
    text: '강남역까지 대중교통 약 24분이에요.',
  },
  { id: 'T10_station', env: () => envOf(itemOf({ conds: [cond('station_near', 'met', { value: 320, threshold: 500 })] })), text: '가장 가까운 역까지 직선거리 320m예요.' },
  { id: 'T11_school', env: () => envOf(itemOf({ conds: [cond('school_near', 'met', { value: 410, threshold: 600 })] })), text: '배정 초등학교까지 직선거리 410m예요.' },
  { id: 'T08_large_complex', env: () => envOf(itemOf({ conds: [cond('large_complex', 'met', { value: 2123, threshold: 1000 })] })), text: '2,123세대 대단지예요.' },
  { id: 'T09_newish', env: () => envOf(itemOf({ conds: [cond('newish', 'met', { value: '2018-03-02', threshold: 10 })] })), text: '2018년 준공, 준공 후 8년이에요.' },
  { id: 'T12_academy', env: () => envOf(itemOf({ conds: [cond('academy', 'met', { value: 120, threshold: 100 })] })), text: '반경 1km 안에 학원이 120곳 있어요.' },
  {
    id: 'T14_redevelopment',
    env: () => envOf(itemOf({ conds: [cond('redevelopment', 'met', { value: 'notice' })] }), { vars: { project: 'daechi-eunma' } }, { 'gosi.daechi-eunma.stage': ok('3/9단계 정비구역 지정·정비계획 결정', '단계') }),
    text: '계획 사업 구역 안 단지예요(3/9단계 정비구역 지정·정비계획 결정).',
  },
  { id: 'T21_pub_price', env: () => envOf(itemOf(), {}, { 'pub_price.30': ok(1_210_000_000, '원') }), text: '2026년 공시가격은 30평대 약 12.1억이에요.' },
  { id: 'T23_households', env: () => envOf(itemOf()), text: '2,123세대 단지예요.' },
  { id: 'T24_approved', env: () => envOf(itemOf()), text: '2018년 준공, 준공 후 8년이에요.' },
  { id: 'T17_land_permit_live', env: () => envOf(itemOf({ ruleStatus: 'unverified' })), text: '토지거래허가구역이라 실거주 조건으로 허가가 필요해요.' },
  { id: 'T18_grade_cap', env: () => envOf(itemOf({ type: 'officetel', gradeCap: 'B' })), text: '오피스텔 시세 추정은 정확도 등급 B까지만 제공해요.' },
  {
    id: 'T15_unmet',
    env: () => {
      const c = cond('large_complex', 'unmet', { value: 742, threshold: 1000, fact_ids: ['complex.households'] });
      return envOf(itemOf({ conds: [c] }), { cond: c, vars: { cond_label: '대단지', cond_threshold: '1,000세대 이상', cond_value: '742세대', cond_fact: 'complex.households' } }, { 'complex.households': ok(742, '세대') });
    },
    text: "'대단지' 기준(1,000세대 이상)에 맞지 않아요(742세대).",
  },
  {
    id: 'T16_must_unknown',
    env: () => {
      const c = cond('large_complex', 'unknown', { value: null, threshold: 1000, fact_ids: ['complex.households'] });
      return envOf(itemOf({ conds: [c], mustUnknown: ['large_complex'] }), { cond: c, vars: { cond_label: '대단지', cond_fact: 'complex.households' } });
    },
    text: "꼭 필요한 조건 '대단지' 자료가 없어 판단하지 못했어요.",
  },
  {
    id: 'T19_unknown_many',
    env: () => envOf(itemOf({ conds: (['commute', 'station_near', 'school_near', 'academy'] as const).map((id) => cond(id, 'unknown', { value: null })) })),
    text: '조건 4개는 자료가 없어 판단하지 못했어요.',
  },
  {
    id: 'T20_commute_unknown',
    env: () => envOf(itemOf({ conds: [cond('commute', 'unknown', { value: null, fact_ids: ['transit.commute.gangnam_station'] })] }), { vars: { hub: 'gangnam_station', hub_name: '강남역' } }),
    text: '통근 시간은 자료를 준비하고 있어요.',
  },
];

describe('A06-2 문장 틀 정의', () => {
  it('build:explain 문제 0, 틀 20개 이상(지시 표 21개 모두 + 채우기)', () => {
    expect(buildExplainSpec(ROOT).problems).toEqual([]);
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(20);
    for (const n of ['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10', 'T11', 'T12', 'T13', 'T14', 'T15', 'T16', 'T17', 'T18', 'T19', 'T20', 'T21'])
      expect(TEMPLATES.some((t) => t.id.startsWith(`${n}_`)), n).toBe(true);
  });
  it('틀마다 WHEN 함수가 있고, 계산은 정해 둔 함수만(eval 없음)', () => {
    for (const t of TEMPLATES) {
      expect(typeof WHEN[t.id], t.id).toBe('function');
      for (const c of Object.values(t.compute ?? {})) expect(COMPUTE_FN_NAMES).toContain(c.fn);
    }
    const src = fs.readFileSync(path.join(ROOT, 'src/engine/explain/templates.ts'), 'utf8');
    expect(src).not.toMatch(/\beval\(|new Function/);
  });
  it('가장 긴 값을 넣어도 문장 하나 60자 이하', () => {
    const longest: Record<SlotDef['format'], string> = {
      krw_man: formatEokApprox(9_999_000),
      krw: formatKrw(99_990_000_000),
      int: (99_999).toLocaleString('ko-KR'),
      m: '99,999m',
      band: Object.values(BAND_NAME).sort((a, b) => b.length - a.length)[0]!,
      year: '2026',
      text: '',
    };
    const labels = (JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/listup/listupConditions.json'), 'utf8')) as { conditions: { label: string }[] }).conditions.map((c) => c.label);
    const longText: Record<string, string> = {
      uband_josa: Object.values(BAND_NAME).map((b) => `${b}${josa(b, '은/는')}`).sort((a, b) => b.length - a.length)[0]!,
      hub_name: '가산디지털단지',
      cond_label: labels.sort((a, b) => b.length - a.length)[0]!,
      cond_threshold: '99,999세대 이상',
      cond_value: '직선거리 99,999m',
    };
    for (const t of TEMPLATES) {
      const filled = t.text.replace(/\{(\w+)\}/g, (_, k: string) => {
        const s = t.slots[k]!;
        if (k === 'stage') return '3/9단계 정비구역 지정·정비계획 결정';
        return s.var && longText[s.var] !== undefined ? longText[s.var]! : longest[s.format] || '가'.repeat(10);
      });
      expect([...filled].length, `${t.id}: ${filled}`).toBeLessThanOrEqual(SENTENCE_MAX_CHARS);
    }
  });
});

describe('A06-2 문장 틀마다 견본 → 기대 문장 그대로 + 가드 통과', () => {
  it('견본이 모든 틀을 덮는다', () => expect(new Set(CASES.map((c) => c.id))).toEqual(new Set(TEMPLATES.map((t) => t.id))));
  for (const c of CASES)
    it(c.id, () => {
      const e = c.env();
      expect(WHEN[c.id]!(e), 'WHEN').toBe(true);
      const s = renderTemplate(TEMPLATE_BY_ID.get(c.id)!, e);
      expect(s?.text).toBe(c.text);
      const filler = { text: '고시 자료를 모은 동이에요.', fact_ids: ['gosi.coverage'] };
      const facts = { get: (id: string) => (id === 'gosi.coverage' ? ok('in', 'in/out') : e.facts.get(id)) };
      const r = guardSentences({ sentences: [s!, filler], facts, listupItem: e.item, budgetBand: { low: e.money!.lowMan, high: e.money!.highMan }, today: e.today, vars: e.vars });
      expect(r.failures, JSON.stringify(r.failures)).toEqual([]);
    });
});
