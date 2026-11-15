/**
 * P16 비교 기준(예금·주가지수) 이름과 고지 문구 한 곳. S09 도우미·S10·S11·S12가 같이 쓴다.
 * 과거 연평균은 앞으로의 수익이 아니다. 판단 문구를 쓰지 않는다(숫자와 사실만).
 */
import type { IndexSeriesKey, IndexSeriesOk, IndexYears, IndicesFile } from '../data/indices';
import type { Benchmark, IndexSensitivityRow } from '../engine/opportunity';
import type { BenchmarkChoice } from '../store/analysis';

export const DEFAULT_BENCHMARK: BenchmarkChoice = { kind: 'deposit', source: 'ecos' };
export const DEFAULT_INDEX_YEARS: IndexYears = 5;

export const INDEX_LABEL: Record<IndexSeriesKey, string> = {
  kospi: 'KOSPI',
  sp500_krw: 'S&P500(원화 환산)',
  sp500_usd: 'S&P500(달러 기준)',
};
/** S10 지수 선택지 순서(달러 기준은 참고값) */
export const INDEX_CHOICES: readonly IndexSeriesKey[] = ['kospi', 'sp500_krw', 'sp500_usd'];

export const INDEX_NOTES = {
  past: '과거 기록이며 앞으로의 수익을 뜻하지 않아요.',
  priceIndex: '배당을 뺀 가격 지수 기준이에요. 주식 세금·수수료는 반영하지 않았어요.',
  usd: 'S&P500(달러 기준)은 환율 변동을 뺀 참고값이에요. 원화 자산과 나란히 볼 때는 원화 환산 값을 써요.',
  unavailable: '자료 출처 확인 중',
  name: '주가지수(KOSPI·S&P500)',
} as const;

const sign = (r: number) => (r > 0 ? '+' : r < 0 ? '−' : '');
/** 0.1738 → "+17.38%", −0.0298 → "−2.98%" */
export const signedPct = (r: number) => `${sign(r)}${Math.abs(r * 100).toFixed(2)}%`;
/** 최대 하락 0.2976 → "−30%"(정수) */
export const mddPct = (r: number) => `−${Math.round(r * 100)}%`;
/** "2015-03" → "2015.03" */
export const dotMonth = (m: string) => m.replace('-', '.');

export function indexSeries(
  indices: IndicesFile | null | undefined,
  key: IndexSeriesKey,
): IndexSeriesOk | null {
  const s = indices?.series[key];
  return s && s.status === 'ok' ? s : null;
}

/** 지수 × 기간 → 엔진 Benchmark. 자료가 없거나 그 기간 값이 없으면 null */
export function indexBenchmarkOf(
  indices: IndicesFile | null | undefined,
  key: IndexSeriesKey,
  years: IndexYears,
): Extract<Benchmark, { kind: 'index' }> | null {
  const s = indexSeries(indices, key);
  const rate = s?.cagr[String(years) as '3' | '5' | '10'] ?? null;
  if (!s || rate === null) return null;
  return { kind: 'index', series: key, years, rate, mdd: s.mdd[String(years) as '3'] ?? null };
}

/** 지수 기준 민감도 행(3·5·10년 연평균) */
export function indexSensitivityRows(
  indices: IndicesFile | null | undefined,
  key: IndexSeriesKey,
): IndexSensitivityRow[] {
  return ([3, 5, 10] as const).flatMap((y) => {
    const b = indexBenchmarkOf(indices, key, y);
    return b ? [{ years: y, rate: b.rate }] : [];
  });
}

/** "KOSPI 5년 기준" / "예금 기준" — g 옆에 작게 붙이는 이름 */
export function benchmarkShortName(c: BenchmarkChoice): string {
  return c.kind === 'index' ? `${INDEX_LABEL[c.series]} ${c.years}년 기준` : '예금 기준';
}

/** 핵심 카드 문장 뒷부분: "…와 같아져요" 앞 */
export function benchmarkSentence(b: Benchmark): string {
  if (b.kind === 'deposit') return '예금에 넣은 경우';
  return `${INDEX_LABEL[b.series]} ${b.years}년 연평균(${signedPct(b.rate)})으로 계속 오른 경우`;
}

/** "지난 26년 동안 5년 연평균은 최저 −2.98%(2015.03~2020.03)에서 최고 +26.04%(2003.03~2008.03)까지 달랐어요." */
export function rollingRangeLine(s: IndexSeriesOk): string | null {
  const r = s.rolling5;
  if (!r) return null;
  const span = Math.floor(s.months_count / 12);
  return `지난 ${span}년 동안 5년 연평균은 최저 ${signedPct(r.min.value)}(${dotMonth(r.min.start)}~${dotMonth(r.min.end)})에서 최고 ${signedPct(r.max.value)}(${dotMonth(r.max.start)}~${dotMonth(r.max.end)})까지 달랐어요.`;
}

/** 출처와 기준월 한 줄 */
export function indexSourceLine(s: IndexSeriesOk): string {
  return `출처: ${s.source.title} · 기준월 ${dotMonth(s.base_month)}(월말 종가)`;
}

/** 선택지 설명: "연평균 +17.38% · 최대 하락 −30%" */
export function indexOptionLine(b: Extract<Benchmark, { kind: 'index' }>): string {
  return `연평균 ${signedPct(b.rate)}${b.mdd !== null ? ` · 최대 하락 ${mddPct(b.mdd)}` : ''}`;
}
