/**
 * DS5-2 B·C·D 상세 가격 구역 아래 묶음 — 순수 규칙(사실 파일·마스터 값을 읽기만).
 *  B 전세·월세(D475·D476): 전세 = 사실 rent.{band}.jeonse_median + jeonse_n(최근 12개월 신규 전세 중앙값), 월세 = rent.{band}.recent(최근 한 건).
 *    전세가율 = 같은 평수 전세 중앙값 ÷ 최근 12개월 매매 중앙값(직거래 뺌) — 두 쪽 모두 2건 이상일 때만, 해석 문장 없음.
 *  C 평수(D477): 사실 complex.area_types_m2(최근 3년 거래된 전용면적)마다 "전용 84.97㎡ (약 26평)", 평은 pyeongOf 한 곳(반올림 정수). 방·욕실·평수별 세대수 자료는 없어 칸을 만들지 않는다.
 *  살 수 있나(D)는 상세 첫 그림에 바로 보이므로 따로 작은 파일 affordView.ts.
 * 이 파일은 펼칠 때 받는 지연 묶음(DetailMoreBody)만 가져온다.
 */
import type { ComplexFactsFile } from '../../../engine/facts/types';
import { areaBand, officetelBand } from '../../../engine/areaBand';
import { monthsBefore, type FlowPoint } from './priceFlow';
import { wonFull, wonShort } from './priceView';

type Facts = Pick<ComplexFactsFile, 'facts'>;
const get = (f: Facts | null, id: string) => f?.facts.find((x) => x.id === id)?.value;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export const MORE_COPY = {
  rentTitle: '전세·월세',
  jeonse: '전세',
  wolse: '월세',
  jeonseValue: (man: number, n: number | null) => `${wonShort(man) || wonFull(man)}${n !== null ? ` (최근 1년 ${n}건 가운데 값)` : ''}`,
  // 펼친 더보기 줄 25자 한도 — 넓이는 빼고 계약 달만(평수는 같은 평수 기준)
  wolseValue: (dep: number, mon: number, d: string) => `보증금 ${wonShort(dep) || wonFull(dep)} · 월 ${mon.toLocaleString('ko-KR')}만 원 · ${Number(d.slice(0, 4))}년 ${Number(d.slice(5, 7))}월`,
  ratio: (pct: number) => `매매가의 약 ${pct}%가 전세예요`,
  ratioWhat: '이 비율은 무엇인가요?',
  ratioBullets: ['전세 가격을 매매 가격으로 나눈 값이에요', '같은 평수 최근 1년 가운데 값으로 셌어요'],
  areaTitle: '평수별 정보',
  areaLine: (m2: number) => `전용 ${fmtM2(m2)}㎡ (약 ${pyeongOf(m2) ?? '?'}평)`,
  areaMine: '내가 고른 평수',
  areaNote: '최근 3년 거래된 넓이예요',
  areaNone: '확인 불가 ?',
};

/** ㎡ → 평 — DS12-B(D590)부터 engine/shared/pyeong 한 곳(1평 = 3.3058㎡, 버림). 옛 이름 그대로 다시 내보냄 */
export { PYEONG_M2, pyeongOf } from '../../../engine/shared/pyeong';
import { pyeongOf } from '../../../engine/shared/pyeong';
const fmtM2 = (m2: number) => String(Math.round(m2 * 100) / 100);

// ── B 전세·월세 ──
export interface RentView {
  band: string;
  jeonse: { man: number; n: number | null } | null;
  wolse: { dep: number; mon: number; m2: number | null; d: string } | null;
  /** 전세가율(%) — 두 쪽 모두 2건 이상일 때만 */
  ratio: number | null;
}

export const RATIO_MIN_TRADES = 2;

const median = (xs: readonly number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const h = s.length >> 1;
  return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2;
};

/** 최근 12개월 매매 가격(직거래 뺌) */
export function sales12m(points: readonly FlowPoint[], asOf: string | null): number[] {
  if (!asOf) return [];
  const from = monthsBefore(asOf, 11);
  return points.filter((x) => !x.direct && x.d.slice(0, 7) >= from && x.d.slice(0, 7) <= asOf).map((x) => x.p);
}

export function rentView(facts: Facts | null, band: string | null, points: readonly FlowPoint[], asOf: string | null): RentView | null {
  if (!facts) return null;
  const bands = band ? [band] : [];
  for (const f of facts.facts) {
    const m = /^rent\.([^.]+)\.(jeonse_median|recent)$/.exec(f.id);
    if (m && f.value !== null && !bands.includes(m[1]!)) bands.push(m[1]!);
  }
  for (const b of bands) {
    const jm = num(get(facts, `rent.${b}.jeonse_median`));
    const jn = num(get(facts, `rent.${b}.jeonse_n`));
    const w = get(facts, `rent.${b}.recent`) as { contract_date?: unknown; deposit_man?: unknown; monthly_man?: unknown; area_m2?: unknown } | null | undefined;
    const wolse =
      w && typeof w.contract_date === 'string' && num(w.deposit_man) !== null && num(w.monthly_man) !== null
        ? { dep: w.deposit_man as number, mon: w.monthly_man as number, m2: num(w.area_m2), d: w.contract_date }
        : null;
    if (jm === null && !wolse) continue;
    const sales = sales12m(points.filter((x) => x.band === b), asOf);
    const ratio = jm !== null && jn !== null && jn >= RATIO_MIN_TRADES && sales.length >= RATIO_MIN_TRADES ? Math.round((jm / median(sales)) * 100) : null;
    return { band: b, jeonse: jm !== null ? { man: jm, n: jn } : null, wolse, ratio };
  }
  return null;
}

// ── C 평수 ──
export interface AreaLine {
  m2: number;
  band: string;
  text: string;
  mine: boolean;
}

export function areaLines(facts: Facts | null, type: 'apt' | 'officetel', prefer: readonly string[]): AreaLine[] {
  const v = get(facts, 'complex.area_types_m2');
  if (!Array.isArray(v)) return [];
  return (v as unknown[])
    .filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0)
    .sort((a, b) => a - b)
    .map((m2) => {
      const band = (type === 'apt' ? areaBand(m2) : officetelBand(m2)).replace('+', 'p');
      return { m2, band, text: MORE_COPY.areaLine(m2), mine: prefer.includes(band) };
    });
}
