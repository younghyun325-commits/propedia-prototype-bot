/** P32 B-2 알림 문구(formatChangeNotice 한 곳): 증감 / 0 생략 / 변화 없음 */
import { describe, expect, it } from 'vitest';
import { formatChangeNotice } from '../src/engine/conditions/notice';
import { forbiddenIn } from '../src/lib/wording';

const c = (green: number, yellow: number, red: number, gray: number) => ({
  green,
  yellow,
  red,
  gray,
});

describe('P32 알림 문구', () => {
  it('증감: "조건이 바뀌었어요 · 초록 +3 · 빨강 −2"', () => {
    expect(formatChangeNotice(c(1, 5, 10, 2), c(4, 5, 8, 2))).toBe(
      '조건이 바뀌었어요 · 초록 +3 · 빨강 −2',
    );
    expect(formatChangeNotice(c(1, 5, 10, 2), c(0, 6, 11, 1))).toBe(
      '조건이 바뀌었어요 · 초록 −1 · 노랑 +1 · 빨강 +1 · 회색 −1',
    );
  });
  it('0인 색은 뺀다', () => {
    expect(formatChangeNotice(c(1, 5, 10, 2), c(1, 7, 8, 2))).toBe(
      '조건이 바뀌었어요 · 노랑 +2 · 빨강 −2',
    );
  });
  it('모두 0이면 "단지 색은 그대로예요"', () => {
    expect(formatChangeNotice(c(1, 5, 10, 2), c(1, 5, 10, 2))).toBe(
      '조건이 바뀌었어요 · 단지 색은 그대로예요',
    );
  });
  it('이전 값이 없거나 아직 셀 수 없을 때', () => {
    expect(formatChangeNotice(null, c(3, 0, 0, 0))).toBe('조건이 바뀌었어요 · 초록 3곳');
    expect(formatChangeNotice(c(1, 1, 1, 1), null)).toContain('자금 계산이 끝나면');
  });
  it('금지어 없음', () => {
    for (const t of [
      formatChangeNotice(c(1, 5, 10, 2), c(4, 5, 8, 2)),
      formatChangeNotice(c(1, 1, 1, 1), c(1, 1, 1, 1)),
    ])
      expect(forbiddenIn(t)).toEqual([]);
  });
});
