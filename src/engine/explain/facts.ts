/**
 * A06-2 E 설명 문장 근거 사실 모으기(순수). 카드는 처음엔 **단지 마스터**만으로(사실 파일을 받기 전), 사실 파일을 받으면 그 값으로 덮는다.
 * 마스터 요약 칸은 사실 묶음(engine/facts/build)이 만든 값을 옮긴 것이라 같은 값 — 숫자를 다시 계산하지 않는다(D283).
 * 엔진 결과(listup.*)는 guard engineFacts(리스트업 항목)에서.
 */
import type { MasterRow } from '../../data/complexMaster';
import type { Fact } from '../facts/types';
import type { ListupItem } from '../listup/types';
import { engineFacts, type FactLookup, type GuardFact } from './guard';

const ok = (value: unknown, unit: string): GuardFact => ({ value, unit, status: value === null || value === undefined ? 'unknown' : 'ok' });

/** 마스터 행 → 사실(id 틀은 data-src/fact-ids.yaml과 같음) */
export function masterFacts(row: MasterRow | undefined, item: ListupItem, hubId?: string | null): Map<string, GuardFact> {
  const m = new Map<string, GuardFact>();
  if (row) {
    m.set('complex.households', ok(row.households, '세대'));
    m.set('complex.approved_ym', ok(row.approved_ym, 'YYYY-MM'));
    m.set('complex.approved_date', ok(row.approved_date, 'YYYY-MM-DD'));
    m.set('complex.approved_year', ok(row.approved_year, '년'));
    const s = row.summary;
    for (const [band, e] of Object.entries(s.est ?? {})) {
      m.set(`price.est.${band}.p50`, ok(e.p50, '만원'));
      m.set(`price.est.${band}.range80`, e.low !== null && e.high !== null ? ok({ low: e.low, high: e.high }, '만원') : ok(null, '만원'));
      m.set(`price.est.${band}.grade`, ok(e.grade ?? null, '등급'));
    }
    for (const [band, sales] of Object.entries(s.trades_36m ?? {})) m.set(`trade.${band}.sales_36m`, ok(sales, '만원'));
    if (s.station) {
      m.set('transit.station.nearest', ok(s.station.name, '역'));
      m.set('transit.station.dist_m', ok(s.station.dist_m, 'm(직선)'));
    }
    m.set('transit.station.beyond_2km', ok(s.station_beyond_2km === true, '참/거짓'));
    m.set('edu.academy.r1km', ok(s.academy_r1km, '곳'));
    if (s.school) {
      m.set('edu.school.assigned', ok(s.school.name, '학교'));
      m.set('edu.school.dist_m', ok(s.school.dist_m, 'm(직선)'));
    }
    for (const id of s.regulation_ids) m.set(`reg.${id}`, ok(true, '적용'));
    m.set('pub_price.year', ok(s.pubprice_year, '년'));
  }
  // 통근: 엔진이 읽은 목적지 파일 값(조건 결과)
  const c = item.conds.find((x) => x.id === 'commute');
  if (c && hubId) m.set(`transit.commute.${hubId}`, typeof c.value === 'number' ? ok({ minutes: c.value }, '분·환승') : { value: null, unit: '분·환승', status: 'unknown' });
  for (const [k, v] of engineFacts(item)) m.set(k, v);
  return m;
}

/** 마스터 사실 + (받았으면) 단지 사실 파일 — 파일 값이 먼저 */
export function factLookup(master: ReadonlyMap<string, GuardFact>, file: readonly Fact[] | null): FactLookup & { ids: () => string[] } {
  const fromFile = new Map((file ?? []).map((f) => [f.id, { value: f.value, unit: f.unit, status: f.status } as GuardFact]));
  return {
    get: (id) => fromFile.get(id) ?? master.get(id),
    ids: () => [...new Set([...master.keys(), ...fromFile.keys()])],
  };
}
