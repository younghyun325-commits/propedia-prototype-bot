/**
 * A11a-1 B 호가 입력 도우미. 운영자가 통화하며 적은 글("15억5천", "15~16억", "15억 5")을 원 단위 범위로 읽고, 입력 옆에 보일 확인 글(preview)을 만든다.
 * 읽기는 A06 krw.ts parseKrw·parseKrwRange 그대로(새 규칙 없음), 표시는 lib/money formatMan(정확한 값 — "15억 5,000만 원"). 순수.
 */
import { formatMan, parseKrw, parseKrwRange } from '../shared/krw';
import { ASKING_MAX_WON, ASKING_MIN_WON } from './resultSchema';

export type AskingParse =
  | { min: number; max: number; preview: string }
  | { min: null; max: null; preview: null; reason: 'empty' | 'unreadable' | 'out_of_range' };

export const AMOUNT_REASON_TEXT: Record<'empty' | 'unreadable' | 'out_of_range', string> = {
  empty: '호가를 적어 주세요',
  unreadable: '금액으로 읽지 못했어요. 예: 15억 5천, 15~16억',
  out_of_range: '1억 원 미만이거나 300억 원을 넘어요. 단위를 확인해 주세요',
};

const show = (won: number) => formatMan(won / 10_000);

export function parseAskingInput(text: string): AskingParse {
  const t = text.trim();
  if (!t) return { min: null, max: null, preview: null, reason: 'empty' };
  let lo: number;
  let hi: number;
  const range = parseKrwRange(t);
  if (range) {
    lo = range.low;
    hi = range.high;
  } else {
    const one = parseKrw(t);
    if (!one) return { min: null, max: null, preview: null, reason: 'unreadable' };
    lo = hi = one.won;
  }
  if (lo < ASKING_MIN_WON || hi > ASKING_MAX_WON) return { min: null, max: null, preview: null, reason: 'out_of_range' };
  return { min: lo, max: hi, preview: lo === hi ? show(lo) : `${show(lo)} ~ ${show(hi)}` };
}
