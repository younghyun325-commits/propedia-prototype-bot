/**
 * P17 B-4 교육 조건 판정(순수 함수). S12·S13·S14가 같은 판정을 쓴다.
 * - 고른 항목을 모두 만족(AND)해야 '만족'. 하나라도 기준을 못 넘으면 '빠짐', 그 밖에 자료가 없는 항목이 있으면 '모름'.
 * - 위치 없는 단지(자료에 행이 없음)·자료를 확보하지 못한 항목(어린이집·유치원)은 '모름'(판정하지 않음).
 * - 거리는 단지 위치에서의 직선거리. 통학구역 판정은 참고용.
 * 점수·순위를 만들지 않는다.
 */
import type { ComplexEducation, ComplexEducationFile } from '../data/education';
import { EDU_ITEMS, type EduKey, type EduPref } from '../config/education';

export type EduItemVerdict = 'pass' | 'fail' | 'unknown';

/** P19 A-3 "독서실·직업기술 제외" 스위치가 빼는 분야(서울시 학원 교습소정보 분야 이름). 기본은 빼지 않는다 */
export const ACADEMY_EXCLUDABLE_FIELDS = ['독서실', '직업기술'] as const;
/** 서울 밖 조사 범위에 더한 2순위(상가정보) 학원 점의 분야 이름 */
export const ACADEMY_OUTSIDE_SEOUL_LABEL = '서울 밖(상가정보)';

/**
 * 1km 학원 수. exclude가 참이고 분야별 건수가 있으면 독서실·직업기술을 뺀다(없으면 r1000 그대로).
 * 법정동 개수 방식(dong_count)은 분야를 모르므로 그대로.
 */
export function academyCount(
  e: Pick<ComplexEducation, 'academies'>,
  exclude = false,
): number {
  const a = e.academies;
  if (!exclude || a.basis === 'dong_count' || !a.r1000_fields) return a.r1000;
  let n = a.r1000;
  for (const f of ACADEMY_EXCLUDABLE_FIELDS) n -= a.r1000_fields[f] ?? 0;
  return Math.max(0, n);
}
export interface EduVerdict {
  status: 'pass' | 'fail' | 'unknown';
  items: Partial<Record<EduKey, EduItemVerdict>>;
  failed: EduKey[];
  unknown: EduKey[];
}

/** 화면이 넘기는 교육 자료 묶음 */
export interface EducationData {
  byId: ReadonlyMap<string, ComplexEducation>;
  /** 법정동 학원 수(학원 basis가 dong_count일 때) */
  dongAcademies?: ReadonlyMap<string, number>;
  /** 자료를 확보한 항목(없는 항목은 늘 '모름') */
  available: ReadonlySet<EduKey>;
  /** P19 A-3 학원 수에서 독서실·직업기술을 뺄지(기본 꺼짐 = P17·P18 숫자) */
  academyExclude?: boolean;
}

/** 파일 → 판정용 묶음 */
export function educationDataOf(f: ComplexEducationFile): EducationData {
  const s = f.sources;
  const available = new Set<EduKey>();
  if (s.schools.status === 'ok') {
    available.add('elementary');
    available.add('elementary_walk');
    available.add('middle_walk');
  }
  if (s.academies.status === 'ok') available.add('academy');
  if (s.libraries.status === 'ok') available.add('library');
  if (s.daycare.status === 'ok' && s.kindergarten.status === 'ok') available.add('childcare');
  return {
    byId: new Map(f.complexes.map((c) => [c.id, c])),
    dongAcademies: new Map(f.dong_education.map((d) => [d.bjd_code, d.academies])),
    available,
  };
}

/** 항목 하나 판정 */
export function judgeEduItem(
  e: ComplexEducation | undefined,
  p: EduPref,
  data?: Pick<EducationData, 'available' | 'dongAcademies' | 'academyExclude'>,
): EduItemVerdict {
  if (!e) return 'unknown';
  if (data && !data.available.has(p.key)) return 'unknown';
  const le = (d: number | null | undefined) =>
    d === null || d === undefined ? 'fail' : d <= p.threshold ? 'pass' : 'fail';
  switch (p.key) {
    case 'elementary': {
      // 통학구역 판정이 있으면: 그 구역 학교까지 n m 이내. 없으면 가장 가까운 초등학교(근사)
      if (e.elem.zone_basis === 'school_zone' && e.elem.zone) return le(e.elem.zone.dist_m);
      return le(e.elem.nearest?.dist_m);
    }
    case 'elementary_walk':
      return le(e.elem.nearest?.dist_m);
    case 'middle_walk':
      return le(e.middle.nearest?.dist_m);
    case 'academy': {
      const n =
        e.academies.basis === 'dong_count'
          ? (data?.dongAcademies?.get(e.bjd_code) ?? null)
          : academyCount(e, data?.academyExclude === true);
      if (n === null) return 'unknown';
      return n >= p.threshold ? 'pass' : 'fail';
    }
    case 'library':
      return le(e.library.nearest?.dist_m);
    case 'childcare': {
      if (!e.childcare) return 'unknown';
      // 반경 n m 안 어린이집 또는 유치원 1곳 이상 = 둘 중 가까운 곳이 n m 이내
      const ds = [e.childcare.nearest_daycare_m, e.childcare.nearest_kindergarten_m].filter(
        (x): x is number => x !== null,
      );
      return le(ds.length ? Math.min(...ds) : null);
    }
  }
}

/** 고른 항목 모두(AND). 고른 항목이 없으면 null(판정하지 않음 = 기존 숫자 그대로) */
export function judgeEducation(
  e: ComplexEducation | undefined,
  prefs: readonly EduPref[],
  data?: Pick<EducationData, 'available' | 'dongAcademies' | 'academyExclude'>,
): EduVerdict | null {
  if (!prefs.length) return null;
  const items: Partial<Record<EduKey, EduItemVerdict>> = {};
  const failed: EduKey[] = [];
  const unknown: EduKey[] = [];
  for (const p of prefs) {
    const v = judgeEduItem(e, p, data);
    items[p.key] = v;
    if (v === 'fail') failed.push(p.key);
    else if (v === 'unknown') unknown.push(p.key);
  }
  return {
    status: failed.length ? 'fail' : unknown.length ? 'unknown' : 'pass',
    items,
    failed,
    unknown,
  };
}

/** 항목별 빠진 수 합치기 */
export function emptyEduCounts(): Record<EduKey, number> {
  return Object.fromEntries(EDU_ITEMS.map((i) => [i.key, 0])) as Record<EduKey, number>;
}
