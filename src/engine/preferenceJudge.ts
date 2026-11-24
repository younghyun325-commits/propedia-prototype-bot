/**
 * P47 A-3 선호 조건 판정(순수 함수): 역 가까움(D119) · 신축·준신축(D122) · 대단지(D123).
 * 판정 결과는 교육 판정과 같은 세 값 pass · fail · unknown이고, 신호등 반영(D124)은 fit.ts가 교육과 같은 자리에서 한다.
 * - 역 가까움: complex-station.json의 직선거리 m(교육 거리와 같은 함수·반올림) ≤ 고른 기준 m → pass. 같으면 기준 안.
 * - 신축·준신축: complex-buildings.json 대표 사용승인일과 그 파일 as_of로 날짜 단위 경과 기간. 사용승인일 + n년 ≥ as_of → pass.
 *   날짜 없이 연도만 있으면 연도 차 ≤ n(year_only). 날짜·연도 모두 없으면 unknown.
 * - 대단지: complexes.json households ≥ 1,000 → pass. 세대수 없으면 unknown.
 * 기간(5·10년)과 세대수(1,000)는 항목 이름에 있는 기준이라 규칙 숫자가 아니다(rules.yaml에 넣지 않음, 이 파일 한 곳).
 */
import type { ComplexStationFile } from '../data/station';
import { STATION_NOT_WALK, stationDistanceText } from '../config/station';

export const PREF_JUDGE_PARAMS = {
  new_5y: 5,
  semi_new_10y: 10,
  large_complex: 1000,
} as const;

/** 판정 함수가 있는 선호 조건 id(교육 항목 밖). preferences.ts judgeable과 테스트로 맞춘다 */
export const PREF_JUDGE_IDS = ['station_near', 'new_5y', 'semi_new_10y', 'large_complex'] as const;
export type PrefJudgeId = (typeof PREF_JUDGE_IDS)[number];
export const isPrefJudgeId = (id: string): id is PrefJudgeId => (PREF_JUDGE_IDS as readonly string[]).includes(id);

export type PrefJudgeResult = 'pass' | 'fail' | 'unknown';
export interface PrefJudgeFact {
  value: number | string | null;
  unit: 'm' | 'date' | 'year' | 'households' | null;
  source: string;
  asOf: string | null;
  /** 역 이름(역 가까움) */
  station?: string;
  /** 연도만으로 셈(신축·준신축) */
  yearOnly?: boolean;
}
export interface PrefJudge {
  result: PrefJudgeResult;
  fact: PrefJudgeFact;
}

export interface PrefJudgeData {
  station: { file: ComplexStationFile; thresholdM: number } | null;
  buildings: { asOf: string; title: string; byId: ReadonlyMap<string, { approvedDate: string | null; approvedYear: number | null }> } | null;
  households: { title: string; asOf: string | null; byId: ReadonlyMap<string, number | null> } | null;
}

export function judgeStation(complexId: string, thresholdM: number, file: ComplexStationFile | null): PrefJudge {
  const src = file?.source.title ?? '지하철역 자료';
  const asOf = file?.source.as_of ?? null;
  const row = file?.complexes[complexId];
  if (!row) return { result: 'unknown', fact: { value: null, unit: 'm', source: src, asOf } };
  return {
    result: row.m <= thresholdM ? 'pass' : 'fail',
    fact: { value: row.m, unit: 'm', source: src, asOf, station: row.name },
  };
}

/** 'YYYY-MM-DD'에 n년 더한 날(2월 29일 + n년이 평년이면 2월 28일) */
export function addYearsIso(iso: string, n: number): string {
  const y = Number(iso.slice(0, 4)) + n;
  const md = iso.slice(5);
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return `${y}-${md === '02-29' && !leap ? '02-28' : md}`;
}

export function judgeNewBuild(
  complexId: string,
  years: number,
  data: PrefJudgeData['buildings'],
): PrefJudge {
  const src = data?.title ?? '건물 사용승인일 자료';
  const asOf = data?.asOf ?? null;
  const b = data?.byId.get(complexId);
  if (!data || !b) return { result: 'unknown', fact: { value: null, unit: 'date', source: src, asOf } };
  if (b.approvedDate && /^\d{4}-\d{2}-\d{2}$/.test(b.approvedDate))
    return {
      result: addYearsIso(b.approvedDate, years) >= data.asOf ? 'pass' : 'fail',
      fact: { value: b.approvedDate, unit: 'date', source: src, asOf },
    };
  if (b.approvedYear !== null && Number.isFinite(b.approvedYear))
    return {
      result: Number(data.asOf.slice(0, 4)) - b.approvedYear <= years ? 'pass' : 'fail',
      fact: { value: b.approvedYear, unit: 'year', source: src, asOf, yearOnly: true },
    };
  return { result: 'unknown', fact: { value: null, unit: 'date', source: src, asOf } };
}

export function judgeLargeComplex(complexId: string, data: PrefJudgeData['households']): PrefJudge {
  const src = data?.title ?? '단지 정보';
  const asOf = data?.asOf ?? null;
  const h = data?.byId.get(complexId) ?? null;
  if (h === null || !Number.isFinite(h)) return { result: 'unknown', fact: { value: null, unit: 'households', source: src, asOf } };
  return {
    result: h >= PREF_JUDGE_PARAMS.large_complex ? 'pass' : 'fail',
    fact: { value: h, unit: 'households', source: src, asOf },
  };
}

/** 판정 못함 문장(D124) */
export const PREF_UNKNOWN_TEXT = '자료가 없어 판정 못했어요';

const dot = (iso: string) => `${iso.slice(0, 4)}.${iso.slice(5, 7)}`;

/** "왜 이 색이에요?" 조건 줄 사실 문장(판단 문구 없음) */
export function prefJudgeText(id: PrefJudgeId, j: PrefJudge, thresholdM?: number): string {
  if (j.result === 'unknown') return PREF_UNKNOWN_TEXT;
  const f = j.fact;
  switch (id) {
    case 'station_near': {
      const t = (thresholdM ?? 0).toLocaleString('ko-KR');
      return `${stationDistanceText(Number(f.value), f.station ?? '')} — 기준 ${t}m ${j.result === 'pass' ? '안' : '밖'}(${STATION_NOT_WALK})`;
    }
    case 'new_5y':
    case 'semi_new_10y': {
      const n = PREF_JUDGE_PARAMS[id];
      const when = f.unit === 'year' ? `${f.value}년(연도만 있어요)` : dot(String(f.value));
      return `사용승인 ${when} — ${n}년 ${j.result === 'pass' ? '이내' : '넘게 지났어요'}`;
    }
    case 'large_complex': {
      const n = PREF_JUDGE_PARAMS.large_complex.toLocaleString('ko-KR');
      return `${Number(f.value).toLocaleString('ko-KR')}세대 — ${n}세대 ${j.result === 'pass' ? '이상' : '미만'}`;
    }
  }
}

/** 출처 줄(자료 이름·기준일, 역은 대표점·강남구 밖 역 포함 여부) */
export function prefJudgeSource(id: PrefJudgeId, j: PrefJudge, file?: ComplexStationFile | null): string {
  const asOf = j.fact.asOf ? ` · 기준일 ${j.fact.asOf}` : '';
  if (id !== 'station_near') return `출처: ${j.fact.source}${asOf}`;
  const point = file?.point === 'entrance' ? '역 출입구 기준' : '역 대표점 기준(출입구 아님)';
  const outside = file ? (file.outside_gu_stations ? '강남구 밖 가까운 역 포함' : '강남구 밖 역은 자료에 없어요') : null;
  return `출처: ${j.fact.source}${asOf} · ${point}${outside ? ` · ${outside}` : ''}`;
}

/** 선호 조건 id 하나 판정(fit.ts가 부른다) */
export function judgePref(id: PrefJudgeId, complexId: string, data: PrefJudgeData): PrefJudge {
  switch (id) {
    case 'station_near':
      return judgeStation(complexId, data.station?.thresholdM ?? 0, data.station?.file ?? null);
    case 'new_5y':
      return judgeNewBuild(complexId, PREF_JUDGE_PARAMS.new_5y, data.buildings);
    case 'semi_new_10y':
      return judgeNewBuild(complexId, PREF_JUDGE_PARAMS.semi_new_10y, data.buildings);
    case 'large_complex':
      return judgeLargeComplex(complexId, data.households);
  }
}
