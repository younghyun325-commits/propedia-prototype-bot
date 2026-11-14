/**
 * 평형대(전용면적 기준). 공급면적이 아니라 전용면적으로 나눈다.
 *   10평대 < 49.5㎡ ≤ 20평대 < 82.5㎡ ≤ 30평대 < 115.5㎡ ≤ 40평대+
 * 경계값은 위 구간의 아래 끝에 포함한다(49.5㎡는 20평대). S01 평형 선택(SIZE_BANDS) 값과 같은 키를 쓴다.
 * 순수 함수. 아파트·오피스텔·분양권 모두 이 함수 하나를 쓴다(CLAUDE.md 1-1).
 */

export const AREA_BANDS = ['10', '20', '30', '40+'] as const;
export type AreaBand = (typeof AREA_BANDS)[number];

/** 화면 안내용: 평형대가 전용면적 기준이라는 표시 */
export const AREA_BAND_BASIS = 'exclusive_area' as const;

/** 구간 아래 끝(㎡, 이상). 10평대는 0부터 */
export const AREA_BAND_LOWER_M2: Record<AreaBand, number> = {
  '10': 0,
  '20': 49.5,
  '30': 82.5,
  '40+': 115.5,
};

export const AREA_BAND_LABEL: Record<AreaBand, string> = {
  '10': '10평대',
  '20': '20평대',
  '30': '30평대',
  '40+': '40평대+',
};

export function areaBand(exclusiveAreaM2: number): AreaBand {
  if (exclusiveAreaM2 < 49.5) return '10';
  if (exclusiveAreaM2 < 82.5) return '20';
  if (exclusiveAreaM2 < 115.5) return '30';
  return '40+';
}
