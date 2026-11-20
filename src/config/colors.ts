/**
 * P29 F 의미별 색 배분 — 정의만(계획서 3-5). 화면 적용은 P32(단지 신호등 핀)·P33(범례·사업/의제·생활 인프라)·P34(건물 나이).
 * 색 하나에 뜻 하나. 빨강·노랑·초록은 여러 곳에 겹쳐서 모양(둥근 핀, 둥근 사각 아이콘, 선 모양)과 아이콘·글자로도 구분한다.
 * 대비 검사는 tests/p29-colors.test.ts(WCAG 대비, 이웃 색 OKLab 거리).
 */

/** 단지 조건 비교(신호등). 점수·순위가 아니라 "내가 고른 조건과 비교한 분류"(계획서 1장, D9 결정 전 4색안) */
export const fitStatus = {
  match: { fill: '#0ca30c', icon: '✓', ink: '#ffffff', label: '조건에 맞아요' },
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
 * ── 옮길 곳(F-3, 이번에는 바꾸지 않음) ─────────────────────────────
 * 보라 단지 핀(→ fitStatus, P32)
 *   - src/features/map/map/MapView.tsx `APP_CX_COLOR` { match '#5d34a9', other '#b9a3e0', deposit_ge '#ffffff' } + 'circle-stroke-color' '#8b9099'
 *   - 고른 단지 테두리 src/features/map/map/layers.ts `DEFAULT_HIGHLIGHT.selected` '#5d34a9'(선택·강조는 지금 색 유지 — 계획서 3-5)
 * 회색 사업 박스(서울시 도시계획사업 현황 참고 레이어 → zones.urbanProject, P33)
 *   - src/features/map/map/MapView.tsx `refGeoLayers(id, colors.ref)`(ref-seoulplan·ref-uije 둘 다 같은 회색)
 *   - src/features/map/map/layers.ts `DEFAULT_COLORS.ref` '#5b6270', src/features/map/map.css `--color-layer-ref`
 *   - src/features/map/map/reference.ts `refGeoLayers` 선 'line-dasharray' [2, 2]
 *   - src/features/map/panel/LayerSwatch.tsx `REF`
 * 의제처리구역 색(ref-uije → zones.deemedZone, P33): 위 회색과 같은 자리(MapView.tsx refGeoLayers, LayerSwatch REF)
 * 고시 범례 선(→ gosiLink, P33)
 *   - src/features/map/copy/ui.ts `legendSolid`·`legendDashed`(두 곳: map 범례·layers 범례)
 *   - src/features/map/map/layers.ts 'propedia-parcel-line-likely' 'line-dasharray' [2, 1.5]
 *   - src/features/map/panel/LayerSwatch.tsx kind 'parcel'·'parcel-likely'
 * Propedia 사업 구역(사업 2개)은 src/features/map/map.css `--color-layer-project` '#5d34a9'(보라, 고른 단지 색과 같음)
 *
 * ── 생활 인프라 시설 목록(F-4, P33 전 결정) ─────────────────────────
 * 지금 레이어 패널 순서(manifest 그대로, docs/plan/v3-inventory.md 17번):
 *   학교(초등학교·중학교·고등학교로 나누면 3) → 지하철역 → 버스정류장 → 편의시설 하위 6
 *   (슈퍼마켓 · 편의점 · 병원·의원 · 약국 · 카페 · 학원)
 *   = 학교를 나누면 11개, 나누지 않으면 9개. 11개는 9색 안을 넘어 이번에는 정하지 않는다.
 *   ('초등학교 통학구역'은 면 레이어라 아이콘 색 목록에 넣지 않았다)
 */
