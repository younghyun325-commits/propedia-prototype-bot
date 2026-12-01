// A11a-1 B 호가 입력 도우미(krw.ts 읽기 그대로 + 정확한 표시)
import { describe, expect, it } from 'vitest';
import { parseAskingInput } from '../../../src/engine/calls/amountInput';

const E = 100_000_000;
const cases: [string, number, number, string][] = [
  ['15억5천', 15.5 * E, 15.5 * E, '15억 5,000만 원'],
  ['15억 5천', 15.5 * E, 15.5 * E, '15억 5,000만 원'],
  ['15억 5', 15.5 * E, 15.5 * E, '15억 5,000만 원'],
  ['15억 5천만 원', 15.5 * E, 15.5 * E, '15억 5,000만 원'],
  ['15억5000', 15.5 * E, 15.5 * E, '15억 5,000만 원'],
  ['16억', 16 * E, 16 * E, '16억 원'],
  ['약 16억', 16 * E, 16 * E, '16억 원'],
  ['16억 정도', 16 * E, 16 * E, '16억 원'],
  ['15~16억', 15 * E, 16 * E, '15억 원 ~ 16억 원'],
  ['15억~16억', 15 * E, 16 * E, '15억 원 ~ 16억 원'],
  ['15억 5천에서 16억 사이', 15.5 * E, 16 * E, '15억 5,000만 원 ~ 16억 원'],
  ['1,550,000,000원', 15.5 * E, 15.5 * E, '15억 5,000만 원'],
  ['삼십억', 30 * E, 30 * E, '30억 원'],
  ['9억 8천만', 980_000_000, 980_000_000, '9억 8,000만 원'],
  ['2억 3,500만', 2.35 * E, 2.35 * E, '2억 3,500만 원'],
];

describe('A11a-1 parseAskingInput', () => {
  it.each(cases)('%s', (t, lo, hi, preview) => {
    expect(parseAskingInput(t)).toEqual({ min: lo, max: hi, preview });
  });
  it('읽지 못함·빈 글·범위 밖', () => {
    expect(parseAskingInput('')).toMatchObject({ min: null, reason: 'empty' });
    expect(parseAskingInput('1550')).toMatchObject({ min: null, reason: 'unreadable' });
    expect(parseAskingInput('많이')).toMatchObject({ min: null, reason: 'unreadable' });
    expect(parseAskingInput('15만')).toMatchObject({ min: null, reason: 'out_of_range' });
    expect(parseAskingInput('310억')).toMatchObject({ min: null, reason: 'out_of_range' });
  });
});
