/**
 * P34 E 건물 나이 표시 문구·색 한 곳(지도 핀·묶음·범례·배지·인스펙터·S12·S14). 색은 config/colors.ts ageStatus만.
 * 연한 숫자는 엔진(engine/age.ts)이 규칙에서 꺼낸 값만 쓴다. 판단 문구('재건축 가능' 등) 없이 사실만.
 */
import { ageStatus, fitStatus, pickInk } from '../config/colors';
import { AGE_CLASSES, type AgeClass, type AgeThresholds } from '../engine/age';
import { DATE_BASIS_LABEL, type ComplexBuildings, type DateBasis } from '../data/buildings';

export function ageStyle(c: AgeClass): { fill: string; ink: string; icon: string } {
  const s = ageStatus[c];
  return { fill: s.fill, icon: s.icon, ink: c === 'unknown' ? fitStatus.noData.ink : pickInk(s.fill).ink };
}

/** 범례·인스펙터 이름(연한 숫자는 규칙 값) */
export function ageLabel(c: AgeClass, t: AgeThresholds | null): string {
  if (c === 'unknown') return '사용승인일 자료 없음';
  if (!t) return c === 'young' ? '연한 전' : c === 'remodel' ? '리모델링 연한 지남' : '재건축 연한 지남';
  if (c === 'young') return `준공 ${t.remodel}년 미만`;
  if (c === 'remodel') return `리모델링 연한(${t.remodel}년) 지남`;
  return `재건축 연한(${t.rebuild}년) 지남`;
}

/** 묶음 글자용 짧은 이름 */
export function ageShort(c: AgeClass, t: AgeThresholds | null): string {
  if (c === 'unknown') return '날짜 없음';
  if (!t) return c;
  if (c === 'young') return `${t.remodel}년 미만`;
  return `${c === 'remodel' ? t.remodel : t.rebuild}년+`;
}

/** 줌을 키웠을 때 핀 옆 배지("30년+"/"15년+"). 연한 전·날짜 없음은 null */
export function ageBadgeText(c: AgeClass, t: AgeThresholds | null): string | null {
  if (!t || c === 'young' || c === 'unknown') return null;
  return `${c === 'rebuild' ? t.rebuild : t.remodel}년+`;
}

/** 묶음 "15년 미만 3 · 15년+ 5"(0인 구분은 생략) */
export function ageClusterText(props: Partial<Record<AgeClass, unknown>>, t: AgeThresholds | null): string {
  return AGE_CLASSES.map((c) => [c, Number(props[c] ?? 0)] as const)
    .filter(([, n]) => n > 0)
    .map(([c, n]) => `${ageShort(c, t)} ${n}`)
    .join(' · ');
}

export const AGE_LEGEND_HEAD = '이 색은 건물 나이(대표 사용승인일) 기준이에요';
export const AGE_LEGEND_NOTE = '나이만 찼다고 바로 사업이 되는 건 아니에요. 진단·주민 동의·구역 지정 같은 절차를 거쳐야 해요.';
export const AGE_MISMATCH_NOTE = '자료마다 날짜가 달라요';
/** 범례(색 기준과 관계없이): 줌을 키우면 보이는 나이 배지의 연한 숫자(규칙 값, "확인 전" 배지를 옆에) */
export const ageBadgeLegendText = (t: AgeThresholds): string =>
  `지도를 크게 키우면 단지 옆에 건물 나이 배지(${t.rebuild}년+·${t.remodel}년+)가 보여요`;
export const COLOR_MODE_LABEL = { fit: '조건 비교', age: '건물 나이' } as const;
export const COLOR_MODE_GROUP = '색 기준';

/** "1998~2001년 사용승인(동마다 다름)" */
export function approvedRangeText(range: readonly [string, string] | null): string | null {
  if (!range) return null;
  const a = range[0].slice(0, 4);
  const b = range[1].slice(0, 4);
  return a === b ? `${range[0]} ~ ${range[1]} 사용승인(동마다 다름)` : `${a}~${b}년 사용승인(동마다 다름)`;
}

/** 대표 사용승인일 표기 */
export function approvedText(c: Pick<ComplexBuildings, 'approvedDate' | 'approvedYear'>): string {
  if (c.approvedDate) return `${c.approvedDate.replaceAll('-', '.')} 사용승인`;
  if (c.approvedYear) return `${c.approvedYear}년 건축(연도만 있음)`;
  return '사용승인일 자료 없음';
}

/** 출처 한 줄: "출처: GIS건물통합정보(건축물대장 연계) · 기준일 2026-11-09" */
export function ageSourceLine(basis: DateBasis, asOf: string): string {
  return `출처: ${DATE_BASIS_LABEL[basis]} · 기준일 ${asOf}`;
}

/** 목록 "준공 연도" 칸 */
export function builtYearText(c: Pick<ComplexBuildings, 'approvedYear'> | null | undefined): string {
  return c?.approvedYear ? `${c.approvedYear}년` : '—';
}

/** 평형대별 호 수 한 줄 "30평대 480세대 · 40평대 120세대"(P38 전 요약) */
export function unitsSummary(bands: readonly { band: string; units: number }[], label: (b: string) => string): string | null {
  if (!bands.length) return null;
  return bands.map((b) => `${label(b.band)} ${b.units.toLocaleString('ko-KR')}세대`).join(' · ');
}
