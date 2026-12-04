/**
 * DS5-2 B·C·D 순수 규칙 — 전세가율(중앙값·2건 미만 숨김·해석 문장 없음), 평수(㎡→평 반올림·고른 평수·빈 칸), 살 수 있나(3가지 + 가격 없음, 대출 셈 없음).
 */
import { describe, expect, it } from 'vitest';
import { MORE_COPY, areaLines, pyeongOf, rentView } from '../../src/app/v2/list/detailMore';
import { AFFORD_COPY, affordOf, affordText } from '../../src/app/v2/list/affordView';
import type { FlowPoint } from '../../src/app/v2/list/priceFlow';
import type { IntakeFields } from '../../src/domain/intakeStored';

const fact = (id: string, value: unknown) => ({ id, value, unit: '', source: 's', as_of: '2026-11', status: value === null ? 'unknown' : 'ok' });
const facts = (...xs: ReturnType<typeof fact>[]) => ({ facts: xs }) as never;
const pt = (d: string, p: number, direct = false): FlowPoint => ({ band: '30', d, p, m2: 84, floor: 3, direct });

describe('전세·월세(D475·D476)', () => {
  const sales = [pt('2026-10-01', 200000), pt('2026-08-01', 180000), pt('2026-06-01', 220000)];
  it('전세가율 = 전세 중앙값 ÷ 최근 1년 매매 중앙값(직거래 뺌)', () => {
    const v = rentView(facts(fact('rent.30.jeonse_median', 116000), fact('rent.30.jeonse_n', 4)), '30', [...sales, pt('2026-09-01', 50000, true)], '2026-11');
    expect(v?.ratio).toBe(58);
    expect(MORE_COPY.ratio(58)).toBe('매매가의 약 58%가 전세예요');
  });
  it('전세나 매매가 2건 미만이면 전세가율 없음', () => {
    expect(rentView(facts(fact('rent.30.jeonse_median', 116000), fact('rent.30.jeonse_n', 1)), '30', sales, '2026-11')?.ratio).toBeNull();
    expect(rentView(facts(fact('rent.30.jeonse_median', 116000), fact('rent.30.jeonse_n', 5)), '30', sales.slice(0, 1), '2026-11')?.ratio).toBeNull();
  });
  it('월세 최근 한 건 · 자료가 없으면 null', () => {
    const v = rentView(facts(fact('rent.30.jeonse_median', null), fact('rent.30.recent', { contract_date: '2026-09-03', deposit_man: 10000, monthly_man: 250, floor: 3, area_m2: 84.1 })), '30', [], '2026-11');
    expect(MORE_COPY.wolseValue(v!.wolse!.dep, v!.wolse!.mon, v!.wolse!.d)).toBe('보증금 1억 · 월 250만 원 · 2026년 9월');
    expect(rentView(facts(fact('trade.30.count_12m', 3)), '30', [], '2026-11')).toBeNull();
  });
  it('해석 문장 없음', () => {
    const all = [...Object.values(MORE_COPY).filter((x): x is string => typeof x === 'string'), MORE_COPY.ratio(80), ...MORE_COPY.ratioBullets].join(' ');
    for (const w of ['높', '낮', '위험', '안전', '좋', '나쁘', '깡통', '추천']) expect(all.includes(w), w).toBe(false);
  });
});

describe('평수(D477)', () => {
  it('㎡ → 평 반올림 정수', () => {
    // DS12-B(D590) 1평 = 3.3058㎡, 버림
    expect(pyeongOf(84.97)).toBe(25);
    expect(pyeongOf(59.96)).toBe(18);
    expect(pyeongOf(114.8)).toBe(34);
    expect(MORE_COPY.areaLine(84.97)).toBe('전용 84.97㎡ (약 25평)');
  });
  it('고른 평수 표시 · 넓이 순 · 빈 칸', () => {
    const l = areaLines(facts(fact('complex.area_types_m2', [120.1, 59.96, 84.97])), 'apt', ['30']);
    expect(l.map((x) => [x.m2, x.band, x.mine])).toEqual([
      [59.96, '20', false],
      [84.97, '30', true],
      [120.1, '40p', false],
    ]);
    expect(areaLines(facts(fact('complex.area_types_m2', null)), 'apt', [])).toEqual([]);
    expect(areaLines(null, 'apt', [])).toEqual([]);
  });
});

describe('살 수 있나(D478)', () => {
  const cash = (id: string, confirmed = true): IntakeFields => ({ cash_band: { value: id, source: 'user', confirmed, at: '2026-12-01' } }) as IntakeFields;
  it('현금만으로 됨 · 부족 · 입력 안 함 · 가격 없음', () => {
    expect(affordText(affordOf(cash('c9'), 90000))).toBe(AFFORD_COPY.ok);
    // DS10 S11(D540) 결과만 짧게
    expect(affordText(affordOf(cash('c9'), 122000))).toBe('약 3억 2천 모자라요');
    expect(affordText(affordOf({}, 122000))).toBe('가진 돈을 입력하면 비교해 드려요');
    expect(affordText(affordOf(cash('c9', false), 122000))).toBe('가진 돈을 입력하면 비교해 드려요');
    expect(affordOf(cash('c9'), null)).toEqual({ kind: 'noPrice', lowEok: 9 });
  });
  it('가진 돈은 구간 아래쪽 끝(보수적) · 상한 없는 구간', () => {
    // c7 = 7~8억 → 아래쪽 7억으로 셈(8억짜리는 "더 필요해요")
    expect(affordOf(cash('c7'), 70000)).toEqual({ kind: 'ok', lowEok: 7 });
    expect(affordOf(cash('c7'), 80000)).toEqual({ kind: 'short', lowEok: 7, shortMan: 10000 });
    expect(affordOf(cash('c10'), 150000)).toEqual({ kind: 'short', lowEok: 10, shortMan: 50000 });
  });
  it('대출을 셈하는 문장·매수 권유 문장 없음', () => {
    const all = Object.values(AFFORD_COPY)
      .map((x) => (typeof x === 'function' ? (x as (n: number) => string)(30000) : x))
      .join(' ');
    for (const w of ['사세요', '좋은 기회', '추천', '대출하면', '빌리면 살']) expect(all.includes(w), w).toBe(false);
  });
});
