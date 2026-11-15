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
  /** 짧은 설명(선택) */
  description?: string;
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
  // P12 C-1 교육 인프라: 데이터가 없어 지역 목록에 쓰지 않고 저장만(preferences.education). 거리 기준은 P14에서
  { id: 'elementary', label: '초품아', category: 'education', judgeable: true },
  {
    id: 'elementary_walk',
    label: '초등학교 도보권',
    description: '단지에서 걸어서 갈 수 있는 거리',
    category: 'education',
    judgeable: false,
  },
  { id: 'middle_walk', label: '중학교 도보권', category: 'education', judgeable: false },
  { id: 'academy', label: '학원가 가까움', category: 'education', judgeable: false },
  { id: 'library', label: '도서관 가까움', category: 'education', judgeable: false },
  { id: 'childcare', label: '어린이집·유치원 가까움', category: 'education', judgeable: false },
  { id: 'new_5y', label: '신축(5년 이내)', category: 'complex', judgeable: true },
  { id: 'semi_new_10y', label: '준신축(10년 이내)', category: 'complex', judgeable: true },
  { id: 'large_complex', label: '대단지(1,000세대 이상)', category: 'complex', judgeable: true },
];

export function preferenceLabel(id: string): string {
  return PREFERENCES.find((p) => p.id === id)?.label ?? id;
}

/** P12 C-1 교육 항목 id(store preferences.education에 저장, 초품아 포함) */
export const EDUCATION_IDS: readonly string[] = PREFERENCES.filter(
  (p) => p.category === 'education',
).map((p) => p.id);

/**
 * P12 C-1 지역 목록(S12) 필터에 아직 쓰지 않는 항목 표시. 교육 항목은 모두(초품아 포함, 지금 어느 필터에도 쓰이지 않음).
 * 거리 기준(몇 m)은 데이터와 함께 P14에서 정한다.
 */
export const EDUCATION_NOT_READY_NOTE = '지역 목록 반영 준비 중';
