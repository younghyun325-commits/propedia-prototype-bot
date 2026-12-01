/**
 * A09a-1 C 확인 요청 "물어볼 것". 기본 4개(매물 유무 → 호가 → 층 → 입주 가능 시기, check-questions.yaml 순서).
 * INF-04: 확인된 입주 희망 시기(move_in_by)가 오늘부터 6개월 안이면 세입자·입주일을 매물 유무 바로 다음에 자동으로 더한다(auto, reason 'INF-04').
 * 매물 유무는 뺄 수 없고(다른 질문의 전제) 나머지는 끌 수 있다 — 끈 목록은 화면 상태(applyOff). 확인 안 된 값은 쓰지 않는다(D278).
 */
import checkTexts from '../../data/check/checkTexts.json';
import type { IntakeValues } from '../../domain/intakeStored';
import { monthsUntil } from '../../domain/intakeProfile';
import type { CheckQuestionDef, CheckTexts, QuestionId } from './types';

export type { QuestionId } from './types';
export const CHECK_TEXTS = checkTexts as CheckTexts;
/** INF-04 기준(개월) — data-src/inference-rules.yaml INF-04와 같은 6개월 */
export const INF04_MONTHS = 6;

export type ConfirmedProfile = Partial<IntakeValues>;

export interface CheckQuestion {
  id: QuestionId;
  auto: boolean;
  reason?: 'INF-04';
}

export const questionDef = (id: QuestionId): CheckQuestionDef => CHECK_TEXTS.questions.find((q) => q.id === id)!;
export const isLockedQuestion = (id: QuestionId) => questionDef(id).locked;

/** 입주가 오늘부터 6개월 안인지(확인된 'YYYY-MM'만, 'any'·없음은 아님). 이미 지난 달도 안으로 본다 */
export function moveInSoon(profile: ConfirmedProfile, today: string): boolean {
  const v = profile.move_in_by;
  if (!v || v === 'any') return false;
  const n = monthsUntil(v, today);
  return n !== null && n <= INF04_MONTHS;
}

export function buildQuestions(profile: ConfirmedProfile, today: string): CheckQuestion[] {
  const base = CHECK_TEXTS.questions.filter((q) => q.default).map((q): CheckQuestion => ({ id: q.id, auto: false }));
  if (!moveInSoon(profile, today)) return base;
  const extra: CheckQuestion[] = [
    { id: 'tenant', auto: true, reason: 'INF-04' },
    { id: 'move_in_ready', auto: true, reason: 'INF-04' },
  ];
  return [base[0]!, ...extra, ...base.slice(1)];
}

/** 끈 질문을 뺀 목록(잠긴 질문은 꺼져 있어도 남김) */
export function applyOff(list: readonly CheckQuestion[], off: ReadonlySet<string> | readonly string[]): CheckQuestion[] {
  const s = off instanceof Set ? off : new Set(off as readonly string[]);
  return list.filter((q) => isLockedQuestion(q.id) || !s.has(q.id));
}
