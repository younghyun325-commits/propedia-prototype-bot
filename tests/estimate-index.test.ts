/** P6 B-1 시점 보정 지수 */
import { describe, expect, it } from 'vitest';
import {
  changeOverPeriod,
  computeIndex,
  dongChanges,
  fitTwoWay,
  makeTau,
  smooth,
  type IndexTrade,
} from '../scripts/estimate/index';
import { PARAMS, addMonths, monthRange, quantile, weightedMedian } from '../src/engine/estimate';

const MONTHS = monthRange('2026-01', '2026-06');

/** 셀 3개 × 6개월, 월 1% 상승. 셀마다 수준이 다르고 달마다 nPerMonth건 */
function synthetic(nPerMonth = 12, growth = 0.01): IndexTrade[] {
  const cells = [
    { complex_id: 'a', area: 84.9, level: 2000 },
    { complex_id: 'b', area: 59.9, level: 1500 },
    { complex_id: 'c', area: 114.8, level: 3000 },
  ];
  const out: IndexTrade[] = [];
  MONTHS.forEach((month, t) => {
    for (const c of cells) {
      for (let k = 0; k < nPerMonth / cells.length; k++) {
        out.push({
          complex_id: c.complex_id,
          area_m2: c.area,
          month,
          price_man: c.level * c.area * (1 + growth) ** t,
        });
      }
    }
  });
  return out;
}

describe('지수 모형', () => {
  it('합성 데이터(셀 3개, 6개월, 월 1% 상승)에서 월 효과가 1%±0.1%로 복원된다', () => {
    const idx = computeIndex(synthetic(36))!;
    expect(idx.converged).toBe(true);
    const raw = idx.months.map((m) => m.raw!);
    for (let i = 1; i < raw.length; i++) {
      expect(Math.abs(raw[i]! / raw[i - 1]! - 1.01)).toBeLessThan(0.001);
    }
    expect(idx.base_month).toBe('2026-06');
    expect(idx.months.at(-1)!.raw).toBeCloseTo(100, 6);
  });

  it('셀 안 거래가 1건뿐인 셀은 지수에 쓰지 않는다', () => {
    const t = [
      ...synthetic(36),
      { complex_id: 'z', area_m2: 30, month: '2026-03', price_man: 999999 },
    ];
    const idx = computeIndex(t)!;
    expect(idx.cells_used).toBe(3);
    expect(idx.trades_used).toBe(216);
  });

  it('두 방향 고정효과 반복법: 수렴 기준과 최대 반복 수를 지킨다', () => {
    const obs = synthetic(6).map((x) => ({
      cell: x.complex_id,
      month: x.month,
      y: Math.log(x.price_man / x.area_m2),
    }));
    const r = fitTwoWay(obs, { maxIter: 1 });
    expect(r.iterations).toBe(1);
    expect(PARAMS.INDEX_MAX_ITER).toBeGreaterThan(100);
  });
});

describe('provisional·기준월', () => {
  it(`${PARAMS.PROVISIONAL_MIN_N}건 미만인 달은 provisional이고 기준월은 ${PARAMS.PROVISIONAL_MIN_N}건 이상인 가장 최근 달`, () => {
    const t = synthetic(36);
    // 6월은 9건만 남긴다(셀당 3건)
    const thin = [
      ...t.filter((x) => x.month !== '2026-06'),
      ...t.filter((x) => x.month === '2026-06').filter((_, i) => i % 4 === 0),
    ];
    const idx = computeIndex(thin)!;
    const jun = idx.months.find((m) => m.month === '2026-06')!;
    expect(jun.n).toBeLessThan(PARAMS.PROVISIONAL_MIN_N);
    expect(jun.provisional).toBe(true);
    expect(idx.base_month).toBe('2026-05');
    expect(idx.months.find((m) => m.month === '2026-05')!.raw).toBeCloseTo(100, 6);
    expect(idx.months.find((m) => m.month === '2026-05')!.provisional).toBe(false);
  });
});

describe('이동평균·τ', () => {
  it('3개월 중앙 이동평균, 앞뒤 provisional 달은 창에서 뺀다', () => {
    const s = smooth([
      { month: '1', raw: 90, provisional: false },
      { month: '2', raw: 100, provisional: false },
      { month: '3', raw: 110, provisional: false },
      { month: '4', raw: 200, provisional: true },
    ]);
    expect(s[0]).toBeCloseTo(95); // 끝: 두 달
    expect(s[1]).toBeCloseTo(100);
    expect(s[2]).toBeCloseTo(105); // 4월(provisional)은 빼고 2·3월
    expect(s[3]).toBeCloseTo(155); // provisional 달 자신 + 앞 확정월
  });

  it('τ(t) = smoothed(기준월) ÷ smoothed(t)', () => {
    const tau = makeTau({
      base_month: '2026-03',
      months: [
        { month: '2026-01', raw: 80, smoothed: 80, n: 50, provisional: false },
        { month: '2026-02', raw: 90, smoothed: 90, n: 50, provisional: false },
        { month: '2026-03', raw: 100, smoothed: 100, n: 50, provisional: false },
      ],
    });
    expect(tau('2026-01')).toBeCloseTo(1.25);
    expect(tau('2026-03')).toBe(1);
    expect(tau('2025-12')).toBeNull();
  });

  it('법정동 3년 변동률: 거래가 기준 미만이면 null', () => {
    const t = synthetic(36).map((x) => ({
      ...x,
      bjd_code: x.complex_id === 'a' ? '1168010100' : '1168010300',
    }));
    const r = dongChanges(t, new Map([['1168010100', '역삼동']]), '2026-06', {
      from: '2026-01',
      to: '2026-06',
    });
    // 역삼동 72건 < 150 → null
    expect(r.find((d) => d.bjd_code === '1168010100')!.change_pct).toBeNull();
    const big = synthetic(300).map((x) => ({ ...x, bjd_code: '1168010100' }));
    const r2 = dongChanges(big, new Map(), '2026-06', { from: '2026-01', to: '2026-06' });
    expect(r2[0]!.n).toBeGreaterThanOrEqual(PARAMS.DONG_MIN_N);
    // 1.01^5 − 1 ≈ 5.1%(이동평균 끝값 영향 포함)
    expect(r2[0]!.change_pct!).toBeGreaterThan(4);
    expect(r2[0]!.change_pct!).toBeLessThan(6);
    const idx = computeIndex(big)!;
    expect(changeOverPeriod(idx)).toBeGreaterThan(0.04);
  });
});

describe('통계 도우미', () => {
  it('분위수·가중 중앙값·월 계산', () => {
    expect(quantile([1, 2, 3, 4], 0.25)).toBeCloseTo(1.75);
    expect(quantile([1, 2, 3, 4], 0.5)).toBeCloseTo(2.5);
    expect(
      weightedMedian([
        { value: 1, weight: 1 },
        { value: 9, weight: 5 },
      ]),
    ).toBe(9);
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2025-11', 3)).toBe('2026-02');
  });
});
