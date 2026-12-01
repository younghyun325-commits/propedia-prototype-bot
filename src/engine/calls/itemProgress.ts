/**
 * A11a-1 E 단지 하나의 진행 상태. 입력 = 그 단지의 통화 기록(사무소 등록번호 + 결과) + 선정 사무소 목록(selectForCheck 순서). 순수.
 *  - answered = 응답(outcome answered)한 서로 다른 사무소 수, attempted = 건 서로 다른 사무소 수(같은 사무소를 다시 걸어도 1곳)
 *  - done = 응답 2곳 이상 또는 시도 4곳 이상(canPlaceCall ITEM_DONE_RULE과 같은 규칙)
 *  - next = 선정 순서에서 아직 안 건 곳 중 첫 번째. 수신 거부(opt_out — 다른 요청에서 받은 것 포함)·없는 번호(wrong_number)였던 곳은 건너뜀
 */
import { ITEM_DONE_RULE } from './canPlaceCall';
import type { CallOutcome } from './resultSchema';

export interface CallRecord {
  reg_no: string;
  outcome: CallOutcome;
  called_at: string;
}

export type ProgressReason = 'answered_enough' | 'attempted_enough' | 'no_more_brokers' | 'in_progress';

export interface ItemProgress {
  answered: number;
  attempted: number;
  done: boolean;
  next: string | null;
  reason: ProgressReason;
}

export function itemProgress(records: readonly CallRecord[], selected: readonly { reg_no: string }[], optOut: ReadonlySet<string> = new Set()): ItemProgress {
  const called = new Set(records.map((r) => r.reg_no));
  const answered = new Set(records.filter((r) => r.outcome === 'answered').map((r) => r.reg_no)).size;
  const attempted = called.size;
  const skip = new Set([...optOut, ...records.filter((r) => r.outcome === 'opt_out' || r.outcome === 'wrong_number').map((r) => r.reg_no)]);
  if (answered >= ITEM_DONE_RULE.answered) return { answered, attempted, done: true, next: null, reason: 'answered_enough' };
  if (attempted >= ITEM_DONE_RULE.attempted) return { answered, attempted, done: true, next: null, reason: 'attempted_enough' };
  const next = selected.find((b) => !called.has(b.reg_no) && !skip.has(b.reg_no))?.reg_no ?? null;
  if (next === null) return { answered, attempted, done: true, next: null, reason: 'no_more_brokers' };
  return { answered, attempted, done: false, next, reason: 'in_progress' };
}
