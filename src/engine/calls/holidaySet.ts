/**
 * A03b D-3 공휴일 목록 → `Set<'YYYY-MM-DD'>`. 목록은 build:holidays가 data-src/holidays.yaml과 함께 만든 src/data/calls/holidays.json(같은 내용)을 읽는다.
 * 대체공휴일도 쉬는 날로 넣는다. 아직 받지 못했으면(status 'not_fetched') 빈 목록으로 판정하지 않고 오류 — 공휴일을 모른 채 통화 시각을 정하지 않게.
 */
import holidaysJson from '../../data/calls/holidays.json';

export interface HolidayList {
  status?: string;
  years?: readonly number[];
  days: readonly { date: string; kind: string }[];
}

export class HolidaysNotReadyError extends Error {}

export function holidaySetFrom(list: HolidayList): ReadonlySet<string> {
  if (list.status === 'not_fetched') throw new HolidaysNotReadyError('공휴일 목록을 아직 받지 못했어요(npm run fetch:holidays → npm run build:holidays).');
  return new Set(list.days.map((d) => d.date));
}

/** 빌드된 목록 */
export function loadHolidaySet(): ReadonlySet<string> {
  return holidaySetFrom(holidaysJson as HolidayList);
}
