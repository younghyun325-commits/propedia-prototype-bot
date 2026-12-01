/**
 * A11a-1 C 발신 판단 — 모든 발신은 이 함수 하나를 통과한다(CLAUDE.md 새 원칙 4). 사람 통화 콘솔(A11)·AI 통화(A15)·서버(A08 api/ops)가 같은 함수를 쓴다. 순수.
 * 막힘 이유를 **모두** 모아 돌려준다(첫 번째에서 멈추지 않음). 기본은 막힘: `DEFAULT_CALL_FLAGS` = 통화 꺼짐·허용 번호만(실제 중개사무소로 켜는 것은 영현 님 지시로만, 새 원칙 6).
 *  - 영업시간: A03b checkBusinessHours 그대로(일요일·점심·여는 시각 전·닫은 뒤 → OUTSIDE_HOURS, 공휴일 → HOLIDAY)
 *  - 공휴일 목록: API 목록 또는 확인된 수동 목록만 쓴다. 없거나 확인 전이면 HOLIDAY_DATA_MISSING(모르는 날에는 걸지 않음)
 *  - 사무소 상한: CALL_LIMIT(하루 1회·주 3회, 전체 사용자 합산 — 새 원칙 5). 오늘 1회 이상 → BROKER_DAILY_CAP, 이번 주 3회 이상 → BROKER_WEEKLY_CAP. 주 = 서울 시각 월~일(countCalls)
 *  - 동의: consent-texts.yaml 필수 항목 id `server_store`·`call_proxy` 둘 다
 *  - 대본: 지금 걸려는 대본 해시 ≠ 사용자가 승인한 해시 → SCRIPT_HASH_MISMATCH(새 원칙 3)
 *  - 단지 끝: 응답 2곳 이상 또는 시도 4곳 이상 → ITEM_DONE(계획서 자동 규칙)
 */
import { CALL_LIMIT } from '../brokers/selectForCheck';
import { checkBusinessHours, seoulParts } from './hours';
import { coversYear, usableHolidaySet, type HolidaySource } from './holidaySet';

export type CallBlock =
  | 'CALLS_DISABLED'
  | 'NOT_IN_ALLOWLIST'
  | 'OUTSIDE_HOURS'
  | 'HOLIDAY'
  | 'HOLIDAY_DATA_MISSING'
  | 'BROKER_OPTED_OUT'
  | 'BROKER_DAILY_CAP'
  | 'BROKER_WEEKLY_CAP'
  | 'SCRIPT_HASH_MISMATCH'
  | 'NO_CONSENT'
  | 'NOT_PAID'
  | 'ITEM_DONE';

export const CALL_BLOCKS: readonly CallBlock[] = [
  'CALLS_DISABLED',
  'NOT_IN_ALLOWLIST',
  'OUTSIDE_HOURS',
  'HOLIDAY',
  'HOLIDAY_DATA_MISSING',
  'BROKER_OPTED_OUT',
  'BROKER_DAILY_CAP',
  'BROKER_WEEKLY_CAP',
  'SCRIPT_HASH_MISMATCH',
  'NO_CONSENT',
  'NOT_PAID',
  'ITEM_DONE',
];

/** 기본값 = 막힘(CALLS_ENABLED 꺼짐, CALL_ALLOWLIST_ONLY 켬) */
export const DEFAULT_CALL_FLAGS = { callsEnabled: false, allowlistOnly: true } as const;
/** 발신에 필요한 동의 항목 id(data-src/consent-texts.yaml) */
export const REQUIRED_CONSENTS = ['server_store', 'call_proxy'] as const;
/** 단지 하나를 끝내는 규칙 */
export const ITEM_DONE_RULE = { answered: 2, attempted: 4 } as const;

/** 사람이 읽는 막힘 문구(운영자 화면) */
export const CALL_BLOCK_TEXT: Record<CallBlock, string> = {
  CALLS_DISABLED: '통화가 꺼져 있어요(통화 켜기는 영현 님 지시로만)',
  NOT_IN_ALLOWLIST: '허용된 번호가 아니에요(허용 번호만 걸 수 있어요)',
  OUTSIDE_HOURS: '영업시간이 아니에요(평일 10:00~18:30, 토요일 10:00~15:00, 점심 12:00~13:00 제외)',
  HOLIDAY: '공휴일이에요',
  HOLIDAY_DATA_MISSING: '공휴일 목록이 확인되지 않았어요(모르는 날에는 걸지 않아요)',
  BROKER_OPTED_OUT: '수신 거부한 사무소예요',
  BROKER_DAILY_CAP: '이 사무소에는 오늘 이미 걸었어요(하루 1회)',
  BROKER_WEEKLY_CAP: '이 사무소에는 이번 주 3번 걸었어요(주 3회)',
  SCRIPT_HASH_MISMATCH: '사용자가 승인한 대본과 달라요',
  NO_CONSENT: '필수 동의가 없어요(서버 저장·대신 물어보기)',
  NOT_PAID: '결제가 끝나지 않았어요',
  ITEM_DONE: '이 단지는 확인이 끝났어요(응답 2곳 또는 시도 4곳)',
};

/** 전화번호 정규화(숫자만, 나라 번호 82 → 0 — 국내 번호는 늘 0으로 시작해 82로 시작하지 않는다) */
export function normalizePhone(p: string): string {
  const d = p.replace(/\D/g, '');
  return d.startsWith('82') ? `0${d.slice(2)}` : d;
}

const DAY_MS = 86_400_000;
/** 서울 날짜 'YYYY-MM-DD' → 그 주 월요일 날짜 */
function mondayOf(date: string): string {
  const t = Date.parse(`${date}T00:00:00Z`);
  const wd = new Date(t).getUTCDay(); // 0=일
  const back = (wd + 6) % 7;
  return new Date(t - back * DAY_MS).toISOString().slice(0, 10);
}

/** 이 사무소에 건 시각들 → 오늘·이번 주(서울 시각, 월~일) 횟수 */
export function countCalls(callTimes: readonly Date[], now: Date): { today: number; week: number } {
  const n = seoulParts(now).date;
  const nm = mondayOf(n);
  let today = 0;
  let week = 0;
  for (const t of callTimes) {
    const d = seoulParts(t).date;
    if (d > n) continue;
    if (d === n) today += 1;
    if (mondayOf(d) === nm) week += 1;
  }
  return { today, week };
}

export interface CanPlaceCallInput {
  now: Date;
  flags: { callsEnabled: boolean; allowlistOnly: boolean };
  /** 허용 전화번호(정규화) */
  allowlist: ReadonlySet<string>;
  broker: { reg_no: string; phone: string };
  /** 수신 거부 — 등록번호 또는 정규화한 전화번호 */
  optOut: ReadonlySet<string>;
  /** 이 사무소, 전체 사용자 합산 */
  counts: { today: number; week: number };
  holidays: HolidaySource;
  request: { paid: boolean; consents: readonly string[]; approvedScriptHash: string };
  /** 지금 걸려는 대본의 해시 */
  scriptHash: string;
  itemState: { answered: number; attempted: number };
}

export type CanPlaceCallResult = { ok: true } | { ok: false; blocks: CallBlock[] };

export function canPlaceCall(input: CanPlaceCallInput): CanPlaceCallResult {
  const blocks: CallBlock[] = [];
  const phone = normalizePhone(input.broker.phone);
  if (!input.flags.callsEnabled) blocks.push('CALLS_DISABLED');
  if (input.flags.allowlistOnly && !input.allowlist.has(phone)) blocks.push('NOT_IN_ALLOWLIST');

  // A08 P1-2(H-71): 목록이 다루지 않는 해(예: 마지막 해 12월 31일 이후)면 모르는 날로 본다
  const set = coversYear(input.holidays, seoulParts(input.now).date) ? usableHolidaySet(input.holidays) : null;
  const hours = checkBusinessHours(input.now, set ?? new Set());
  if (!hours.ok) blocks.push(hours.reason === 'HOLIDAY' ? 'HOLIDAY' : 'OUTSIDE_HOURS');
  if (!set) blocks.push('HOLIDAY_DATA_MISSING');

  if (input.optOut.has(input.broker.reg_no) || (phone && input.optOut.has(phone))) blocks.push('BROKER_OPTED_OUT');
  if (input.counts.today >= CALL_LIMIT.perDay) blocks.push('BROKER_DAILY_CAP');
  if (input.counts.week >= CALL_LIMIT.perWeek) blocks.push('BROKER_WEEKLY_CAP');
  if (!input.scriptHash || input.scriptHash !== input.request.approvedScriptHash) blocks.push('SCRIPT_HASH_MISMATCH');
  if (!REQUIRED_CONSENTS.every((c) => input.request.consents.includes(c))) blocks.push('NO_CONSENT');
  if (!input.request.paid) blocks.push('NOT_PAID');
  if (input.itemState.answered >= ITEM_DONE_RULE.answered || input.itemState.attempted >= ITEM_DONE_RULE.attempted) blocks.push('ITEM_DONE');

  // 같은 순서로(CALL_BLOCKS)
  const sorted = CALL_BLOCKS.filter((b) => blocks.includes(b));
  return sorted.length ? { ok: false, blocks: sorted } : { ok: true };
}
