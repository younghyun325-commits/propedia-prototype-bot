import { describe, expect, it } from 'vitest';
import { formatInputNumber, formatMan, formatManShort, parseMoneyInput } from './money';

describe('money', () => {
  it('formatMan', () => {
    expect(formatMan(12000)).toBe('1억 2,000만 원');
    expect(formatMan(9000)).toBe('9,000만 원');
    expect(formatMan(40000)).toBe('4억 원');
    expect(formatMan(0)).toBe('0원');
    expect(formatMan(500)).toBe('500만 원');
    expect(formatMan(123456)).toBe('12억 3,456만 원');
    expect(formatMan(15684.28)).toBe('1억 5,684만 원');
  });

  it('formatManShort', () => {
    expect(formatManShort(9000)).toBe('9천만 원');
    expect(formatManShort(12000)).toBe('1억 2천만 원');
    expect(formatManShort(40000)).toBe('4억 원');
    expect(formatManShort(5500)).toBe('5,500만 원');
    expect(formatManShort(0)).toBe('0원');
  });

  it('음수는 받지 않는다', () => {
    expect(() => formatMan(-1)).toThrow(RangeError);
    expect(() => formatManShort(-100)).toThrow(RangeError);
  });

  it('입력 파싱: 쉼표 제거, 빈 값은 null(0과 구분)', () => {
    expect(parseMoneyInput('1,200')).toBe(1200);
    expect(parseMoneyInput('')).toBeNull();
    expect(parseMoneyInput('0')).toBe(0);
    expect(parseMoneyInput('12,000만 원')).toBe(12000);
    expect(formatInputNumber(12000)).toBe('12,000');
  });
});
