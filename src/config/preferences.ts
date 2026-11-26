/**
 * S01 선호 조건 항목 정의. 항목을 지어내지 않는다(명세에 있는 것만).
 * judgeable: 공공데이터로 판정할 수 있는지. false면 고를 수는 있지만 "판정 준비 중"이고 지역 목록에 반영하지 않는다.
 */
export type PreferenceCategoryId = 'location' | 'education' | 'complex' | 'household' | 'price' | 'type';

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
  // P55 D185 유형 칩(규칙이 다르게 적용되는 유형). 조건 패널에서는 목적 칩 아래 "목적별 유형"·"더 보기"에 둔다(D186)
  { id: 'type', label: '유형', ready: true },
];

export const PREFERENCES: PreferenceItem[] = [
  // P47 D119: 옛 '초역세권(5분)'·'역세권(10분)'을 하나로(분은 잴 수 없어 직선거리 기준 칩 — config/station.ts). 옛 id는 domain/legacyPrefs로 옮긴다
  { id: 'station_near', label: '역 가까움', description: '역까지 직선거리로 봐요', category: 'location', judgeable: true },
  { id: 'gtx', label: 'GTX 인접', category: 'location', judgeable: false },
  { id: 'express_bus', label: '광역버스 정류장', category: 'location', judgeable: false },
  { id: 'near_work', label: '직주근접', category: 'location', judgeable: false },
  { id: 'highway', label: 'IC·고속도로 인접', category: 'location', judgeable: false },
  // P12 C-1·P17 B-3 교육 인프라: preferences.education에 기준(칩)과 함께 저장하고 지역 목록(S12)·지도(S13)에 반영한다.
  // 기준·판정은 config/education.ts·engine/education.ts. 어린이집·유치원은 자료 확보 전(판정 안 함)
  { id: 'elementary', label: '초품아', category: 'education', judgeable: true },
  { id: 'elementary_walk', label: '초등학교 가까움', category: 'education', judgeable: true },
  { id: 'middle_walk', label: '중학교 가까움', category: 'education', judgeable: true },
  { id: 'academy', label: '학원가 가까움', category: 'education', judgeable: true },
  { id: 'library', label: '도서관 가까움', category: 'education', judgeable: true },
  { id: 'childcare', label: '어린이집·유치원 가까움', category: 'education', judgeable: false },
  { id: 'new_5y', label: '신축(5년 이내)', category: 'complex', judgeable: true },
  { id: 'semi_new_10y', label: '준신축(10년 이내)', category: 'complex', judgeable: true },
  { id: 'large_complex', label: '대단지(1,000세대 이상)', category: 'complex', judgeable: true },
  // P55 D185 유형 칩 3개 — 판정은 engine/typeLens.ts(P54 규칙 해당 여부 그대로). P47 칩처럼 신호등·충족률에 들어간다
  { id: 'outside_land_permit', label: '토지거래허가구역 밖', category: 'type', judgeable: true },
  { id: 'in_redevelopment', label: '정비사업 진행 단지', category: 'type', judgeable: true },
  { id: 'officetel_only', label: '오피스텔', category: 'type', judgeable: true },
];

export function preferenceLabel(id: string): string {
  return PREFERENCES.find((p) => p.id === id)?.label ?? id;
}

/** P12 C-1 교육 항목 id(store preferences.education에 저장, 초품아 포함) */
export const EDUCATION_IDS: readonly string[] = PREFERENCES.filter(
  (p) => p.category === 'education',
).map((p) => p.id);
