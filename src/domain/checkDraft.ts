/**
 * A09a-2 확인 요청 임시 저장(store v19 `checkDraft`, 기기 안에만 — 서버·주소·로그로 보내지 않음). 순수 함수.
 * 담는 것: 어디까지 왔는지(reached 1~5) · 끈 질문 id · 말하기 스위치 · 단지별 '물어볼 단지에서 뺌'이 아니라 cx 목록(담긴 단지가 바뀌면 그 단지 줄만 정리) · 바꾼 시각.
 * 돈 값·프로필 값·대본 글은 담지 않는다(대본은 매번 만든다 — tests/privacy/no-raw-money). 평형 선택은 checkCart(같은 저장소)에 둔다.
 */
import { QUESTION_IDS, type QuestionId } from './checkQuestionIds';

const TOGGLE_KEYS = ['budget', 'move_in', 'use', 'homes'] as const;
export type DraftToggleKey = (typeof TOGGLE_KEYS)[number];

export interface CheckDraft {
  /** 지나온 가장 먼 단계(1~5) */
  reached: number;
  /** 끈 질문(매물 유무는 들어가지 않음) */
  off: QuestionId[];
  /** 켤 수 있는 스위치 4개만(잠긴 4개는 저장하지 않음 — 늘 끔) */
  toggles: Partial<Record<DraftToggleKey, boolean>>;
  /** 이 초안을 만든 단지들(담긴 단지가 빠지면 그 줄을 지움) */
  cx_ids: string[];
  updated_at: string;
  /** A08-3 서버로 보낸 뒤 받은 요청 id(선택 칸 — 없던 저장값도 그대로 읽힘, 저장 버전 그대로 v19). 서버 전송 성공 뒤에도 초안은 지우지 않는다 */
  submitted_id?: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const emptyCheckDraft = (at: string): CheckDraft => ({ reached: 1, off: [], toggles: {}, cx_ids: [], updated_at: at });

/** 저장값 정리: 형식이 틀린 칸은 버림(모르는 칸·잠긴 스위치·매물 유무 끄기·돈처럼 보이는 칸 모두 버림) */
export function sanitizeCheckDraft(raw: unknown): CheckDraft | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const at = typeof r.updated_at === 'string' && r.updated_at.length <= 40 ? r.updated_at : null;
  if (!at) return null;
  const reached = typeof r.reached === 'number' && Number.isInteger(r.reached) ? Math.min(5, Math.max(1, r.reached)) : 1;
  const off = Array.isArray(r.off) ? [...new Set(r.off.filter((x): x is QuestionId => typeof x === 'string' && (QUESTION_IDS as readonly string[]).includes(x) && x !== 'listing_exists'))] : [];
  const toggles: CheckDraft['toggles'] = {};
  if (r.toggles && typeof r.toggles === 'object') for (const k of TOGGLE_KEYS) if (typeof (r.toggles as Record<string, unknown>)[k] === 'boolean') toggles[k] = (r.toggles as Record<string, boolean>)[k];
  const cx_ids = Array.isArray(r.cx_ids) ? [...new Set(r.cx_ids.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 200))].slice(0, 5) : [];
  const submitted = typeof r.submitted_id === 'string' && UUID_RE.test(r.submitted_id) ? r.submitted_id : null;
  return { reached, off, toggles, cx_ids, updated_at: at, ...(submitted ? { submitted_id: submitted } : {}) };
}

/** 담긴 단지가 바뀌면 초안의 단지 줄만 맞춘다(빠진 단지 지움, 새로 담긴 단지 더함) — 나머지(질문·스위치)는 그대로 */
export function syncDraftCart(d: CheckDraft, cartIds: readonly string[]): CheckDraft {
  const keep = d.cx_ids.filter((x) => cartIds.includes(x));
  const add = cartIds.filter((x) => !keep.includes(x));
  const next = [...keep, ...add];
  return next.length === d.cx_ids.length && next.every((x, i) => x === d.cx_ids[i]) ? d : { ...d, cx_ids: next };
}

/** v18 → v19: 없으면 null, v19 이상은 형식만 정리 */
export function migrateCheckDraftV19(state: Record<string, unknown>, version: number): CheckDraft | null {
  return version < 19 ? null : sanitizeCheckDraft(state.checkDraft);
}
