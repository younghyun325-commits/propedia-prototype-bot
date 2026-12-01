/** A06-1 B 한국어 금액·수치 읽기(krw.ts): 지시 B-2 표 그대로, 범위, 단위별 수치, 표시 함수 재사용, 왕복(무작위 1만 개, 시드 고정) */
import { describe, expect, it } from 'vitest';
import { formatEokApprox as fmtFromMoney } from '../../../src/lib/money';
import { formatEokApprox, formatKrw, parseKrw, parseKrwRange, parseQuantity } from '../../../src/engine/shared/krw';

const B2: [string, number | null, boolean?][] = [
  ['15억 5천', 1_550_000_000, false],
  ['15억5천만', 1_550_000_000, false],
  ['15억 5천만 원', 1_550_000_000, false],
  ['15.5억', 1_550_000_000, false],
  ['약 16억', 1_600_000_000, true],
  ['16억 정도', 1_600_000_000, true],
  ['16억쯤', 1_600_000_000, true],
  ['16억 안팎', 1_600_000_000, true],
  ['1,550,000,000원', 1_550_000_000, false],
  ['155000만원', 1_550_000_000, false],
  ['3억5000', 350_000_000, false],
  ['15억 5', 1_550_000_000, false],
  ['일억 오천오백', 155_000_000, false],
  ['십오억 오천', 1_550_000_000, false],
  ['23만 4천 원', 234_000, false],
  ['월 23.4만원', 234_000, false],
  ['0원', 0, false],
  ['15억~16억', null],
  ['억', null],
  ['', null],
  ['abc', null],
  ['-3억', null],
  ['1조', null],
  ['10000억', null],
  ['1550', null],
];

describe('A06-1 B-2 parseKrw 표', () => {
  for (const [input, won, approx] of B2)
    it(`"${input}" → ${won}`, () => {
      const r = parseKrw(input);
      if (won === null) expect(r).toBeNull();
      else expect(r).toEqual({ won, approx: approx ?? false, raw: input });
    });
});

describe('A06-1 B-2 parseKrwRange', () => {
  it.each([
    ['15억~16억', 1_500_000_000, 1_600_000_000],
    ['15~16억', 1_500_000_000, 1_600_000_000],
    ['15억에서 16억', 1_500_000_000, 1_600_000_000],
    ['15억 5천에서 16억 사이', 1_550_000_000, 1_600_000_000],
    ['3억5000~4억', 350_000_000, 400_000_000],
  ])('%s', (t, low, high) => expect(parseKrwRange(t)).toMatchObject({ low, high }));
  it('뒤집힌 범위·하나뿐이면 null', () => {
    expect(parseKrwRange('16억~15억')).toBeNull();
    expect(parseKrwRange('16억')).toBeNull();
  });
});

const q = (t: string) => parseQuantity(t).map((x) => ({ v: x.value, u: x.unit, a: x.approx }));
describe('A06-1 B-3 parseQuantity 단위별', () => {
  it('원 계열', () => {
    expect(q('시세 추정 약 15.8억이에요.')).toEqual([{ v: 1_580_000_000, u: 'won', a: true }]);
    expect(q('15억 8천만 원 수준이에요.')).toEqual([{ v: 1_580_000_000, u: 'won', a: false }]);
    expect(q('십오억 오천만 원이에요.')).toEqual([{ v: 1_550_000_000, u: 'won', a: false }]);
  });
  it('%·㎡·평', () => {
    expect(q('3.5% 올랐고 3.5 퍼센트예요')).toEqual([
      { v: 3.5, u: 'percent', a: false },
      { v: 3.5, u: 'percent', a: false },
    ]);
    expect(q('84㎡대와 59m²')).toEqual([
      { v: 84, u: 'm2', a: false },
      { v: 59, u: 'm2', a: false },
    ]);
    expect(q('34평, 25평')).toEqual([
      { v: 34, u: 'pyeong', a: false },
      { v: 25, u: 'pyeong', a: false },
    ]);
  });
  it('m·km·분·세대', () => {
    expect(q('역까지 320m, 반경 1.2km')).toEqual([
      { v: 320, u: 'm', a: false },
      { v: 1200, u: 'm', a: false },
    ]);
    expect(q('약 34분, 24분')).toEqual([
      { v: 34, u: 'min', a: true },
      { v: 24, u: 'min', a: false },
    ]);
    expect(q('2,123세대 대단지, 약 2천 세대')).toEqual([
      { v: 2123, u: 'households', a: false },
      { v: 2000, u: 'households', a: true },
    ]);
  });
  it('연도·년 차·개수·층', () => {
    expect(q('2015년 준공, 11년 차예요.')).toEqual([
      { v: 2015, u: 'year', a: false },
      { v: 11, u: 'years', a: false },
    ]);
    expect(q('학원 120곳, 최근 3건, 2개, 3동')).toEqual([
      { v: 120, u: 'count', a: false },
      { v: 3, u: 'count', a: false },
      { v: 2, u: 'count', a: false },
      { v: 3, u: 'count', a: false },
    ]);
    expect(q('12층, 3층')).toEqual([
      { v: 12, u: 'floor', a: false },
      { v: 3, u: 'floor', a: false },
    ]);
  });
  it('날짜·맨 숫자', () => {
    expect(q('2026년 1월, 2026-01, 1월 14일')).toEqual([
      { v: 20260100, u: 'date', a: false },
      { v: 20260100, u: 'date', a: false },
      { v: 114, u: 'date', a: false },
    ]);
    expect(q('숫자 42와 7')).toEqual([
      { v: 42, u: 'bare', a: false },
      { v: 7, u: 'bare', a: false },
    ]);
  });
  it('낱말 속 수사·조사는 숫자로 읽지 않는다', () => {
    expect(q('이 단지를 추천해요. 만족해요.')).toEqual([]);
    expect(q('15억이에요. 1억 이상이에요.')).toEqual([
      { v: 1_500_000_000, u: 'won', a: false },
      { v: 100_000_000, u: 'won', a: false },
    ]);
    expect(q('15~16억 사이')).toEqual([
      { v: 1_500_000_000, u: 'won', a: false },
      { v: 1_600_000_000, u: 'won', a: false },
    ]);
  });
});

describe('A06-1 B-1·B-4 표시(기존 함수 재사용)와 왕복', () => {
  it('formatEokApprox는 lib/money 함수 그대로, formatKrw는 원 입력 얇은 층', () => {
    expect(formatEokApprox).toBe(fmtFromMoney);
    expect(formatKrw(1_550_000_000)).toBe('약 15.5억');
    expect(formatKrw(90_000_000)).toBe('약 9천만 원');
  });
  // 지시 B-4는 "±5천만 원"이라 적었지만 억 소수 1자리(0.1억 = 1천만 원) 반올림의 실제 범위는 ±500만 원 — 더 좁은 쪽으로 고정(D307)
  it('무작위 1만 개(시드 고정) parseKrw(formatKrw(x)) — 억 소수 1자리 표시 반올림 범위(±500만 원) 안', () => {
    let seed = 20261201;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed / 2 ** 31;
    };
    for (let i = 0; i < 10_000; i += 1) {
      const x = Math.round(rnd() * 999_999) * 1_000_000 + 10_000; // 1만 원 ~ 약 1조 미만, 만 원 단위
      const p = parseKrw(formatKrw(x));
      expect(p, String(x)).not.toBeNull();
      expect(Math.abs(p!.won - x), String(x)).toBeLessThanOrEqual(x >= 100_000_000 ? 5_000_000 : 5_000);
      expect(p!.approx).toBe(true);
    }
  });
});
