/**
 * S01 선호 조건 항목 정의. 항목을 지어내지 않는다(명세에 있는 것만).
 * judgeable: 공공데이터로 판정할 수 있는지. false면 고를 수는 있지만 "판정 준비 중"이고 지역 목록에 반영하지 않는다.
 */
export type PreferenceCategoryId = 'location' | 'education' | 'complex' | 'household' | 'price';

export interface PreferenceCategory {
  id: PreferenceCategoryId;
  label: string;
  /** false면 항목이 정의되지 않아 접힌 헤더에 "준비 중"만 표시 */
  ready: boolean;
}

export interface PreferenceItem {
  id: string;
  label: string;
  category: PreferenceCategoryId;
  judgeable: boolean;
}

export const PREFERENCE_CATEGORIES: PreferenceCategory[] = [
  { id: 'location', label: '입지·교통', ready: true },
  { id: 'education', label: '교육·인프라', ready: true },
  { id: 'complex', label: '단지·건물 스펙', ready: true },
  { id: 'household', label: '세대·주거 환경', ready: false },
  { id: 'price', label: '가격·권리·입주', ready: false },
];

export const PREFERENCES: PreferenceItem[] = [
  { id: 'station_5min', label: '초역세권(5분)', category: 'location', judgeable: true },
  { id: 'station_10min', label: '역세권(10분)', category: 'location', judgeable: true },
  { id: 'gtx', label: 'GTX 인접', category: 'location', judgeable: false },
  { id: 'express_bus', label: '광역버스 정류장', category: 'location', judgeable: false },
  { id: 'near_work', label: '직주근접', category: 'location', judgeable: false },
  { id: 'highway', label: 'IC·고속도로 인접', category: 'location', judgeable: false },
  { id: 'elementary', label: '초품아', category: 'education', judgeable: true },
  { id: 'new_5y', label: '신축(5년 이내)', category: 'complex', judgeable: true },
  { id: 'semi_new_10y', label: '준신축(10년 이내)', category: 'complex', judgeable: true },
  { id: 'large_complex', label: '대단지(1,000세대 이상)', category: 'complex', judgeable: true },
];

export function preferenceLabel(id: string): string {
  return PREFERENCES.find((p) => p.id === id)?.label ?? id;
}

/** S01 빼고 볼 매물 토글 */
export const EXCLUSIONS = [
  { id: 'basement_rooftop', label: '반지하·옥탑' },
  { id: 'low_floor', label: '1층·저층' },
  { id: 'top_floor', label: '탑층(최상층)' },
  { id: 'hillside', label: '언덕·경사 단지' },
] as const;

export function exclusionLabel(id: string): string {
  return EXCLUSIONS.find((e) => e.id === id)?.label ?? id;
}
