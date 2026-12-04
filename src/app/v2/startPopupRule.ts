/**
 * DS12-A A6(D588) 시작 팝업 — 언제 띄울지(순수 규칙) + 이 기기 안 기록(v19 저장소 밖 키, 날짜만, 서버로 보내지 않음).
 * 이 파일은 팝업 묶음(StartPopup, 늦게 받음)만 읽는다. 셸 묶음이 읽는 것은 startPopupGate 하나(묶음을 받을지).
 */

/** 마지막 방문 날짜(YYYY-MM-DD)만 — 시각·주소·조건 값 없음 */
export const LAST_VISIT_KEY = 'propedia-last-visit';
/** 이 탭에서 닫았으면 다시 띄우지 않음 */
export const POPUP_CLOSED_KEY = 'propedia-start-popup-closed';
/** 다시 온 사람에게 "조건이 그대로인지" 묻는 간격(기본값, D588) */
export const REVISIT_DAYS = 7;

export type StartPopupKind = 'none' | 'start' | 'confirm';

export interface StartPopupInput {
  signedIn: boolean;
  /** 확인된 조건이 하나라도 있는지 */
  hasConditions: boolean;
  /** 지난 방문 날짜(없으면 null) */
  lastVisit: string | null;
  today: string;
  closed: boolean;
  nopopup: boolean;
}

/** 두 날짜(YYYY-MM-DD) 사이 날 수(틀린 모양이면 null) */
export function daysBetween(from: string, to: string): number | null {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(from) || !re.test(to)) return null;
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/** 로그인 안 함·닫음·검사용 `?nopopup=1` → 안 띄움. 조건 없음 → 시작, 조건 있고 지난 방문이 7일 이상 전 → 확인 */
export function decideStartPopup(i: StartPopupInput): StartPopupKind {
  if (!i.signedIn || i.closed || i.nopopup) return 'none';
  if (!i.hasConditions) return 'start';
  if (!i.lastVisit) return 'none';
  const d = daysBetween(i.lastVisit, i.today);
  return d !== null && d >= REVISIT_DAYS ? 'confirm' : 'none';
}

/** 서울 날짜(YYYY-MM-DD) */
export function seoulToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
}

export { noPopupParam } from './startPopupGate';

export function readLastVisit(): string | null {
  try {
    const v = globalThis.localStorage?.getItem(LAST_VISIT_KEY) ?? null;
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

export function writeLastVisit(day: string): void {
  try {
    globalThis.localStorage?.setItem(LAST_VISIT_KEY, day);
  } catch {
    /* 못 쓰면 다음에 다시 물을 수 있음 */
  }
}

export function readClosed(): boolean {
  try {
    return globalThis.sessionStorage?.getItem(POPUP_CLOSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markClosed(): void {
  try {
    globalThis.sessionStorage?.setItem(POPUP_CLOSED_KEY, '1');
  } catch {
    /* 못 쓰면 이 화면에서만 닫힘 */
  }
}
