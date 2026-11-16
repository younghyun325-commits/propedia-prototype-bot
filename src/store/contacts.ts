/**
 * P18 연락 준비 상태(순수 함수). store/analysis.ts의 contactPlan·callPrep·callLogs(persist, 이 브라우저 localStorage에만).
 * 즐겨찾기·담은 사무소·통화 준비·통화 기록은 URL·네트워크로 나가지 않는다(tests/p18-screens.test.tsx).
 *
 * - contactPlan: S15에서 [연락할 곳에 담기]한 (즐겨찾기 key × 사무소 id). 같은 쌍은 하나.
 * - callPrep: S16 준비 화면 입력. key = `${brokerId}_${complexKey}`. 대본은 저장하지 않고 매번 만든다(lib/callScript.ts).
 * - callLogs: S17 통화 기록(최대 300건). 넘으면 화면이 확인 모달을 띄우고, 확인하면 오래된 것부터 지운다.
 */
export interface ContactPlanItem {
  /** 즐겨찾기 key('complex:<id>' | 'officetel:<id>' | 'parcel:<pnu>') */
  complexKey: string;
  brokerId: string;
  /** ISO */
  addedAt: string;
}

/** S16 "통화에서 말하기" 항목 */
export const SPEAK_KEYS = [
  'complex',
  'use',
  'moveIn',
  'budget',
  'loan',
  'income',
  'assets',
  'loanProducts',
  'deposit',
] as const;
export type SpeakKey = (typeof SPEAK_KEYS)[number];
/** 기본값: 관심 단지·활용 방식·입주 시기·예산·대출 이용은 켬, 소득·자산·대출 상품·보증금은 끔 */
export const DEFAULT_SPEAK: Record<SpeakKey, boolean> = {
  complex: true,
  use: true,
  moveIn: true,
  budget: true,
  loan: true,
  income: false,
  assets: false,
  loanProducts: false,
  deposit: false,
};

export interface CallQuestion {
  id: string;
  text: string;
  checked: boolean;
  custom: boolean;
}

export interface CallPrepEntry {
  speakToggles: Record<SpeakKey, boolean>;
  moveInWhen: string;
  budgetText: string;
  questions: CallQuestion[];
  /** ISO */
  updatedAt: string;
}
export type CallPrepMap = Record<string, CallPrepEntry>;

export const callPrepKey = (brokerId: string, complexKey: string) => `${brokerId}_${complexKey}`;

export type ListingAnswer = 'yes' | 'no' | 'unknown';
export type TenantAnswer = 'none' | 'yes';
export type LienAnswer = 'none' | 'yes' | 'unknown';

export interface CallLog {
  id: string;
  brokerId: string;
  complexKey: string;
  /** YYYY-MM-DD */
  callDate: string;
  listing: ListingAnswer | null;
  /** 호가(만 원) */
  askingMan: number | null;
  unitDong: string;
  unitFloor: string;
  unitFacing: string;
  /** 전용면적(㎡) */
  areaM2: number | null;
  /** 입주 가능일(날짜 또는 텍스트) */
  moveIn: string;
  /** 관리비(월, 만 원) */
  maintenanceMan: number | null;
  tenant: TenantAnswer | null;
  tenantDepositMan: number | null;
  tenantRentMan: number | null;
  tenantEnd: string;
  lien: LienAnswer | null;
  /** 1,000자 이내 */
  memo: string;
  /** YYYY-MM-DD */
  nextContactDate: string | null;
  /** ISO */
  createdAt: string;
}

export const CALL_LOGS_MAX = 300;
export const CALL_MEMO_MAX = 1000;
export const CONTACT_PLAN_MAX = 100;

export function toggleContactIn(
  list: readonly ContactPlanItem[],
  complexKey: string,
  brokerId: string,
  nowIso: string,
): ContactPlanItem[] {
  const has = list.some((c) => c.complexKey === complexKey && c.brokerId === brokerId);
  if (has) return list.filter((c) => !(c.complexKey === complexKey && c.brokerId === brokerId));
  if (list.length >= CONTACT_PLAN_MAX) return [...list];
  return [...list, { complexKey, brokerId, addedAt: nowIso }];
}

/** 기록 추가. 300건이면 'full'(바꾸지 않음) — 화면이 확인 모달 뒤 dropOldest로 다시 부른다 */
export function addCallLogTo(
  list: readonly CallLog[],
  log: CallLog,
  dropOldest = false,
): { list: CallLog[]; result: 'added' | 'full' } {
  if (list.length >= CALL_LOGS_MAX && !dropOldest) return { list: [...list], result: 'full' };
  const sorted = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const keep = sorted.slice(Math.max(0, sorted.length - (CALL_LOGS_MAX - 1)));
  return { list: [...keep, log], result: 'added' };
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object';

/** persist에서 읽은 값 정리(형식이 맞지 않으면 버린다) */
export function sanitizeContactPlan(x: unknown): ContactPlanItem[] {
  if (!Array.isArray(x)) return [];
  return x.filter(
    (c): c is ContactPlanItem =>
      isObj(c) && typeof c.complexKey === 'string' && typeof c.brokerId === 'string',
  );
}
export function sanitizeCallPrep(x: unknown): CallPrepMap {
  return isObj(x) ? (x as CallPrepMap) : {};
}
export function sanitizeCallLogs(x: unknown): CallLog[] {
  if (!Array.isArray(x)) return [];
  return x.filter((c): c is CallLog => isObj(c) && typeof c.id === 'string').slice(-CALL_LOGS_MAX);
}
