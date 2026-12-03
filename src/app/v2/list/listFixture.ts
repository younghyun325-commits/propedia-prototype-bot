/**
 * DS4 새 리스트 화면 검사용 가상 자료(copy:plain·copy:budget·시험 — 그려 보기만, 실제 단지 아님). 이름은 "[가상]"으로 시작한다.
 * 모두 맞음 2 · 일부 맞음 3(가격 자료 없음 1 · 위치 없음 1) · 오피스텔 1 · 안 맞음 3.
 */
import type { MasterRow } from '../../../data/complexMaster';
import type { CondResult, ExcludedItem, ListupItem, RelaxSuggestion } from '../../../engine/listup/types';
import type { IntakeFields } from '../../../domain/intakeStored';

const cond = (id: CondResult['id'], state: CondResult['state']): CondResult => ({ id, state, fact_ids: [] });

function item(n: number, o: Partial<ListupItem> & { conds: CondResult[] }): ListupItem {
  const met = o.conds.filter((c) => c.state === 'met').length;
  const unmet = o.conds.filter((c) => c.state === 'unmet').length;
  const unknown = o.conds.filter((c) => c.state === 'unknown').length;
  return {
    cx_id: `fx-${n}`,
    url_id: `fx-${n}`,
    name: `[가상] 단지 ${n}`,
    bjd: '1168010300',
    dong_name: '개포동',
    type: 'apt',
    fitAreas: ['30'],
    priceBasis: { kind: 'estimate', area: '30', p50: 170000, low80: 160000, high80: 190000, asOf: '2026-10', grade: 'A' },
    priceGroup: 'known_fit',
    metCount: met,
    unmetCount: unmet,
    unknownCount: unknown,
    mustUnknown: [],
    ...o,
  };
}

export const FIXTURE_ITEMS: ListupItem[] = [
  item(1, { conds: [cond('price_margin', 'met'), cond('station_near', 'met')] }),
  item(2, { conds: [cond('price_margin', 'met'), cond('station_near', 'met')], priceBasis: { kind: 'trades', area: '30', median: 165000, count: 6, from: '2025-01', to: '2026-10' } }),
  item(3, { conds: [cond('price_margin', 'met'), cond('station_near', 'unmet'), cond('newish', 'met'), cond('large_complex', 'unknown')] }),
  item(4, { conds: [cond('price_margin', 'unknown'), cond('station_near', 'met')], priceBasis: { kind: 'unknown', area: '30', reason: 'no_estimate_no_trades' }, priceGroup: 'unknown_only' }),
  // DS5-1: 덜 맞는 단지 하나(3개 중 1개 — 절반 미만)
  item(5, { conds: [cond('price_margin', 'met'), cond('station_near', 'unmet'), cond('newish', 'unmet')] }),
  item(6, { conds: [cond('price_margin', 'met')], type: 'officetel', fitAreas: ['O2'], priceBasis: { kind: 'estimate', area: 'O2', p50: 32000, low80: 28000, high80: 36000, asOf: '2026-10', grade: 'B' } }),
];

export const FIXTURE_EXCLUDED: ExcludedItem[] = [
  { cx_id: 'fx-x1', url_id: 'fx-x1', name: '[가상] 빠진 단지 1', dong_name: '대치동', type: 'apt', reasons: [{ code: 'PRICE', fact_ids: [], detail: '' }] },
  { cx_id: 'fx-x2', url_id: 'fx-x2', name: '[가상] 빠진 단지 2', dong_name: '대치동', type: 'apt', reasons: [{ code: 'NO_AREA', fact_ids: [], detail: '' }] },
  { cx_id: 'fx-x3', url_id: 'fx-x3', name: '[가상] 빠진 단지 3', dong_name: '도곡동', type: 'apt', reasons: [{ code: 'REG', fact_ids: [], detail: '' }] },
];

export const FIXTURE_RELAX: RelaxSuggestion[] = [{ id: 'fx-relax', count: 4, sentence: '역 기준을 넓히면 4곳' }];

function row(n: number, o: Partial<MasterRow> = {}): MasterRow {
  return {
    cx_id: `fx-${n}`,
    url_id: `fx-${n}`,
    type: 'apt',
    name: `[가상] 단지 ${n}`,
    aliases: [],
    bjd_code: '1168010300',
    dong_name: '개포동',
    jibun: null,
    pnu_list: [],
    kapt_code: null,
    households: 900,
    approved_ym: null,
    approved_date: null,
    approved_year: 2008,
    dong_count: null,
    parking: null,
    center: { lat: 37.49 + n * 0.002, lng: 127.06 + n * 0.002, source: 'gis_center' },
    area_types_m2: null,
    trade_keys: { apt_seqs: [], bjd_jibun: [] },
    area_source: null,
    summary: {
      est: null,
      station: { name: '도곡', dist_m: 350 },
      academy_r1km: null,
      school: null,
      redevelopment: null,
      regulation_ids: ['adjusted-area', 'overheated-district', 'land-permit-seoul-apt'],
      pub_price: false,
      fee_per_m2: null,
      fee_ltrf_rate: null,
      fee_as_of: null,
      pubprice_year: null,
      pubprice_median_main: null,
    },
    ...o,
  };
}

/** DS5-1 최근 12개월 매매 요약(가상 — 1곳은 범위, 1곳은 한 건, 가격 자료 없는 fx-4는 없음) */
const tr = (o: NonNullable<MasterRow['summary']['trade_recent']>) => ({ summary: { ...row(0).summary, trade_recent: o } });
export const FIXTURE_ROWS: ReadonlyMap<string, MasterRow> = new Map(
  [
    row(1, tr({ '30': { d: '2026-10-12', p: 172000, m2: 84.9, n: 5, lo: 165000, hi: 178000 } })),
    row(2, tr({ '30': { d: '2026-09-03', p: 165000, m2: 84.5, n: 1 } })),
    row(3, tr({ '30': { d: '2026-08-20', p: 150000, m2: 84.1, n: 2, lo: 148000, hi: 150000 } })),
    row(4),
    row(5, { center: null, ...tr({ '30': { d: '2026-07-01', p: 140000, m2: 84.0, n: 1 } }) }),
    row(6, { type: 'officetel', summary: { ...row(6).summary, regulation_ids: ['adjusted-area'], trade_recent: { O2: { d: '2026-10-01', p: 31000, m2: 33.1, n: 1 } } } }),
  ].map((r) => [r.cx_id, r]),
);

export const FIXTURE_TODAY = '2026-11-30';

/** DS6 상세 비교 줄이 다 나오는 조건(집 종류·평수·돈 구간 id·꼭 원한 조건 — 실제 사람 값 아님) */
export const FIXTURE_DETAIL_FIELDS: IntakeFields = {
  use: { value: 'live', source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
  property_types: { value: ['apartment'], source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
  area_m2: { value: { min: 82.5, max: 115.5 }, source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
  cash_band: { value: 'c_10_15', source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
  must: { value: ['station_near'], source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
} as unknown as IntakeFields;

/** DS6 담기(5곳 — 마지막은 지금 조건에서 빠진 단지) */
export const FIXTURE_CART = ['fx-1', 'fx-3', 'fx-4', 'fx-6', 'fx-x1'].map((id, i) => ({ cx_id: id, url_id: id, name: id.startsWith('fx-x') ? '[가상] 빠진 단지 1' : `[가상] 단지 ${id.slice(3)}`, areas: ['30'], added_at: `2026-11-30T00:0${i}:00Z` }));

/** DS6 찜(2곳 + 자료에서 사라진 1곳) */
export const FIXTURE_FAVORITES = [
  { key: 'complex:fx-1', kind: 'complex' as const, id: 'fx-1', bjd_code: '1168010300', added_at: '2026-11-30T00:00:00Z', order: 0 },
  { key: 'complex:fx-x1', kind: 'complex' as const, id: 'fx-x1', bjd_code: '1168010300', added_at: '2026-11-30T00:01:00Z', order: 1 },
  { key: 'complex:fx-gone', kind: 'complex' as const, id: 'fx-gone', bjd_code: '1168010300', added_at: '2026-11-30T00:02:00Z', order: 2 },
];

/** 확인된 조건 몇 개(돈은 구간 id만) */
export const FIXTURE_FIELDS: IntakeFields = {
  use: { value: 'live', source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
  area_m2: { value: { min: 82.5, max: 115.5 }, source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
} as unknown as IntakeFields;
