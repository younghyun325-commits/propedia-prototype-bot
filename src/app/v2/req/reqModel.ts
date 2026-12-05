/**
 * DS7 새 확인 요청·결제·내 결과 화면의 순수 규칙(화면·시험 공용, 네트워크 없음).
 * - 자유 입력 연락처 모양 막기(전화·이메일·주민번호 — 값은 어디에도 남기지 않고 참·거짓만)
 * - 이 세션에만 두는 값(sessionStorage — 저장 버전 v19 그대로, D432): 단지별 "더 물어볼 것" 메모 · 로그인 왕복 때 돌아올 단계
 * - 결제 실패 코드 → 쉬운 말 · 요청 상태 → 쉬운 말·배지 · 진행 단계 · 보고서 줄
 */
import { plainCheck as P, REQ_STEPS } from '../../../copy/plainCheck';
import type { StatusKind } from '../../../ui/tokens';
import type { VerifyResult } from '../../../engine/verification/level';

/* ── 연락처 모양 ── */
const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/;
/** 휴대전화(010 등 — 구분자 - . 공백 허용, +82 형식)·지역 번호 전화 */
const PHONE = /(?:\+?82[-.\s]?)?0?1[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|(?:^|\D)0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/;
/** 주민등록번호 모양(앞 6자리 + 뒤 첫 자리 1~4 + 6자리) */
const RRN = /\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[-\s]?[1-4]\d{6}/;

/** 순수: 연락처처럼 보이는 글이 들어 있는지(값은 돌려주지 않음) */
export function hasContactLike(text: string): boolean {
  const t = text.normalize('NFKC');
  return EMAIL.test(t) || PHONE.test(t) || RRN.test(t);
}

/** 메모 정리: 줄바꿈 → 공백, 앞뒤 공백, 100자 */
export const cleanMemo = (s: string): string => s.replace(/[\r\n\t]+/g, ' ').slice(0, P.req.memoMax);

/* ── 이 세션에만 두는 값 ── */
export const MEMO_KEY = 'propedia-check-memo';
export const STEP_KEY = 'propedia-check-step';
/** DS13-F F4(D613) 조건 없이 요청할 때 고른 사는 방식·언제쯤(요청 한 번에만 — 조건 프로필·저장 v19에 넣지 않음) */
export const NOCOND_KEY = 'propedia-check-nocond';
export const NOCOND_USES = ['live', 'later', 'rent'] as const;
export type NoCondUse = (typeof NOCOND_USES)[number];
export const NOCOND_WHEN = ['3m', '6m', '1y', '2y', 'any'] as const;
export type NoCondWhen = (typeof NOCOND_WHEN)[number];
export interface NoCondPick {
  use: NoCondUse | null;
  when: NoCondWhen | null;
}

export function readNoCond(): NoCondPick {
  try {
    const raw = ss()?.getItem(NOCOND_KEY);
    const o = raw ? (JSON.parse(raw) as Partial<Record<keyof NoCondPick, unknown>>) : null;
    return {
      use: o && (NOCOND_USES as readonly unknown[]).includes(o.use) ? (o.use as NoCondUse) : null,
      when: o && (NOCOND_WHEN as readonly unknown[]).includes(o.when) ? (o.when as NoCondWhen) : null,
    };
  } catch {
    return { use: null, when: null };
  }
}

/**
 * 요청에 쓰는 프로필(순수): 확인된 조건이 있으면 그대로(기존 흐름), 없으면 이 화면에서 고른 사는 방식·언제쯤만 — 돈·집 수·통근 칸은 없음(D613).
 * 언제쯤은 질문 화면과 같은 규칙(moveInFromChoice)으로 'YYYY-MM'·'any'.
 */
export function requestProfile<P extends object>(noCond: boolean, pick: NoCondPick, confirmed: P, moveIn: (w: NoCondWhen) => string): P | { use?: NoCondUse; move_in_by?: string } {
  if (!noCond) return confirmed;
  return { ...(pick.use ? { use: pick.use } : {}), ...(pick.when ? { move_in_by: moveIn(pick.when) } : {}) };
}

export function writeNoCond(p: NoCondPick): void {
  try {
    ss()?.setItem(NOCOND_KEY, JSON.stringify(p));
  } catch {
    /* 저장소 없음 — 화면 값만 */
  }
}

function ss(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

/** 단지별 메모 읽기(모양이 틀리거나 연락처 모양이면 버림) */
export function readMemos(): Record<string, string> {
  try {
    const raw = ss()?.getItem(MEMO_KEY);
    const o = raw ? (JSON.parse(raw) as unknown) : null;
    if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(o as Record<string, unknown>))
      if (typeof v === 'string' && k.length <= 200 && v.length <= P.req.memoMax && !hasContactLike(v)) out[k] = v;
    return out;
  } catch {
    return {};
  }
}

/** 메모 쓰기 — 연락처 모양이면 저장하지 않고 false */
export function writeMemo(cxId: string, text: string): boolean {
  const v = cleanMemo(text);
  if (hasContactLike(v)) return false;
  const all = readMemos();
  if (v.trim()) all[cxId] = v;
  else delete all[cxId];
  try {
    ss()?.setItem(MEMO_KEY, JSON.stringify(all));
  } catch {
    /* 저장소 없음 — 화면 값만 */
  }
  return true;
}

export const clampStep = (n: number): number => (Number.isInteger(n) && n >= 1 && n <= REQ_STEPS ? n : 1);

/** 주소 ?step= → 단계. 없으면 로그인 왕복 때 둔 단계(한 번 읽고 지움) */
export function initialStep(search: string): number {
  const q = new URLSearchParams(search).get('step');
  if (q) return clampStep(Number(q));
  try {
    const s = ss()?.getItem(STEP_KEY);
    if (s) {
      ss()?.removeItem(STEP_KEY);
      return clampStep(Number(s));
    }
  } catch {
    /* 저장소 없음 */
  }
  return 1;
}

export function rememberStep(step: number): void {
  try {
    ss()?.setItem(STEP_KEY, String(clampStep(step)));
  } catch {
    /* 저장소 없음 */
  }
}

/* ── 결제 실패 ── */
/** 순수: 서버·결제사 코드 → 쉬운 말 한 줄(모르는 코드는 UNKNOWN) */
export function payFailText(code: string | null | undefined): string {
  return P.pay.reason[code ?? ''] ?? P.pay.reason.UNKNOWN!;
}

/* ── 요청 상태 ── */
export function statusText(status: string): string {
  return P.status[status] ?? P.status.submitted!;
}
export function statusKind(status: string): StatusKind {
  return P.statusKind[status] ?? 'unknown';
}

/** 진행 단계(0 접수 · 1 확인 중 · 2 결과). 환불·그만둠은 -1(단계 표시 대신 이유 한 줄) */
export function progressOf(status: string): number {
  if (status === 'submitted') return 0;
  if (status === 'paid' || status === 'in_progress') return 1;
  if (status === 'done') return 2;
  return -1;
}

/** 결제 전 상태인지(결제 버튼을 보일지) */
export const needsPay = (status: string): boolean => status === 'submitted';

/* ── 보고서 줄 ── */
export interface ReportRow {
  key: 'listing' | 'price' | 'same' | 'fresh' | 'visit';
  kind: StatusKind;
  label: string;
  line: string;
}

/** 순수: 서버 공개용 결과 → 항목별 줄(맞아요/아니에요/확인 불가). 통화 원문·사무소 이름은 쓰지 않는다 */
export function reportRows(r: VerifyResult): ReportRow[] {
  const R = P.report;
  const answered = r.counts.answered;
  const listing: ReportRow =
    answered === 0
      ? { key: 'listing', kind: 'unknown', label: R.row.listing, line: R.line.listingNone }
      : r.counts.yes > 0
        ? { key: 'listing', kind: 'ok', label: R.row.listing, line: R.line.listingYes(r.counts.yes) }
        : { key: 'listing', kind: 'no', label: R.row.listing, line: R.line.listingNo };
  const same: ReportRow =
    answered < 2
      ? { key: 'same', kind: 'unknown', label: R.row.same, line: R.line.sameOne }
      : r.consistency === 'mixed_availability' || r.consistency === 'price_gap'
        ? { key: 'same', kind: 'no', label: R.row.same, line: R.line.sameMixed }
        : { key: 'same', kind: 'ok', label: R.row.same, line: R.line.sameYes };
  const fresh: ReportRow =
    answered === 0
      ? { key: 'fresh', kind: 'unknown', label: R.row.fresh, line: R.line.listingNone }
      : r.freshness === 'stale'
        ? { key: 'fresh', kind: 'no', label: R.row.fresh, line: R.line.freshNo }
        : { key: 'fresh', kind: 'ok', label: R.row.fresh, line: R.line.freshYes };
  const visit: ReportRow =
    r.level === 'L3' ? { key: 'visit', kind: 'ok', label: R.row.visit, line: R.line.visitYes } : { key: 'visit', kind: 'unknown', label: R.row.visit, line: R.line.visitNone };
  // 부르는 가격은 숫자 없이 추정 범위와의 자리만(엔진 price_position 그대로)
  const price: ReportRow =
    r.median_asking === null
      ? { key: 'price', kind: 'unknown', label: R.row.price, line: R.line.priceNone }
      : r.price_position === 'in_range'
        ? { key: 'price', kind: 'ok', label: R.row.price, line: R.line.priceIn }
        : r.price_position === 'above'
          ? { key: 'price', kind: 'no', label: R.row.price, line: R.line.priceAbove }
          : r.price_position === 'below_15'
            ? { key: 'price', kind: 'no', label: R.row.price, line: R.line.priceBelow }
            : { key: 'price', kind: 'unknown', label: R.row.price, line: R.line.priceNoEst };
  return [listing, price, same, fresh, visit];
}

/** ISO 시각 → 서울 날짜 '12월 2일'(서버 created_at은 UTC — 서울 시각으로 바꿔 읽음, 모양이 틀리면 빈 글) */
export function dayText(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const d = new Date(t + 9 * 3600_000);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}
