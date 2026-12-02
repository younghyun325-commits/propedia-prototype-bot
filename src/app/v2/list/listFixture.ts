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
  item(5, { conds: [cond('price_margin', 'met'), cond('station_near', 'unmet')] }),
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

export const FIXTURE_ROWS: ReadonlyMap<string, MasterRow> = new Map(
  [row(1), row(2), row(3), row(4), row(5, { center: null }), row(6, { type: 'officetel', summary: { ...row(6).summary, regulation_ids: ['adjusted-area'] } })].map((r) => [r.cx_id, r]),
);

export const FIXTURE_TODAY = '2026-11-30';

/** 확인된 조건 몇 개(돈은 구간 id만) */
export const FIXTURE_FIELDS: IntakeFields = {
  use: { value: 'live', source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
  area_m2: { value: { min: 82.5, max: 115.5 }, source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
} as unknown as IntakeFields;
