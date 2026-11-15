/**
 * P11 C-3 데이터 기준일 표시와 오래됨 경고. 순수 함수(오늘 날짜는 호출하는 쪽이 'YYYY-MM-DD'로 넘긴다).
 *   - 추정 시세: index.json base_month(YYYY-MM) → 그 달 마지막 날
 *   - 금리: rates.json 시계열 마지막 달(YYYY-MM) → 그 달 마지막 날
 *   - 계획·사업 고시: gosi.json generated_at(빌드일, 서울 날짜)
 *   - P13 지도 데이터: data/map/snapshot-summary.json as_of(원본 지도에서 추출한 날) + 원본 커밋 7자리(P15 A-3)
 * 기준일이 오늘보다 60일 넘게 지났으면(61일부터) "데이터 기준일이 오래되었어요".
 */

/** 표시 규칙 상수(규제 값 아님) */
export const STALE_DAYS = 60;
export const STALE_TEXT = '데이터 기준일이 오래되었어요';

const dayNo = (iso: string): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000;
};

/** 'YYYY-MM' → 그 달 마지막 날 'YYYY-MM-DD' */
export function monthEnd(ym: string): string | null {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return `${m[1]}-${m[2]}-${String(last).padStart(2, '0')}`;
}

/** 기준일과 오늘 사이 일수(오늘 − 기준일). 형식이 틀리면 null */
export function daysBetween(baseIso: string, todayIso: string): number | null {
  const a = dayNo(baseIso);
  const b = dayNo(todayIso);
  return a === null || b === null ? null : Math.round(b - a);
}

/** 60일 넘게 지났는지(60일은 오래되지 않음, 61일부터 오래됨) */
export function isStale(baseIso: string | null, todayIso: string): boolean {
  if (!baseIso) return false;
  const d = daysBetween(baseIso, todayIso);
  return d !== null && d > STALE_DAYS;
}

export interface DataDate {
  key: 'estimates' | 'rates' | 'gosi' | 'map';
  label: string;
  /** 표시값(YYYY-MM 또는 YYYY-MM-DD) */
  shown: string;
  /** 비교에 쓰는 날짜 */
  asOf: string;
  stale: boolean;
}

/** ISO 시각 → 서울 날짜 'YYYY-MM-DD' */
export function seoulDate(iso: string): string | null {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return new Date(t + 9 * 3_600_000).toISOString().slice(0, 10);
}

export function dataDates(
  src: {
    estimatesBaseMonth?: string | null;
    ratesLastMonth?: string | null;
    gosiGeneratedAt?: string | null;
    mapSnapshot?: { asOf: string; commitShort: string } | null;
  },
  todayIso: string,
): DataDate[] {
  const out: DataDate[] = [];
  const push = (key: DataDate['key'], label: string, shown: string, asOf: string | null) => {
    if (asOf) out.push({ key, label, shown, asOf, stale: isStale(asOf, todayIso) });
  };
  if (src.estimatesBaseMonth)
    push('estimates', '추정 시세', src.estimatesBaseMonth, monthEnd(src.estimatesBaseMonth));
  if (src.ratesLastMonth) push('rates', '금리', src.ratesLastMonth, monthEnd(src.ratesLastMonth));
  if (src.gosiGeneratedAt) {
    const d = seoulDate(src.gosiGeneratedAt);
    if (d) push('gosi', '계획·사업 고시', d, d);
  }
  const m = src.mapSnapshot;
  const md = m && /^(\d{4})-(\d{2})-(\d{2})$/.exec(m.asOf);
  if (m && md) push('map', '지도 데이터', `${Number(md[2])}월 ${Number(md[3])}일(원본 커밋 ${m.commitShort})`, m.asOf);
  return out;
}
