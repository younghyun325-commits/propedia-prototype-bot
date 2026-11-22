/**
 * P33 B-1 지도 레이어 색·선 모양 한 곳. 지도 그리기(MapLibre paint)와 범례 그림(SVG)이 모두 이 상수만 쓴다
 * (tests/p33-map-styles.test.ts가 paint 값 = 상수, 범례 그림 = 상수를 검사). 색 자체는 src/config/colors.ts(계획서 3-5).
 *
 * 선 모양 단위: MapLibre `line-dasharray`는 선 굵기의 배수라, 상수도 배수로 둔다. SVG 범례는 `dashPx`(배수 × 굵기 = px)로 그린다.
 */
import { brokerDot, building3d, futurePlan, gosiLink, zones } from './colors';

export type LineShape = 'solid' | 'dashed' | 'dotted-thin';
/** 선 모양 → 대시 배열(선 굵기 배수). 실선은 null */
export const LINE_DASH: Readonly<Record<LineShape, readonly number[] | null>> = {
  solid: null,
  dashed: [3, 2],
  'dotted-thin': [1, 2],
};

export type ZoneKey = keyof typeof zones;
export type ZoneStyle = {
  /** 화면 이름(범례) */
  label: string;
  stroke: string;
  /** 테두리 굵기(px) */
  width: number;
  /** 채움 색(없으면 null) */
  fill: string | null;
  fillOpacity: number;
  shape: LineShape;
  /** 45° 빗금(의제처리구역만) */
  hatch: { imageId: string; color: string; angle: number; size: number; lineWidth: number; alpha: number } | null;
};

/** 세 구역(계획서 3-5): 도시계획사업 주황 실선 / 의제처리구역 청록 빗금 / 지구단위계획구역 보라 점선 */
export const ZONE_STYLE: Readonly<Record<ZoneKey, ZoneStyle>> = {
  urbanProject: {
    label: '도시계획사업',
    stroke: zones.urbanProject.stroke,
    width: 2,
    fill: zones.urbanProject.fill,
    fillOpacity: zones.urbanProject.fillOpacity,
    shape: zones.urbanProject.line,
    hatch: null,
  },
  deemedZone: {
    label: '의제처리구역',
    stroke: zones.deemedZone.stroke,
    width: 2,
    fill: zones.deemedZone.fill,
    fillOpacity: zones.deemedZone.fillOpacity,
    shape: zones.deemedZone.line,
    hatch: { imageId: 'zone-deemed-hatch', color: zones.deemedZone.stroke, angle: zones.deemedZone.hatch, size: 10, lineWidth: 2, alpha: 0.55 },
  },
  districtUnit: {
    label: '지구단위계획구역',
    stroke: zones.districtUnit.stroke,
    width: 2,
    fill: zones.districtUnit.fill,
    fillOpacity: 0,
    shape: zones.districtUnit.line,
    hatch: null,
  },
};

export type GosiLinkKey = keyof typeof gosiLink;
export type GosiLinkStyle = { label: string; note: string; width: number; shape: LineShape };
/**
 * 고시 연결 선 3종(요청 14). 필지 판정(propedia_parcels inclusion)과의 대응(P33 해석, DECISIONS):
 * included(고시 필지 목록) → 포함 / likely(지도 대조, map_reading) → 포함될 수 있음 / possible(대표 지번만, representative_only) → 참고.
 */
export const GOSI_LINK_STYLE: Readonly<Record<GosiLinkKey, GosiLinkStyle>> = {
  included: { label: '포함', note: '고시의 필지 목록에 있어요', width: 1.5, shape: gosiLink.included },
  maybe: { label: '포함될 수 있음', note: '포함될 수 있음은 지도에서 겹쳐 본 결과라 확인이 필요해요', width: 1.5, shape: gosiLink.maybe },
  reference: { label: '참고', note: '고시에 대표 지번만 적혀 있어 참고로 보여요', width: 1, shape: gosiLink.reference },
};
/** 필지 판정 값 → 고시 연결 선 */
export const INCLUSION_TO_LINK: Readonly<Record<string, GosiLinkKey>> = {
  included: 'included',
  likely: 'maybe',
  possible: 'reference',
};
export function linkOfInclusion(inclusion: string | null | undefined): GosiLinkKey {
  return INCLUSION_TO_LINK[inclusion ?? ''] ?? 'reference';
}

/** 화면에 보일 판정 이름: 필지 판정 3종은 고시 연결 선 이름(범례와 같음), 그 밖(주변 사업 등)은 자료 문구 그대로 */
export function linkLabelOf(inclusion: string | null | undefined, original: string): string {
  const k = INCLUSION_TO_LINK[inclusion ?? ''];
  return k ? GOSI_LINK_STYLE[k].label : original;
}

/**
 * P37 미래 건물(D18·D26 잠정: 반투명 하늘색 하나, A·B는 색이 아니라 라벨·바닥선으로 구분)과 철거될 건물(D27: 흐리게, 숨기지 않음).
 * 지도(future/model.ts·three/layers.ts)와 범례(future/FutureLayer.tsx FutureLegendRows)가 이 상수만 쓴다(tests/p37-legend).
 */
export const FUTURE_STYLE = {
  fill: building3d.futureA.fill,
  fillOpacity: 0.45,
  line: futurePlan.line,
  lineWidth: 2,
  shape: 'dashed' as LineShape,
  demolishFill: building3d.demolish.fill,
  demolishOpacity: 0.25,
} as const;

/** P43 D-2 근처 중개사무소 점(색 값은 colors.ts brokerDot, 크기는 map.css .map-broker-dot) */
export const BROKER_DOT_STYLE = { fill: brokerDot.fill, ring: brokerDot.ring } as const;

/** 선택·강조: 지금 쓰는 파랑(브랜드 색) 굵은 테두리 */
export const SELECT_STYLE = { width: 4 } as const;

/** SVG 범례용 px 대시(배수 × 굵기). 실선이면 undefined */
export function dashPx(shape: LineShape, width: number): string | undefined {
  const d = LINE_DASH[shape];
  return d ? d.map((x) => +(x * width).toFixed(2)).join(' ') : undefined;
}
/** MapLibre paint용 대시(배수 그대로). 실선이면 undefined(속성을 넣지 않음) */
export function dashPaint(shape: LineShape): number[] | undefined {
  const d = LINE_DASH[shape];
  return d ? [...d] : undefined;
}

/**
 * P35 D-4 3D 건물 조명(MapLibre light, 한 번 정함). 지도 스타일에 늘 넣어(2D에서는 영향 없음) 배경 전환으로 스타일을 다시 만들어도 같다.
 * 위치 = [거리, 방위각°, 고도각°](빛이 오는 쪽, viewport 기준 — 지도를 돌려도 그림자 방향이 화면에 고정). 기본·회색 배경 캡처로 확인(docs/plan/P35-3d.md).
 */
export const BUILDING_LIGHT = {
  anchor: 'viewport',
  color: '#ffffff',
  intensity: 0.4,
  position: [1.15, 210, 30],
} as const;
