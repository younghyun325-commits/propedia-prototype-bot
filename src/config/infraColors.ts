/**
 * P33 E 생활 인프라 무지개(요청 17, 계획서 3-5). 레이어 패널 목록 위 → 아래 순서가 곧 색 순서다.
 *
 * 줄(11): 초등학교 · 중학교 · 고등학교(학교 자료 level 필드로 나눔) · 지하철역 · 버스정류장 · 슈퍼마켓 · 편의점 · 병원·의원 · 약국 · 카페 · 학원.
 * 10개가 넘으면 색을 더 만들지 않고 비슷한 시설을 묶는다 → 색 묶음 9개(8~9개 표 infraRainbow9):
 *   장보기 = 슈퍼마켓·편의점, 병원·약국 = 병원·의원·약국. 묶인 줄은 색이 같고 그림(아이콘)과 이름으로 나뉜다.
 * 그림 색은 바탕 밝기로 흰색/검정(pickInk, 계획서 표와 같음), 노랑·주황은 진한 테두리 1px, 그 밖은 흰 테두리 1px(지도 위에서 떠 보이게).
 * 지도 아이콘(infra/icons.ts)·레이어 패널 색 칩(panel/InfraRows.tsx)이 이 상수만 쓴다(tests/p33-infra.test.tsx).
 */
import { INK_DARK, infraRainbow9, pickInk } from './colors';

export type InfraColorGroup = 'elementary' | 'middle' | 'high' | 'station' | 'bus' | 'shop' | 'health' | 'cafe' | 'academy';
/** 색 묶음 순서(= 무지개 순서) */
export const INFRA_GROUPS: readonly InfraColorGroup[] = ['elementary', 'middle', 'high', 'station', 'bus', 'shop', 'health', 'cafe', 'academy'];
export const INFRA_GROUP_LABEL: Record<InfraColorGroup, string> = {
  elementary: '초등학교',
  middle: '중학교',
  high: '고등학교',
  station: '지하철역',
  bus: '버스정류장',
  shop: '장보기(슈퍼마켓·편의점)',
  health: '병원·약국',
  cafe: '카페',
  academy: '학원',
};

/** 아이콘 키(infra/icons.ts ICON_OF·칩 id 'chip-{key}') → 색 묶음 */
export const INFRA_KEY_GROUP: Readonly<Record<string, InfraColorGroup>> = {
  'school-elementary': 'elementary',
  'school-middle': 'middle',
  'school-high': 'high',
  station: 'station',
  bus: 'bus',
  supermarket: 'shop',
  convenience: 'shop',
  medical: 'health',
  pharmacy: 'health',
  cafe: 'cafe',
  academy: 'academy',
};
/** 목록 줄 순서(위 → 아래) */
export const INFRA_ROW_KEYS = Object.keys(INFRA_KEY_GROUP);

/** 학교 자료 level 값 → 아이콘 키 */
export const SCHOOL_LEVEL_KEY: Readonly<Record<string, string>> = {
  초등학교: 'school-elementary',
  중학교: 'school-middle',
  고등학교: 'school-high',
};

const YELLOWISH: readonly InfraColorGroup[] = ['middle', 'high']; // 주황·노랑(infraRainbow9 2·3번)

export type InfraColor = { fill: string; ink: string; border: string; borderWidth: number };
export const INFRA_GROUP_COLOR: Readonly<Record<InfraColorGroup, InfraColor>> = Object.fromEntries(
  INFRA_GROUPS.map((g, i) => {
    const fill = infraRainbow9[i]!;
    return [g, { fill, ink: pickInk(fill).ink, border: YELLOWISH.includes(g) ? INK_DARK : '#ffffff', borderWidth: 1 }];
  }),
) as Record<InfraColorGroup, InfraColor>;

/** 아이콘 키의 색(모르는 키는 null — 예전 단색 칩) */
export function infraColorOf(key: string): InfraColor | null {
  const g = INFRA_KEY_GROUP[key];
  return g ? INFRA_GROUP_COLOR[g] : null;
}
