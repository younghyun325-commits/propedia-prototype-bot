/**
 * P17 B-4~B-6 교육 시설 표시 문구 한 곳(S12 단지 열·S13 카드·S14 카드 한 줄). 숫자와 이름만 쓰고 판단 문구를 쓰지 않는다.
 * 거리는 단지 위치에서의 직선거리, 통학구역 판정은 참고용.
 */
import type { ComplexEducation, ComplexEducationFile, DongEducation } from '../data/education';
import { EDU_ITEMS, eduItem, type EduKey, type EduPref } from '../config/education';
import { academyCount } from '../engine/education';

/** 이름 줄임: "서울대곡초등학교" → "대곡초", "단국대학교사범대학부속중학교" → "단국대학교사범대학부속중" */
export function shortSchoolName(name: string): string {
  return name
    .replace(/^서울/, '')
    .replace(/초등학교$/, '초')
    .replace(/중학교$/, '중');
}

const m = (d: number) => `${d.toLocaleString('ko-KR')}m`;

/** 초등학교 칸: 통학구역 학교가 있으면 그 학교(통학구역), 가장 가까운 학교가 다르면 함께 */
export function elemText(e: ComplexEducation): string {
  const z = e.elem.zone;
  const n = e.elem.nearest;
  if (z) {
    const head = `${shortSchoolName(z.name)} ${m(z.dist_m)}(통학구역)`;
    return n && n.school_id !== z.school_id
      ? `${head} · 가장 가까운 ${shortSchoolName(n.name)} ${m(n.dist_m)}`
      : head;
  }
  return n ? `${shortSchoolName(n.name)} ${m(n.dist_m)}` : '1.5km 안 없음';
}

export const middleText = (e: ComplexEducation) =>
  e.middle.nearest
    ? `${shortSchoolName(e.middle.nearest.name)} ${m(e.middle.nearest.dist_m)}`
    : '1.5km 안 없음';
export const academyText = (e: ComplexEducation, exclude = false) =>
  e.academies.basis === 'dong_count'
    ? `법정동 ${e.academies.r1000.toLocaleString('ko-KR')}곳`
    : exclude
      ? `1km ${academyCount(e, true).toLocaleString('ko-KR')}곳(독서실·직업기술 제외)`
      : `500m ${e.academies.r500.toLocaleString('ko-KR')}곳 · 1km ${e.academies.r1000.toLocaleString('ko-KR')}곳`;

/** P19 A-3 학원 구성 보기 접은 줄 */
export const academyFoldText = (e: ComplexEducation, exclude = false) =>
  `학원·교습소 ${academyCount(e, exclude).toLocaleString('ko-KR')}곳${exclude ? '(독서실·직업기술 제외)' : ''}`;
export const ACADEMY_EXCLUDE_LABEL = '독서실·직업기술 제외';
export const libraryText = (e: ComplexEducation) =>
  e.library.nearest ? `${e.library.nearest.name} ${m(e.library.nearest.dist_m)}` : '1.5km 안 없음';
export const childcareText = (e: ComplexEducation) =>
  e.childcare
    ? `500m 안 어린이집 ${e.childcare.daycare_r500}곳 · 유치원 ${e.childcare.kindergarten_r500}곳`
    : '자료 확보 전';

/** S14 카드 한 줄: "초 대곡초 317m(통학구역) · 중 710m · 학원 1km 949곳" */
export function educationSummaryLine(e: ComplexEducation | undefined, academyExclude = false): string {
  if (!e) return '교육 시설: 위치 없음(판정 안 함)';
  const z = e.elem.zone ?? e.elem.nearest;
  const parts = [
    z
      ? `초 ${shortSchoolName(z.name)} ${m(z.dist_m)}${e.elem.zone ? '(통학구역)' : ''}`
      : '초 1.5km 안 없음',
    e.middle.nearest ? `중 ${m(e.middle.nearest.dist_m)}` : '중 1.5km 안 없음',
    e.academies.basis === 'dong_count'
      ? `학원 법정동 ${e.academies.r1000.toLocaleString('ko-KR')}곳`
      : `학원 1km ${academyCount(e, academyExclude).toLocaleString('ko-KR')}곳${academyExclude ? '(독서실·직업기술 제외)' : ''}`,
  ];
  return parts.join(' · ');
}

// ── S12 단지 목록 교육 열 ───────────────────────────────────

export const EDU_COLUMN_IDS = ['elem', 'middle', 'academy', 'library', 'childcare'] as const;
export type EduColumnId = (typeof EDU_COLUMN_IDS)[number];
export const EDU_COLUMN_LABEL: Record<EduColumnId, string> = {
  elem: '가장 가까운 초등학교',
  middle: '중학교 거리',
  academy: '학원 수',
  library: '도서관 거리',
  childcare: '어린이집·유치원 500m',
};
const COLUMN_OF: Record<EduKey, EduColumnId> = {
  elementary: 'elem',
  elementary_walk: 'elem',
  middle_walk: 'middle',
  academy: 'academy',
  library: 'library',
  childcare: 'childcare',
};

/**
 * 보일 교육 열. 저장한 열 선택이 있으면 그대로, 없으면 고른 교육 항목의 열(기본 보임). 그 밖은 기본 숨김.
 */
export function visibleEduColumns(
  saved: readonly EduColumnId[] | undefined,
  prefs: readonly EduPref[],
): EduColumnId[] {
  if (saved) return EDU_COLUMN_IDS.filter((c) => saved.includes(c));
  const on = new Set(prefs.map((p) => COLUMN_OF[p.key]));
  return EDU_COLUMN_IDS.filter((c) => on.has(c));
}

export function eduCellText(c: EduColumnId, e: ComplexEducation | undefined): string {
  if (!e) return '위치 없음(판정 안 함)';
  switch (c) {
    case 'elem':
      return elemText(e);
    case 'middle':
      return middleText(e);
    case 'academy':
      return academyText(e);
    case 'library':
      return libraryText(e);
    case 'childcare':
      return childcareText(e);
  }
}

/** "초품아 n · 학원 n" (0인 항목은 빼고, 고른 순서대로) */
export function excludedByKeyText(
  byKey: Partial<Record<EduKey, number>>,
  prefs: readonly EduPref[],
): string {
  return prefs
    .filter((p) => (byKey[p.key] ?? 0) > 0)
    .map((p) => `${eduItem(p.key).short} ${byKey[p.key]}`)
    .join(' · ');
}

/** 동 교육 시설 요약 문구 줄들 */
export function dongEducationLines(d: DongEducation | undefined): string[] {
  if (!d) return ['자료 없음'];
  return [
    `초등학교 ${d.elem_schools}곳 · 중학교 ${d.middle_schools}곳`,
    `학원 ${d.academies.toLocaleString('ko-KR')}곳 · 도서관 ${d.libraries}곳`,
    d.daycare === null || d.kindergarten === null
      ? '어린이집·유치원: 자료 확보 전'
      : `어린이집 ${d.daycare}곳 · 유치원 ${d.kindergarten}곳`,
  ];
}

/** 출처·기준일 한 줄(항목별) */
export function eduSourceLine(
  f: ComplexEducationFile,
  k: keyof ComplexEducationFile['sources'],
): string {
  const s = f.sources[k];
  if (s.status !== 'ok') return `${s.name}: ${s.reason ?? '자료 없음'}`;
  return `${s.name}${s.as_of ? ` · 기준 ${s.as_of}` : ''}`;
}

export const EDU_ITEM_ORDER: readonly EduKey[] = EDU_ITEMS.map((i) => i.key);
