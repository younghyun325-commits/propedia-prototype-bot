/**
 * 분위수·가중 분위수. 순수 함수(빌드 스크립트와 화면이 같이 쓴다).
 *
 * quantile: 선형 보간 분위수(R type 7).
 * weightedQuantile: type 7을 가중치로 넓힌 것. 값을 정렬하고 k번째 점의 위치를
 *   h_k = (C_k − w_k/2 − w_1/2) ÷ (W − w_1/2 − w_n/2)
 *   (C_k = k번째까지 가중치 합, W = 전체 합, w_1·w_n = 양 끝 점 가중치)로 두고 q를 이 위치 사이에서 선형 보간한다.
 *   h_1 = 0, h_n = 1이고, 가중치가 모두 같으면 h_k = (k−1)/(n−1)이라 type 7과 같다.
 * 최근 거래 가중치는 halfLifeWeight(경과 개월, 반감기) = 0.5^(경과 ÷ 반감기). 반감기가 null이면 1.
 */

/** 선형 보간 분위수(R type 7). 빈 배열이면 NaN */
export function quantile(xs: readonly number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  if (!n) return NaN;
  const h = (n - 1) * q;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return s[lo]! + (h - lo) * (s[hi]! - s[lo]!);
}

export function median(xs: readonly number[]): number {
  return quantile(xs, 0.5);
}

export interface Weighted {
  value: number;
  weight: number;
}

/** 가중 분위수(type 7 일반화). 가중치 0 이하는 뺀다. 빈 배열이면 NaN */
export function weightedQuantile(items: readonly Weighted[], q: number): number {
  const s = items.filter((i) => i.weight > 0).sort((a, b) => a.value - b.value);
  const n = s.length;
  if (!n) return NaN;
  if (n === 1) return s[0]!.value;
  const total = s.reduce((a, b) => a + b.weight, 0);
  const w1 = s[0]!.weight / 2;
  const denom = total - w1 - s[n - 1]!.weight / 2;
  if (!(denom > 0)) return s[n - 1]!.value;
  let acc = 0;
  const h = s.map((x) => {
    acc += x.weight;
    return (acc - x.weight / 2 - w1) / denom;
  });
  if (q <= 0) return s[0]!.value;
  if (q >= 1) return s[n - 1]!.value;
  for (let k = 1; k < n; k++) {
    if (q <= h[k]!) {
      const span = h[k]! - h[k - 1]!;
      const t = span > 0 ? (q - h[k - 1]!) / span : 1;
      return s[k - 1]!.value + t * (s[k]!.value - s[k - 1]!.value);
    }
  }
  return s[n - 1]!.value;
}

/** 가중 중앙값(가중치 합의 절반을 처음 넘는 값). 공시가격 ±2층 묶음에 쓴다. 빈 배열이면 NaN */
export function weightedMedian(items: readonly Weighted[]): number {
  const s = [...items].filter((i) => i.weight > 0).sort((a, b) => a.value - b.value);
  const total = s.reduce((a, b) => a + b.weight, 0);
  if (!total) return NaN;
  let acc = 0;
  for (let i = 0; i < s.length; i++) {
    acc += s[i]!.weight;
    if (acc * 2 > total) return s[i]!.value;
    if (acc * 2 === total) return (s[i]!.value + s[i + 1]!.value) / 2;
  }
  return s[s.length - 1]!.value;
}

/** 최근 거래 가중치 0.5^(경과 개월 ÷ 반감기). 반감기 null이면 1, 경과가 음수면 0으로 본다 */
export function halfLifeWeight(ageMonths: number, halfLife: number | null): number {
  if (halfLife === null) return 1;
  return Math.pow(0.5, Math.max(0, ageMonths) / halfLife);
}

/** 'YYYY-MM' 두 달 사이 개월 수(to − from) */
export function monthsBetween(from: string, to: string): number {
  return (
    (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 +
    (Number(to.slice(5, 7)) - Number(from.slice(5, 7)))
  );
}
