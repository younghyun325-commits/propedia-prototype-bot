/**
 * A03b D-3 → A11a-1 D 공휴일 목록 → `HolidaySource`. 대체공휴일도 쉬는 날로 넣는다.
 *  - API 목록(build:holidays가 만든 src/data/calls/holidays.json, 한국천문연구원 특일 정보)을 받았으면 그것(kind 'api').
 *  - 없고 수동 목록(data-src/holidays-manual.yaml → holidays-manual.json)이 있으면 kind 'manual'(confirmed = 영현 확인, 관문 H-71).
 *  - 둘 다 없으면 kind 'missing'.
 * 공휴일을 모른 채 통화하지 않게 판단은 canPlaceCall이 한다(missing·확인 전 수동 → HOLIDAY_DATA_MISSING). 예전처럼 오류를 던지지 않는다.
 */
import holidaysJson from '../../data/calls/holidays.json';
import manualJsonFile from '../../data/calls/holidays-manual.json';

export interface HolidayList {
  status?: string;
  years?: readonly number[];
  days: readonly { date: string; kind: string }[];
}
export interface ManualHolidayList {
  status: string;
  confirmed_by: string | null;
  confirmed_on?: string | null;
  years: readonly number[];
  days: readonly { date: string; kind: string }[];
}

export type HolidaySource =
  | { kind: 'api'; set: ReadonlySet<string> }
  | { kind: 'manual'; set: ReadonlySet<string>; confirmed: boolean }
  | { kind: 'missing' };

export function holidaySourceFrom(api: HolidayList | null, manual: ManualHolidayList | null): HolidaySource {
  if (api && api.status !== 'not_fetched' && api.days.length > 0) return { kind: 'api', set: new Set(api.days.map((d) => d.date)) };
  if (manual && manual.days.length > 0) {
    return { kind: 'manual', set: new Set(manual.days.map((d) => d.date)), confirmed: manual.status === 'confirmed' && !!manual.confirmed_by };
  }
  return { kind: 'missing' };
}

/** 빌드된 두 목록 */
export function loadHolidaySource(): HolidaySource {
  return holidaySourceFrom(holidaysJson as HolidayList, manualJsonFile as ManualHolidayList);
}

/** 통화에 쓸 수 있는 목록이면 그 날짜 Set, 아니면 null(API 또는 확인된 수동 목록만) */
export function usableHolidaySet(src: HolidaySource): ReadonlySet<string> | null {
  if (src.kind === 'api') return src.set;
  if (src.kind === 'manual' && src.confirmed) return src.set;
  return null;
}
