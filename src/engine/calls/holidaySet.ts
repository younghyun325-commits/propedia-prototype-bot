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

/**
 * `years` = 목록이 다루는 해(A08 P1-2 H-71 보수 규칙): 그 밖의 해(예: 마지막 해 12월 31일 이후)는 canPlaceCall이 HOLIDAY_DATA_MISSING.
 * 없으면(직접 만든 시험용 값) 해 검사를 하지 않는다.
 * 수동 목록의 `confidence: uncertain` 날(지정 여부가 불확실한 날)도 set에 넣어 **공휴일로 막는다**.
 */
export type HolidaySource =
  | { kind: 'api'; set: ReadonlySet<string>; years?: ReadonlySet<number> }
  | { kind: 'manual'; set: ReadonlySet<string>; confirmed: boolean; years?: ReadonlySet<number> }
  | { kind: 'missing' };

const yearsOf = (declared: readonly number[] | undefined, days: readonly { date: string }[]): ReadonlySet<number> =>
  new Set(declared && declared.length ? declared : days.map((d) => Number(d.date.slice(0, 4))));

export function holidaySourceFrom(api: HolidayList | null, manual: ManualHolidayList | null): HolidaySource {
  if (api && api.status !== 'not_fetched' && api.days.length > 0) {
    return { kind: 'api', set: new Set(api.days.map((d) => d.date)), years: yearsOf(api.years, api.days) };
  }
  if (manual && manual.days.length > 0) {
    return {
      kind: 'manual',
      set: new Set(manual.days.map((d) => d.date)),
      confirmed: manual.status === 'confirmed' && !!manual.confirmed_by,
      years: yearsOf(manual.years, manual.days),
    };
  }
  return { kind: 'missing' };
}

/** 이 날짜('YYYY-MM-DD')의 해를 목록이 다루는지(years가 없으면 참) */
export function coversYear(src: HolidaySource, date: string): boolean {
  if (src.kind === 'missing') return false;
  return !src.years || src.years.has(Number(date.slice(0, 4)));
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
