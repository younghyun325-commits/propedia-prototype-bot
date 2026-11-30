/**
 * A03b D-3 중개사무소 영업시간 판정(서울 시각 기준, 실행 컴퓨터 시간대와 무관). A11(사람 통화 콘솔)·A15(canPlaceCall)에서 쓴다 — 지금은 부르는 곳이 없다.
 * 평일 10:00 이상 18:30 미만, 토요일 10:00 이상 15:00 미만, 12:00 이상 13:00 미만은 점심(LUNCH), 일요일 SUNDAY, 공휴일·대체공휴일 HOLIDAY.
 * 판정 순서: 일요일 → 공휴일 → 여는 시각 전 → 닫는 시각 뒤 → 점심.
 */
export type HoursCheck = { ok: boolean; reason?: 'SUNDAY' | 'HOLIDAY' | 'LUNCH' | 'BEFORE_OPEN' | 'AFTER_CLOSE' };

/** 대한민국은 일광 절약 시간이 없어 서울 = UTC+9 고정 */
const SEOUL_OFFSET_MS = 9 * 3600 * 1000;

/** 서울 날짜 'YYYY-MM-DD'·요일(0=일)·하루 중 분 */
export function seoulParts(at: Date): { date: string; weekday: number; minutes: number } {
  const s = new Date(at.getTime() + SEOUL_OFFSET_MS);
  return { date: s.toISOString().slice(0, 10), weekday: s.getUTCDay(), minutes: s.getUTCHours() * 60 + s.getUTCMinutes() };
}

const OPEN = 10 * 60;
const CLOSE_WEEKDAY = 18 * 60 + 30;
const CLOSE_SATURDAY = 15 * 60;
const LUNCH_FROM = 12 * 60;
const LUNCH_TO = 13 * 60;

export function checkBusinessHours(at: Date, holidays: ReadonlySet<string>): HoursCheck {
  const { date, weekday, minutes } = seoulParts(at);
  if (weekday === 0) return { ok: false, reason: 'SUNDAY' };
  if (holidays.has(date)) return { ok: false, reason: 'HOLIDAY' };
  if (minutes < OPEN) return { ok: false, reason: 'BEFORE_OPEN' };
  if (minutes >= (weekday === 6 ? CLOSE_SATURDAY : CLOSE_WEEKDAY)) return { ok: false, reason: 'AFTER_CLOSE' };
  if (minutes >= LUNCH_FROM && minutes < LUNCH_TO) return { ok: false, reason: 'LUNCH' };
  return { ok: true };
}
