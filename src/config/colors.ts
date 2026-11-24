/**
 * P29 F 의미별 색 배분 — 정의만(계획서 3-5). 화면 적용은 P32(단지 신호등 핀)·P33(범례·사업/의제·생활 인프라)·P34(건물 나이).
 * 색 하나에 뜻 하나. 빨강·노랑·초록은 여러 곳에 겹쳐서 모양(둥근 핀, 둥근 사각 아이콘, 선 모양)과 아이콘·글자로도 구분한다.
 * 대비 검사는 tests/p29-colors.test.ts(WCAG 대비, 이웃 색 OKLab 거리).
 */

/** 단지 조건 비교(신호등). 점수·순위가 아니라 "내가 고른 조건과 비교한 분류"(계획서 1장, D9 결정 전 4색안) */
export const fitStatus = {
  match: { fill: '#0ca30c', icon: '✓', ink: '#ffffff', label: '내 돈으로 맞아요' },
  /**
   * P46 D116 파랑 "대출을 더하면 맞아요". 흰 바탕 대비 5.1:1, 신호등 4색·사업 구역 #5d34a9·지구단위계획구역 #6250d6·
   * 브랜드 하늘색 #4ab2e6과 ΔE2000 15 이상(가장 가까운 지구단위계획구역 17.1), 적록색약 모의에서 초록과 ΔE 28.7(tests/p46-colors).
   * 아이콘 ₩(대출 = 돈)으로 색 말고도 구분한다.
   */
  blue: { fill: '#0b6fc6', icon: '₩', ink: '#ffffff', label: '대출을 더하면 맞아요' },
  check: { fill: '#fab219', icon: '!', ink: '#0b0b0b', label: '확인이 필요해요' },
  outside: { fill: '#d03b3b', icon: '✕', ink: '#ffffff', label: '조건 밖이에요' },
  // F-1: 흰 아이콘(#ffffff)은 #898781 위에서 대비 3.6:1로 3:1을 넘어 그대로 둔다(pickInk는 #0b0b0b가 더 큼 — 보고서 표)
  noData: { fill: '#898781', icon: '?', ink: '#ffffff', label: '판단할 자료가 없어요' },
} as const;
export type FitStatusKey = keyof typeof fitStatus;

/** 건물 나이 3단계(연한 → 진한). D12 결정 전: 두 안을 모두 두고 기본값은 brown */
export const buildingAge = {
  brown: ['#c9975f', '#9a5f2e', '#5e3415'],
  red: ['#ee8a84', '#c8382f', '#7c1d17'],
} as const;
export const BUILDING_AGE_DEFAULT: keyof typeof buildingAge = 'brown';

/**
 * P34 E-2 건물 나이 핀 색(D12 잠정: 갈색 3단계, 신호등 빨강과 겹치지 않게). 날짜 없음은 신호등 회색과 같은 회색.
 * 아이콘은 단계 숫자(1·2·3)와 ?로 색 말고도 구분한다. 글자 색은 pickInk(대비가 큰 쪽).
 * 신호등·3D 후보·바탕과의 색 차이는 docs/plan/P33-color-table.md(`npm run report:colors`).
 */
export const ageStatus = {
  young: { fill: buildingAge.brown[0], icon: '1' },
  remodel: { fill: buildingAge.brown[1], icon: '2' },
  rebuild: { fill: buildingAge.brown[2], icon: '3' },
  unknown: { fill: fitStatus.noData.fill, icon: '?' },
} as const;
export type AgeStatusKey = keyof typeof ageStatus;

/** 구역 색: 도시계획사업(주황 실선) / 의제처리구역(청록 + 45° 빗금) / 지구단위계획구역(보라 점선) */
export const zones = {
  urbanProject: { stroke: '#eb6834', fill: '#eb6834', fillOpacity: 0.15, line: 'solid' },
  deemedZone: { stroke: '#13865f', fill: '#1baf7a', fillOpacity: 0.15, line: 'solid', hatch: 45 },
  districtUnit: { stroke: '#6250d6', fill: null, line: 'dashed' },
} as const;

/** 고시 연결 선 모양: 포함 = 실선, 포함될 수 있음 = 점선, 참고 = 가는 점선(요청 14) */
export const gosiLink = { included: 'solid', maybe: 'dashed', reference: 'dotted-thin' } as const;

/** 생활 인프라 무지개(목록 위 → 아래). 7개 이하 / 8~9개. 10개가 넘으면 색을 더 만들지 않고 비슷한 시설을 묶는다 */
export const infraRainbow7 = ['#b02b27', '#e3770e', '#f9cc21', '#02721c', '#0486d3', '#2d36a1', '#9957c4'] as const;
export const infraRainbow9 = ['#a92321', '#e3770e', '#eabf13', '#73a40a', '#03642b', '#1db4b4', '#0486d3', '#2d36a1', '#9957c4'] as const;

// ── 그림 글자 색 자동 결정 ─────────────────────────────
export const INK_LIGHT = '#ffffff';
export const INK_DARK = '#0b0b0b';

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** '#rrggbb' → WCAG 상대 휘도 */
export function relativeLuminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`색 형식이 '#rrggbb'가 아니에요: ${hex}`);
  const n = parseInt(m[1]!, 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG 대비 비율(1~21) */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** 바탕색 위 그림·글자 색: 흰색과 #0b0b0b 중 대비가 큰 쪽과 그 대비 값 */
export function pickInk(fill: string): { ink: typeof INK_LIGHT | typeof INK_DARK; contrast: number } {
  const light = contrastRatio(fill, INK_LIGHT);
  const dark = contrastRatio(fill, INK_DARK);
  return light >= dark ? { ink: INK_LIGHT, contrast: light } : { ink: INK_DARK, contrast: dark };
}

/*
 * ── 옮긴 곳(P33) ─────────────────────────────
 * 세 구역·고시 연결 선·선택 굵기 → src/config/mapStyles.ts(ZONE_STYLE·GOSI_LINK_STYLE·SELECT_STYLE). 지도(reference.ts refGeoLayers, layers.ts 필지 선)와
 * 범례(panel/LayerSwatch.tsx ZoneSwatch·LinkSwatch, panel/MapMarksLegend.tsx)가 같은 상수를 쓴다(tests/p33-map-styles.test.ts).
 * 생활 인프라 무지개 → src/config/infraColors.ts(목록 순서 = 색 순서). 신호등 핀(P32)·건물 나이(P34)는 그대로.
 * Propedia 사업 구역(사업 2개)은 그대로 보라(--color-layer-project, 고른 단지 색과 같음) — 계획서 3-5의 '도시계획사업'은 서울시 참고 레이어.
 */

// ── P33 B-5 3D 건물 색 자리(P35에서 씀, 지금 화면에는 쓰지 않음) ─────────────
/**
 * 후보와 색 차이 표는 docs/plan/P33-color-table.md(`npm run report:colors`가 이 값으로 다시 만들고 tests/p33-color-table.test.ts가 같은지 본다).
 * alpha는 지도에 겹칠 때의 불투명도. 미래 건물 A(하늘색)·B(흰색) 중 하나를 D15(계획서 v3 D26)에서 고른다.
 */
export const building3d = {
  base: { fill: '#d6d4cf', alpha: 1, label: '일반 건물' },
  futureA: { fill: '#5fb4ea', alpha: 0.55, label: '미래 건물 후보 A(반투명 하늘색)' },
  futureB: { fill: '#ffffff', alpha: 0.7, label: '미래 건물 후보 B(반투명 흰색)' },
  demolish: { fill: '#d6d4cf', alpha: 0.35, label: '철거될 건물(흐리게)' },
} as const;
export type Building3dKey = keyof typeof building3d;

/** P37 미래 건물 점선(바닥선·구역 경계)과 라벨 테두리: futureA 하늘색의 진한 단계(흰 바탕 대비 3:1 이상) */
export const futurePlan = { line: '#1f6ea8', label: '미래(계획) 점선' } as const;

/** 선택·강조 색(지금 쓰는 값, src/features/map/map.css --color-brand-indigo·--color-brand-sky) */
export const highlight = { selected: '#5d34a9', search: '#4ab2e6' } as const;

/** P43 D-2 근처 중개사무소 지도 점(카드를 펼친 동안만): 신호등 색과 겹치지 않는 진한 회색 + 흰 테두리. 번호 라벨 없음 */
export const brokerDot = { fill: '#55534e', ring: INK_LIGHT } as const;

/**
 * 배경 지도 바탕 색(브이월드 WMTS 강남구 줌 16 타일 4장에서 가장 많은 색, scripts/map/probe-basemap-colors.ts, 2026-11-20).
 * 회색 지도는 'white' 레이어에 채도 −1·밝기 하한 0.2(basemaps.ts GRAY_PAINT)를 건 값: 바탕 #ffffff, 건물 블록 #dbdbdb → #e2e2e2.
 */
export const BASEMAP_SAMPLE = {
  base: { label: '기본', bg: '#f4f2ed' },
  gray: { label: '회색', bg: '#ffffff' },
  grayBlock: { label: '회색(건물 블록)', bg: '#e2e2e2' },
} as const;
