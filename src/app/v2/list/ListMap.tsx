/**
 * DS4 새 리스트 화면 지도(지연 묶음 — `/list`에 들어와 자료가 준비된 뒤에만 이 파일과 MapLibre를 받는다).
 * 기존 지도 코드를 다시 쓴다: MapLibre + 배경 지도 설정(/api/map-config 키 → features/map basemapTileSources, A07 미니 지도와 같은 길). 새 외부 지도 없음.
 * 성능(D416): 가격 핀·묶음 원은 심볼 레이어(그림은 캔버스로 한 번 그려 등록 — 스타일에 글꼴이 없어서, P52와 같은 방식), DOM 마커는 고른 단지 하나(PricePin)와 데스크톱 팝오버만.
 * 지도 타일 요청에는 타일 좌표만 — 개인 금액·조건 값은 실리지 않는다.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MlMap, StyleSpecification } from 'maplibre-gl';
import { BASEMAP_NOTICE_TEXT, basemapTileSources, createBasemapTracker, isBasemapSource } from '../../../features/map/map/basemapStatus';
import { setMapZoom } from './mapZoom';
import { MAP_ZOOM } from './mapConsts';
import { AREA_LINE_WIDTH, focusCamera, type LayerId, type LayerState } from './listV2Model';
import FitLegend from './FitLegend';
import { loadAreaFiles } from '../../../features/map/areas/loader';
import { pickAreaSources } from '../../../lib/areaSource';
import { ensurePatternImages } from '../../../features/map/areas/patternImages';
import { patternImageId, GRAY_AREA } from '../../../config/fitPatterns';
import { AGE_COLORS, FIT_HEX, NEAR_ZOOM, PIN_HEX, PIN_TEXT_HEX, bandImageId, dongBoxes, dongBoxImageId, farFilter, styledPins, type FarSwitches, type FitPinFeature, type PinColor } from './fitMapModel';
import { EXTRA_LAYER_IDS, WMS_LAYER_IDS, type MapPrefs } from './listV2Model';
import { WMS_BOUNDS_LONLAT, wmsDefaultOpacity, wmsMinZoom, wmsTileUrl, type WmsId } from '../../../features/map/map/wmsLayers';
import { useWmsProbeState } from './wmsState';
import { useRules } from '../../../data/loadRules';
import { ageThresholds, type AgeThresholds } from '../../../engine/age';
import type { BasemapId } from '../../../features/map/map/basemaps';
import { REDEV_GEOJSON_PATH } from '../../../domain/redevelopmentStages';
import { redevCardEl, type RedevCardProps } from './redevCard';
import { DONG_BOX, MID_LABEL, MID_ZOOM, dongBounds, dongBoxSortKey, hideFarColors, isTouchOnly, labelSortKey, midFilter } from './farZoomRules';
import { plainMapFar as MF } from '../../../copy/plainMapFar';
import { dongNameOf } from '../../../domain/dongNames';
import { openPlan } from './planOpen';
import { GOSI_FILES, gosiCardEl, gosiFeatures, type GosiCardProps } from './gosiCard';
import { zones } from '../../../config/colors';
import { plainList as L } from '../../../copy/plainList';

maplibregl.setWorkerUrl(workerUrl);

/** 기존 배경 지도 키 주소(미니 지도와 같은 값) */
const MAP_CONFIG_URL = '/api/map-config';
// DS5-0(D445): 역 반경 원(500m·1km) 레이어는 지도에 넣지 않는다 — 역까지 직선거리 계산·판정은 엔진·카드 그대로.
// DS5-1 F-4(D458): 지하철역·학교는 **점만**(원·이름 없음), 처음 켤 때 같은 출처 정적 파일을 한 번 받는다(첫 화면 요청 0).
/** DS5-3 생활 점(버스·대형마트·병원·공원)은 줌 15 이상에서만 그린다 */
export const LIFE_POINT_MINZOOM = 15;
// DS12-C C4(D602) 점 → 20px 둥근 아이콘 + 12px 굵은 글자 하나(줌 16부터 22px), 가격 글씨와 겹치면 아이콘이 숨음(글씨가 먼저)
const POINT_LAYERS: Record<'subway' | 'school' | 'bus' | 'mart' | 'hospital' | 'park', { url: string; color: string; glyph: string; minzoom?: number }> = {
  subway: { url: '/data/map/layers/stations.geojson', color: '#1f2328', glyph: '역' },
  school: { url: '/data/map/layers/schools.geojson', color: '#b45309', glyph: '학' },
  bus: { url: '/data/gangnam/life/bus.geojson', color: '#15803d', glyph: '버', minzoom: LIFE_POINT_MINZOOM },
  mart: { url: '/data/gangnam/life/mart.geojson', color: '#7c3aed', glyph: '마', minzoom: LIFE_POINT_MINZOOM },
  hospital: { url: '/data/gangnam/life/hospital.geojson', color: '#dc2626', glyph: '병', minzoom: LIFE_POINT_MINZOOM },
  park: { url: '/data/gangnam/life/park.geojson', color: '#0f766e', glyph: '공', minzoom: LIFE_POINT_MINZOOM },
};
/** DS12-C C4(D602) 아이콘 크기(px)·글자 크기, 줌 16부터 큰 크기 */
const INFRA_ICON = { px: 20, glyph: 12, bigPx: 22, bigZoom: 16 } as const;
// DS9 R1: 가까이(줌 15 이상) = 경계(색 채움·/pro 무늬·같은 색 테두리, 회색은 점선) + 같은 색 가격 글씨, 멀리 = 초록·파랑 점 + 동 유리 상자
const AREA_LAYERS = ['area-fill', 'area-hatch', 'area-line', 'area-line-gray'] as const;
/** 신호등 색 식(색 값은 /pro와 같은 상수) */
// DS10 S5: 색 기준 '건물 나이'의 4색도 같은 식(색 값은 /pro config/colors.ts ageStatus)
const COLOR_EXPR = ['match', ['get', 'color'], ...Object.entries(PIN_HEX).filter(([k]) => k !== 'gray').flat(), FIT_HEX.gray] as unknown as maplibregl.ExpressionSpecification;
/** D20 동 경계(/pro와 같은 정적 파일 — 마우스를 처음 움직일 때 한 번) */
const BJD_URL = '/data/map/base/bjd.geojson';
/** DS10 S7(D535) 3D 카메라(/pro P35 값 그대로 — 기울기 60°·방위 −20°·줌 15 아래면 15·최대 기울기 70°) + 느린 기기 기준(첫 건물 그림 3초, /pro SLOW_3D_MS) */
const VIEW_3D = { pitch: 60, bearing: -20, minZoom: 15, maxPitch: 70, slowMs: 3000 } as const;
/** 점이 고리 안에 있는지(광선 교차) */
function inRing(x: number, y: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi = 0, yi = 0] = ring[i]!;
    const [xj = 0, yj = 0] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** DS10 S5 공식 지도 3종 — 새 화면 레이어 id → /pro WMS id */
const WMS_OF: Record<(typeof WMS_LAYER_IDS)[number], WmsId> = { zoning: 'ref-zoning', district: 'ref-district', cadastral: 'ref-cadastral' };
// DS5-4 C 개발 계획(정비사업): 구역 경계 = 옅은 주황 채움 + 점선 테두리, 경계가 없으면 대표 점. 줌 14 이상에서 구역 위에 쉬운 단계 이름.
// 켤 때 한 번 받는다(첫 화면·지도 처음 요청 0). 구역 수가 적어(지금 경계 2·점 25) 줌별 단순화 도형은 만들지 않는다(D496).
const REDEV_LAYERS = ['redev-fill', 'redev-line', 'redev-pt', 'redev-lbl'] as const;
const REDEV_PICK = ['redev-fill', 'redev-pt', 'redev-lbl'] as const;
const REDEV_COLOR = '#ea580c';
const REDEV_LABEL_MINZOOM = 14;
// DS10 S6(D534) 지도 고시·사업 구역(/pro 지도와 같은 고시 도면 정합 자료 — 규제 고시 보라 점선, 사업 구역 주황 점선), 줌 15 이상 짧은 라벨, 누르면 카드
const GOSI_LAYERS = ['gosi-fill', 'gosi-line', 'gosi-lbl'] as const;
const GOSI_PICK = ['gosi-fill', 'gosi-lbl'] as const;
const GOSI_COLOR = ['match', ['get', 'kind'], 'project', zones.urbanProject.stroke, zones.districtUnit.stroke] as unknown as maplibregl.ExpressionSpecification;

const BLUE = '#0065ff';
/** 누르면 단지를 고르는 레이어(가격 글씨 · 멀리 점 · 경계 · 동 상자) */
const PICK_LAYERS = ['band-sel', 'band-lbl', 'band-lbl-mid', 'far-dot', 'area-fill', 'dong-box'] as const;
/** 단지마다 바뀌는 레이어(단지 레이어를 끄면 함께 숨김) */
const COMPLEX_LAYERS = ['band-lbl', 'band-lbl-mid', 'band-sel', 'far-dot', 'dong-box'] as const;
const RED = '#e64040';
const INK = '#111214';
const GRAY = '#6b7280';
/** 노랑 등 옅은 글씨 둘레(흰 테두리) */
const HALO = 'rgba(255,255,255,0.95)';

function styleOf(key: string | null, basemap: BasemapId = 'base'): StyleSpecification {
  const tiles = basemapTileSources(key, basemap);
  return {
    version: 8,
    sources: Object.fromEntries(tiles.map((t) => [t.id, { type: 'raster', tiles: [t.url], tileSize: 256, attribution: '© VWorld' }])),
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eeedea' } }, ...tiles.map((t) => ({ id: t.id, type: 'raster' as const, source: t.id }))],
  };
}

/** 캔버스로 그린 그림 등록(핀 `pin|글|모두|규제` · 묶음 `clu|수`, `lbl|글`은 DS5-0부터 쓰는 곳 없음) — 같은 이름은 한 번만 */
function drawImage(map: MlMap, id: string) {
  if (map.hasImage(id)) return;
  const [kind, a = '', b = '', c = ''] = id.split('|');
  const dpr = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d');
  if (!g) return;
  const font = (px: number, w = 700) => `${w} ${px * dpr}px Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;
  if (kind === 'band') {
    // DS9 R1 가격 글씨 `band|글|색|옛` — 같은 색 글씨 + 흰 둘레(상자 없음), 초록·파랑은 더 굵게, 1~3년 전 거래는 연하게
    const color = b as PinColor;
    const strong = color === 'green' || color === 'blue';
    g.font = font(strong ? 15 : 13, strong ? 800 : 700);
    const tw = Math.ceil(g.measureText(a).width);
    cv.width = tw + 8 * dpr;
    cv.height = 22 * dpr;
    g.font = font(strong ? 15 : 13, strong ? 800 : 700);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (id.split('|')[4] === '1') {
      // 규제 레이어를 켰을 때 살 때 허가가 필요한 단지 — 빨간 테두리(범례 legendReg와 같은 뜻)
      cv.width += 8 * dpr;
      cv.height += 6 * dpr;
      g.font = font(strong ? 15 : 13, strong ? 800 : 700);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const x = 1.5 * dpr;
      const y = 1.5 * dpr;
      const w = cv.width - 3 * dpr;
      const h = cv.height - 3 * dpr;
      const r = h / 2;
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fill();
      g.lineWidth = 2 * dpr;
      g.strokeStyle = RED;
      g.stroke();
    }
    g.globalAlpha = c === '1' ? 0.55 : 1;
    g.lineJoin = 'round';
    g.lineWidth = 4 * dpr;
    g.strokeStyle = HALO;
    g.strokeText(a, cv.width / 2, cv.height / 2);
    g.fillStyle = PIN_TEXT_HEX[color] ?? INK;
    g.fillText(a, cv.width / 2, cv.height / 2);
  } else if (kind === 'ico') {
    // DS12-C C4(D602) 생활·교통 아이콘 `ico|글자|색` — 큰 크기(22px)로 그리고 줌 16 미만은 icon-size로 20px
    const px = INFRA_ICON.bigPx;
    const gl = (INFRA_ICON.glyph * px) / INFRA_ICON.px;
    cv.width = (px + 2) * dpr;
    cv.height = (px + 2) * dpr;
    g.beginPath();
    g.arc(cv.width / 2, cv.height / 2, (px / 2) * dpr, 0, Math.PI * 2);
    g.fillStyle = b || INK;
    g.fill();
    g.lineWidth = 1.5 * dpr;
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.font = font(gl, 700);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText(a, cv.width / 2, cv.height / 2 + dpr / 2);
  } else if (kind === 'bandm') {
    // DS12-C C3(D601) 중간 줌 가격 글씨 `bandm|글|색` — 12px 700 + 흰 둘레 1.5px, 글씨는 단지 색(줌 15에 가까울수록 icon-size로 커짐)
    const color = b as PinColor;
    g.font = font(MID_LABEL.px, MID_LABEL.weight);
    cv.width = Math.ceil(g.measureText(a).width) + 6 * dpr;
    cv.height = 18 * dpr;
    g.font = font(MID_LABEL.px, MID_LABEL.weight);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = MID_LABEL.halo * 2 * dpr;
    g.strokeStyle = '#ffffff';
    g.strokeText(a, cv.width / 2, cv.height / 2);
    g.fillStyle = PIN_TEXT_HEX[color] ?? INK;
    g.fillText(a, cv.width / 2, cv.height / 2);
  } else if (kind === 'dbox') {
    // DS9 R1 동 유리 상자 `dbox|초록|파랑(-1 = 칸 없음)|노랑` — DS12-C C2(D599) 더 크게: 안쪽 여백 6·10px · 점 10px · 숫자 15px 700 · 흰 90% + 그림자, 0은 연하게
    const cells: [string, number][] = [
      [FIT_HEX.green, Number(a)],
      ...(Number(b) >= 0 ? ([[FIT_HEX.blue, Number(b)]] as [string, number][]) : []),
      [FIT_HEX.yellow, Number(c)],
    ];
    g.font = font(DONG_BOX.font, DONG_BOX.weight);
    const cellW = cells.map(([, n]) => (DONG_BOX.dot + 5) * dpr + Math.ceil(g.measureText(String(n)).width) + 8 * dpr);
    const h = (DONG_BOX.font + DONG_BOX.padY * 2 + 4) * dpr;
    cv.width = cellW.reduce((s, w) => s + w, 0) - 8 * dpr + DONG_BOX.padX * 2 * dpr + 6 * dpr;
    cv.height = h + 8 * dpr;
    const x0 = 3 * dpr;
    const y0 = 2 * dpr;
    const w = cv.width - 6 * dpr;
    const r = h / 2;
    const rr = () => {
      g.beginPath();
      g.moveTo(x0 + r, y0);
      g.arcTo(x0 + w, y0, x0 + w, y0 + h, r);
      g.arcTo(x0 + w, y0 + h, x0, y0 + h, r);
      g.arcTo(x0, y0 + h, x0, y0, r);
      g.arcTo(x0, y0, x0 + w, y0, r);
      g.closePath();
    };
    g.shadowColor = 'rgba(17,18,20,0.22)';
    g.shadowBlur = 6 * dpr;
    g.shadowOffsetY = 1 * dpr;
    g.fillStyle = `rgba(255,255,255,${DONG_BOX.bg})`;
    rr();
    g.fill();
    g.shadowBlur = 0;
    g.shadowOffsetY = 0;
    g.lineWidth = 1 * dpr;
    g.strokeStyle = 'rgba(17,18,20,0.08)';
    rr();
    g.stroke();
    // 캔버스 크기를 바꾸면 글꼴이 처음 값으로 돌아가 다시 정한다(DS9 때는 10px로 그려지던 것)
    g.font = font(DONG_BOX.font, DONG_BOX.weight);
    let x = x0 + DONG_BOX.padX * dpr;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    cells.forEach(([col, n], i) => {
      const zero = n === 0;
      g.globalAlpha = zero ? 0.35 : 1;
      g.fillStyle = col;
      g.beginPath();
      g.arc(x + (DONG_BOX.dot / 2) * dpr, y0 + h / 2, (DONG_BOX.dot / 2) * dpr, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = zero ? '#6b7280' : '#1f2328';
      g.fillText(String(n), x + (DONG_BOX.dot + 5) * dpr, y0 + h / 2 + dpr / 2);
      g.globalAlpha = 1;
      x += cellW[i]!;
    });
  } else {
    const label = a;
    const reg = c === '1';
    const noPrice = kind === 'lbl' ? false : label.includes('?');
    g.font = font(kind === 'lbl' ? 11 : 13, kind === 'lbl' ? 500 : 700);
    const tw = Math.ceil(g.measureText(label).width);
    const padX = (kind === 'lbl' ? 6 : 10) * dpr;
    const h = (kind === 'lbl' ? 18 : 28) * dpr;
    const tail = kind === 'pin' ? 6 * dpr : 0;
    cv.width = tw + padX * 2 + 4 * dpr;
    cv.height = h + tail + 4 * dpr;
    g.font = font(kind === 'lbl' ? 11 : 13, kind === 'lbl' ? 500 : 700);
    const x = 2 * dpr;
    const y = 2 * dpr;
    const w = cv.width - 4 * dpr;
    const r = h / 2;
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.fillStyle = kind === 'lbl' ? 'rgba(255,255,255,0.85)' : '#ffffff';
    g.shadowColor = 'rgba(17,18,20,0.18)';
    g.shadowBlur = kind === 'lbl' ? 0 : 4 * dpr;
    g.fill();
    g.shadowBlur = 0;
    g.lineWidth = (reg ? 2.5 : 1) * dpr;
    g.strokeStyle = reg ? RED : 'rgba(17,18,20,0.12)';
    g.stroke();
    if (tail) {
      g.fillStyle = INK;
      g.beginPath();
      g.arc(cv.width / 2, h + y + tail - 2 * dpr, 2 * dpr, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = noPrice ? GRAY : kind === 'lbl' ? BLUE : INK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, cv.width / 2, y + h / 2 + dpr / 2);
    void b;
  }
  const img = g.getImageData(0, 0, cv.width, cv.height);
  map.addImage(id, { width: cv.width, height: cv.height, data: img.data }, { pixelRatio: dpr });
}

/** 가격 글씨 그림 이름 식(fitMapModel bandImageId와 같은 모양) */
const bandImageExpr = (regOn: boolean) =>
  ['concat', 'band|', ['get', 'band'], '|', ['get', 'color'], '|', ['to-string', ['get', 'old']], '|', regOn ? ['to-string', ['get', 'reg']] : '0'] as unknown as maplibregl.ExpressionSpecification;
/** 멀리 점 둘레: 규제 레이어를 켰으면 허가 대상 단지는 빨강 */
const dotStrokeExpr = (regOn: boolean) => (regOn ? (['case', ['==', ['get', 'reg'], 1], RED, '#ffffff'] as unknown as maplibregl.ExpressionSpecification) : '#ffffff');
const dotStrokeWidthExpr = (regOn: boolean) => (regOn ? (['case', ['==', ['get', 'reg'], 1], 2.5, 1.5] as unknown as maplibregl.ExpressionSpecification) : 1.5);
void bandImageId;

export interface ListMapProps {
  /** DS9 R1 단지 점(남은 단지 + 빠진 단지, 색·가격대 — fitMapModel fitPinFeatures) */
  fit: { type: 'FeatureCollection'; features: FitPinFeature[] };
  /** 범례 스위치(멀리서도 안 맞는·판단 못 한 단지 보기) */
  far: FarSwitches;
  /** 범례 스위치를 바꿀 때(레이어 저장값과 같은 칸) — 없으면 스위치를 그리지 않음 */
  onFar?: (id: LayerId) => void;
  /** 대출 더해 보기를 켰는지(동 상자 파랑 칸) */
  blueOn: boolean;
  bounds: [[number, number], [number, number]];
  /** 처음 범위를 맞출 때 패널·시트가 가리는 쪽 여백 */
  padding: { top: number; bottom: number; left: number; right: number };
  /** 단지를 골라 이동할 때 여백(팝오버·아래 카드 자리를 비움) */
  focusPadding: { top: number; bottom: number; left: number; right: number };
  /** 확대·축소 버튼(모바일은 위 버튼과 겹쳐 두지 않음 — 손가락으로 확대) */
  zoomButtons: boolean;
  selected: { cx: string; lng: number; lat: number; label: string } | null;
  layers: LayerState;
  /** DS5-1 D 지도 이동 요청(동 범위 · 검색 단지) — seq가 바뀔 때 한 번 */
  flyTo?: { bounds?: [[number, number], [number, number]]; center?: [number, number]; seq: number } | null;
  onSelect: (cx: string) => void;
  onClear: () => void;
  /** 데스크톱 팝오버(고른 핀 아래) — 모바일은 null */
  popover: ReactNode;
  label: string;
  /** DS10 S5 지도 설정(색 기준·준공 연차·배경 지도·대출 더해 보기 — 이 기기에만) */
  prefs?: MapPrefs;
  onPrefs?: (p: Partial<MapPrefs>) => void;
  /** 대출을 넣었는지(대출 더해 보기 스위치를 보일지) */
  loanAvailable?: boolean;
  /** 자료 기준일(나이 규칙 기준일) */
  today?: string;
  /** DS10 보충 2(D538) 좁은 창에서 구역 카드가 열리고 닫힐 때(상세 시트 높이 조절) */
  onZoneCard?: (open: boolean) => void;
  /** DS12-C C2(D599) 동 상자를 눌러 그 동으로 들어감 — 목록을 동별 보기·그 동으로 */
  onDongBox?: (bjd: string) => void;
  /** DS10 S12(D555) 찜한 단지(점 둘레 고리) */
  watched?: ReadonlySet<string>;
  /** DS10 S12(D559) 동별 보기에서 고른 동(바깥을 옅게) · 지도를 멈췄을 때 가운데 동(목록 따라가기) */
  focusDong?: string | null;
  onCenterDong?: (code: string | null) => void;
}

export default function ListMap({ fit: fitRaw, far, onFar, blueOn, bounds, padding, focusPadding, zoomButtons, selected, layers, flyTo, onSelect, onClear, popover, label, prefs, onPrefs, loanAvailable = false, today = '', onZoneCard, onDongBox, watched, focusDong = null, onCenterDong }: ListMapProps) {
  const mode = prefs?.color ?? 'fit';
  const badge = prefs?.ageBadge ?? false;
  const basemap = prefs?.basemap ?? 'base';
  // DS10 S5 건물 나이 연한(규칙 — 확인 전 값). 색 기준을 '건물 나이'로 바꾸거나 준공 연차를 켤 때만 읽는다
  // 규칙 파일은 돈 구간 계산이 이미 받아 둔 것(같은 캐시)을 읽는다
  const rules = useRules();
  const th = useMemo<AgeThresholds | null>(() => {
    if (mode !== 'age' || rules.status !== 'ready') return null;
    const t = ageThresholds(rules.data.rules, today || rules.data.generated_at.slice(0, 10));
    return 'value' in t ? t.value : null;
  }, [mode, rules, today]);
  const fit = useMemo(() => styledPins(fitRaw, mode, badge, th), [fitRaw, mode, badge, th]);
  const boxes = dongBoxes(fit.features, blueOn);
  // DS12-C C2(D599) n = 상자 안 수 합(겹치면 큰 상자가 남음), g·b·y = 설명 줄
  const boxFc = { type: 'FeatureCollection' as const, features: boxes.map((b) => ({ type: 'Feature' as const, properties: { img: dongBoxImageId(b, blueOn), bjd: b.bjd, n: b.green + (blueOn ? b.blue : 0) + b.yellow, g: b.green, b: blueOn ? b.blue : -1, y: b.yellow }, geometry: { type: 'Point' as const, coordinates: [b.lng, b.lat] } })) };
  const box = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  /** 데스크톱 팝오버를 담는 요소(마커가 지도 위 자리를 잡고, 내용은 portal로 그림) */
  const [popEl] = useState<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const el = Object.assign(document.createElement('div'), { className: 'v2l-popover' });
    // 팝오버 안 누르기·끌기·휠이 지도로 가지 않게(지도 빈 곳 누르기로 보고 선택을 풀지 않도록)
    for (const t of ['mousedown', 'mouseup', 'click', 'dblclick', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel']) el.addEventListener(t, (e) => e.stopPropagation());
    return el;
  });
  const redevPopup = useRef<maplibregl.Popup | null>(null);
  /** DS10 S5 배경 지도 키(지도를 만들 때 받은 값)·지금 그린 배경 */
  const keyRef = useRef<string | null>(null);
  const baseShown = useRef<BasemapId>('base');
  /** D20 마우스 아래 동 이름(데스크톱만) */
  const [hoverDong, setHoverDong] = useState('');
  /** DS10 S7(D535) 3D: 켬 여부 · 느린 기기 안내 한 줄 · 그리는 쪽(누를 때 받는 map3d 묶음) */
  const [view3d, setView3d] = useState(false);
  const [note3d, setNote3d] = useState('');
  /** DS10 S12(D561) 배경 타일이 연속으로 실패했는지(한 줄 — 단지 정보는 그대로) */
  const [baseFail, setBaseFail] = useState(false);
  /** DS10 S12 늦게 받는 지도 묶음(mapExtras — 새 레이어·시설 카드·찜 고리·동 보기) */
  const ext = useRef<import('./mapExtras').ExtrasControl | null>(null);
  const [webgl2] = useState(() => {
    if (typeof document === 'undefined') return false;
    try {
      return !!document.createElement('canvas').getContext('webgl2');
    } catch {
      return false;
    }
  });
  const bld = useRef<import('./map3d').Bld3Control | null>(null);
  /** DS10 S8(D536) 미래 모습: 그리는 쪽(누를 때 받는 futureView 묶음) · 3D에서 숨길 지금 건물 */
  const future = prefs?.future ?? false;
  const fut = useRef<import('./futureView').FutureControl | null>(null);
  const hiddenRef = useRef<string[]>([]);
  /** 3D 건물 색 = 지도 점 색(색 기준이 건물 나이면 나이 색 — styledPins가 이미 입힌 값) */
  const colorById = useMemo(() => new Map(fit.features.map((f) => [f.properties.cx, PIN_HEX[f.properties.color as PinColor]] as const)), [fit]);
  const live3d = useRef({ colorById, sel: selected?.cx ?? null });
  useEffect(() => {
    live3d.current = { colorById, sel: selected?.cx ?? null };
    bld.current?.update(colorById, selected?.cx ?? null);
  }, [colorById, selected?.cx]);
  const cb = useRef({ onSelect, onClear, onZoneCard, onDongBox, padding });
  useEffect(() => {
    cb.current = { onSelect, onClear, onZoneCard, onDongBox, padding };
  }, [onSelect, onClear, onZoneCard, onDongBox, padding]);
  const fitRef = useRef(fit);
  const selRef = useRef(selected);
  useEffect(() => {
    fitRef.current = fit;
    selRef.current = selected;
  }, [fit, selected]);
  // DS12-C C2(D599) 동 상자 설명(마우스를 올리거나 손가락 첫 누름): 색 점이 무슨 뜻인지 + "누르면 이 동으로 가요"
  const legendPopup = useRef<maplibregl.Popup | null>(null);
  const legendFor = useRef<string | null>(null);
  const showLegend = (m: MlMap, f: maplibregl.MapGeoJSONFeature, touch: boolean) => {
    const p = f.properties as { bjd?: string; g?: number; b?: number; y?: number };
    const bjd = String(p.bjd ?? '');
    if (legendFor.current === bjd && legendPopup.current) return;
    legendPopup.current?.remove();
    const el = document.createElement('div');
    el.className = 'v2l-dbox-legend';
    el.setAttribute('data-testid', 'v2l-dbox-legend');
    const t = document.createElement('p');
    t.className = 'v2l-dbox-legend__t';
    t.setAttribute('data-copy', 'box-title');
    t.textContent = MF.title(dongNameOf(bjd) ?? '');
    el.append(t);
    const rows: [string, string][] = [[FIT_HEX.green, MF.green(Number(p.g ?? 0))], ...(Number(p.b ?? -1) >= 0 ? ([[FIT_HEX.blue, MF.blue(Number(p.b))]] as [string, string][]) : []), [FIT_HEX.yellow, MF.yellow(Number(p.y ?? 0))]];
    for (const [col, text] of rows) {
      const r = document.createElement('p');
      r.className = 'v2l-dbox-legend__r';
      r.setAttribute('data-copy', 'meta');
      const dot = document.createElement('i');
      dot.style.background = col;
      r.append(dot, document.createTextNode(text));
      el.append(r);
    }
    const h = document.createElement('p');
    h.className = 'v2l-dbox-legend__h';
    h.setAttribute('data-copy', 'meta');
    h.textContent = touch ? MF.hintTouch : MF.hint;
    el.append(h);
    const at = (f.geometry as unknown as { coordinates: [number, number] }).coordinates;
    legendPopup.current = new maplibregl.Popup({ className: 'v2l-zonecard', closeButton: false, closeOnClick: false, offset: 22, anchor: 'top', maxWidth: '240px' }).setLngLat(at).setDOMContent(el).addTo(m);
    legendFor.current = bjd;
  };
  /**
   * 구역 카드(고시·정비사업) 하나 열기. DS10 보충 2(D538): 좁은 창은 카드가 열린 동안 부르는 쪽이 상세 시트를 낮게 내리고(onZoneCard),
   * 지도는 누른 자리를 위쪽으로 옮겨 카드가 내려간 시트 위에 보이게. 카드를 닫으면 onZoneCard(false)로 시트 높이를 되돌린다.
   */
  const openZoneCard = (m: MlMap, content: HTMLElement, at: maplibregl.LngLat, maxWidth: string) => {
    redevPopup.current?.remove();
    const box = m.getContainer();
    const narrow = box.clientWidth < 900;
    // 카드는 늘 점 아래(자동이면 원문 쪽을 펼쳐 커질 때 위로 뒤집혀 머리 띠 밑으로 들어감). 점은 위쪽으로 옮겨 카드 자리를 둠:
    // 좁은 창 = 높이 25%(아래 28%는 낮게 내린 상세), 넓은 창 = 점이 35%보다 아래면 35%로(세로로만 — 왼쪽 상세 패널 쪽으로 밀지 않음)
    const p = new maplibregl.Popup({ className: 'v2l-zonecard', closeButton: false, closeOnClick: true, maxWidth, offset: 8, anchor: 'top' }).setLngLat(at).setDOMContent(content).addTo(m);
    redevPopup.current = p;
    p.on('close', () => {
      if (redevPopup.current !== p) return;
      redevPopup.current = null;
      if (narrow) cb.current.onZoneCard?.(false);
    });
    if (narrow) {
      cb.current.onZoneCard?.(true);
      m.easeTo({ center: at, offset: [0, -Math.round(box.clientHeight * 0.25)], duration: reduce ? 0 : 300 });
    } else {
      const dy = m.project(at).y - box.clientHeight * 0.35;
      if (dy > 0) m.panBy([0, dy], { duration: reduce ? 0 : 300 });
    }
  };
  const reduce = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // 지도 만들기(배경 키를 받은 뒤 한 번)
  useEffect(() => {
    let alive = true;
    let map: MlMap | null = null;
    fetch(MAP_CONFIG_URL)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((j: { basemap?: { key?: string | null } } | null) => {
        if (!alive || !box.current) return;
        keyRef.current = j?.basemap?.key ?? null;
        baseShown.current = basemap;
        // DS10 S12-4(D575) 출처 표시는 접힌 ⓘ(누르면 펼침 — 넓은 창에서도 같은 모양, 처음 보이는 글 절반 이하)
        map = new maplibregl.Map({ container: box.current, style: styleOf(keyRef.current, basemap), bounds, fitBoundsOptions: { padding, maxZoom: 15 }, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: reduce ? 0 : 300, attributionControl: { compact: true } });
        map.touchZoomRotate.disableRotation();
        // DS12-A(D584) 확대·축소 단추는 지도 모서리 컨트롤이 아니라 지도 단추 상자 바로 아래 칸(우리 단추 44px — 아래 JSX)
        // MapLibre 6: 이벤트(styleimagemissing)로는 그 요청에 그림을 채울 수 없어 해결 함수로 등록한다
        map.setMissingStyleImageResolver((id) => drawImage(map!, id));
        map.on('load', () => {
          const m = map!;
          // DS9 R1: 가까이 = 경계(색 채움 · /pro 무늬 · 같은 색 테두리, 회색은 무늬 없이 점선) + 같은 색 가격 글씨 / 멀리 = 초록·파랑 점 + 동 유리 상자
          ensurePatternImages(m, Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1))));
          m.addSource('area', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          const notGray = ['!=', ['get', 'color'], 'gray'] as unknown as maplibregl.FilterSpecification;
          // 무늬는 신호등 4색만(색 기준 '건물 나이'는 무늬 없이 채움·테두리)
          const hatched = ['in', ['get', 'color'], ['literal', ['green', 'blue', 'yellow', 'red']]] as unknown as maplibregl.FilterSpecification;
          // DS12-C C3(D600) 줌 13부터 경계·채움 — 15 미만에서는 빨강·회색을 그리지 않음(불투명도 0, 누르기 자리도 없음은 아래 area-fill 거르기)
          const op = (v: unknown) => hideFarColors(v) as unknown as maplibregl.ExpressionSpecification;
          m.addLayer({ id: 'area-fill', type: 'fill', source: 'area', minzoom: MID_ZOOM, paint: { 'fill-color': COLOR_EXPR, 'fill-opacity': op(['match', ['get', 'color'], 'gray', GRAY_AREA.fillOpacity, 0.12]) } });
          m.addLayer({ id: 'area-hatch', type: 'fill', source: 'area', minzoom: MID_ZOOM, filter: hatched, paint: { 'fill-pattern': ['concat', 'fit-pat-', ['get', 'color']] as unknown as maplibregl.ExpressionSpecification, 'fill-opacity': op(1) } });
          m.addLayer({ id: 'area-line', type: 'line', source: 'area', minzoom: MID_ZOOM, filter: notGray, paint: { 'line-color': COLOR_EXPR, 'line-width': AREA_LINE_WIDTH as unknown as maplibregl.ExpressionSpecification, 'line-opacity': op(0.95) } });
          m.addLayer({ id: 'area-line-gray', type: 'line', source: 'area', minzoom: NEAR_ZOOM, filter: ['==', ['get', 'color'], 'gray'], paint: { 'line-color': FIT_HEX.gray, 'line-width': AREA_LINE_WIDTH as unknown as maplibregl.ExpressionSpecification, 'line-dasharray': [...GRAY_AREA.dash] } });
          void patternImageId;
          // 다른 레이어(역·학교·생활 점·개발 계획·고른 원)가 이 자리 아래로 들어간다(이름은 예전 묶음 레이어 자리 그대로 — 보이지 않는 받침)
          m.addLayer({ id: 'clusters', type: 'background', layout: { visibility: 'none' }, paint: { 'background-opacity': 0 } });
          m.addSource('cx', { type: 'geojson', data: fit as never });
          m.addLayer({
            id: 'far-dot',
            type: 'circle',
            source: 'cx',
            // DS12-C C2(D599) 줌 13 미만은 동 상자만(점은 13~15 — 건물 나이 기준이면 상자가 없어 처음부터, 아래 효과가 범위를 바꿈)
            minzoom: mode === 'age' ? 0 : MID_ZOOM,
            maxzoom: NEAR_ZOOM,
            filter: farFilter(far, null, mode === 'age') as unknown as maplibregl.FilterSpecification,
            paint: { 'circle-radius': 5, 'circle-color': COLOR_EXPR, 'circle-stroke-color': dotStrokeExpr(layers.reg), 'circle-stroke-width': dotStrokeWidthExpr(layers.reg) },
          });
          m.addSource('dbox', { type: 'geojson', data: boxFc as never });
          // DS12-C C2(D599) 겹치면 단지 수가 많은 상자가 남음, 줌 13부터는 상자 없음
          m.addLayer({ id: 'dong-box', type: 'symbol', source: 'dbox', maxzoom: MID_ZOOM, layout: { 'icon-image': ['get', 'img'] as unknown as maplibregl.ExpressionSpecification, 'icon-allow-overlap': false, 'icon-ignore-placement': false, 'symbol-sort-key': dongBoxSortKey() as maplibregl.ExpressionSpecification } });
          // 가격 글씨: 겹치면 지도가 숨김(고른 단지는 band-sel이 늘 그림) — DS12-C C3(D601) 초록 → 파랑 → 노랑, 같은 색이면 맞는 조건 비율 높은 쪽이 남음(글씨만 숨김, 경계는 그대로)
          m.addLayer({ id: 'band-lbl', type: 'symbol', source: 'cx', minzoom: NEAR_ZOOM, filter: ['!=', ['get', 'band'], ''], layout: { 'icon-image': bandImageExpr(layers.reg), 'icon-allow-overlap': false, 'symbol-sort-key': labelSortKey() as maplibregl.ExpressionSpecification } });
          // DS12-C C3(D601) 줌 13~15 가격 글씨: 초록·파랑·노랑만 · 12px부터(줌 15에 가까울수록 커짐)
          m.addLayer({
            id: 'band-lbl-mid',
            type: 'symbol',
            source: 'cx',
            minzoom: MID_ZOOM,
            maxzoom: NEAR_ZOOM,
            filter: ['all', ['!=', ['get', 'band'], ''], midFilter()] as unknown as maplibregl.FilterSpecification,
            layout: {
              'icon-image': ['concat', 'bandm|', ['get', 'band'], '|', ['get', 'color']] as unknown as maplibregl.ExpressionSpecification,
              'icon-size': ['interpolate', ['linear'], ['zoom'], MID_ZOOM, 1, NEAR_ZOOM, 1.15] as unknown as maplibregl.ExpressionSpecification,
              'icon-allow-overlap': false,
              'symbol-sort-key': labelSortKey() as maplibregl.ExpressionSpecification,
            },
          });
          m.addLayer({ id: 'band-sel', type: 'symbol', source: 'cx', filter: ['==', ['get', 'cx'], ''], layout: { 'icon-image': bandImageExpr(layers.reg), 'icon-allow-overlap': true, 'icon-ignore-placement': true } });
          for (const [id, p] of Object.entries(POINT_LAYERS)) {
            m.addSource(`pt-${id}`, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            // DS12-C C4(D602) 아이콘(기호 층) — 단지 가격 글씨 층보다 아래라 겹치면 아이콘이 숨음(글씨 먼저), 아이콘끼리 겹쳐도 하나만
            m.addLayer(
              {
                id: `pt-${id}`,
                type: 'symbol',
                source: `pt-${id}`,
                ...(p.minzoom ? { minzoom: p.minzoom } : {}),
                layout: {
                  visibility: 'none',
                  'icon-image': `ico|${p.glyph}|${p.color}`,
                  'icon-size': ['step', ['zoom'], INFRA_ICON.px / INFRA_ICON.bigPx, INFRA_ICON.bigZoom, 1] as unknown as maplibregl.ExpressionSpecification,
                  'icon-allow-overlap': false,
                },
              },
              'clusters',
            );
          }
          m.addSource('redev', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          const isArea = ['in', ['geometry-type'], ['literal', ['Polygon', 'MultiPolygon']]] as unknown as maplibregl.FilterSpecification;
          m.addLayer({ id: 'redev-fill', type: 'fill', source: 'redev', filter: isArea, layout: { visibility: 'none' }, paint: { 'fill-color': REDEV_COLOR, 'fill-opacity': 0.14 } }, 'clusters');
          m.addLayer({ id: 'redev-line', type: 'line', source: 'redev', filter: isArea, layout: { visibility: 'none' }, paint: { 'line-color': REDEV_COLOR, 'line-width': 2, 'line-dasharray': [2, 1.5] } }, 'clusters');
          m.addLayer(
            { id: 'redev-pt', type: 'circle', source: 'redev', filter: ['==', ['geometry-type'], 'Point'], layout: { visibility: 'none' }, paint: { 'circle-radius': 6, 'circle-color': REDEV_COLOR, 'circle-opacity': 0.85, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5 } },
            'clusters',
          );
          m.addLayer(
            {
              id: 'redev-lbl',
              type: 'symbol',
              source: 'redev',
              minzoom: REDEV_LABEL_MINZOOM,
              layout: { visibility: 'none', 'icon-image': ['concat', 'lbl|', ['coalesce', ['get', 'stage'], '단계 확인 불가']] as unknown as maplibregl.ExpressionSpecification, 'icon-anchor': 'top', 'icon-offset': [0, 8], 'icon-allow-overlap': true, 'icon-ignore-placement': true },
            },
            'clusters',
          );
          // DS10 S6(D534) 고시·사업 구역(개발 계획 레이어와 함께 켜짐) — 줌 15 이상 짧은 라벨
          m.addSource('gosi', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer({ id: 'gosi-fill', type: 'fill', source: 'gosi', layout: { visibility: 'none' }, paint: { 'fill-color': GOSI_COLOR, 'fill-opacity': 0.08 } }, 'clusters');
          m.addLayer({ id: 'gosi-line', type: 'line', source: 'gosi', layout: { visibility: 'none' }, paint: { 'line-color': GOSI_COLOR, 'line-width': 2, 'line-dasharray': [2, 1.5] } }, 'clusters');
          m.addLayer(
            { id: 'gosi-lbl', type: 'symbol', source: 'gosi', minzoom: NEAR_ZOOM, layout: { visibility: 'none', 'icon-image': ['concat', 'lbl|', ['get', 'lbl']] as unknown as maplibregl.ExpressionSpecification, 'icon-allow-overlap': true, 'icon-ignore-placement': true } },
            'clusters',
          );
          m.addSource('sel', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer({ id: 'sel-ring', type: 'circle', source: 'sel', paint: { 'circle-radius': 80, 'circle-color': BLUE, 'circle-opacity': 0.12, 'circle-stroke-color': BLUE, 'circle-stroke-opacity': 0.4, 'circle-stroke-width': 1.5 } }, 'clusters');
          m.on('click', (e) => {
            // DS10 S12(D556) 시설·중개사무소 점을 누르면 늦게 받는 묶음이 카드를 연다
            if (ext.current?.onClick(e)) return;
            const hit = m.queryRenderedFeatures(e.point, { layers: [...PICK_LAYERS] })[0];
            if (hit?.layer.id !== 'dong-box') {
              legendPopup.current?.remove();
              legendFor.current = null;
            }
            const redevOn = !!m.getLayer('redev-fill') && m.getLayoutProperty('redev-fill', 'visibility') === 'visible';
            // DS10 S6: 고시·사업 구역 라벨은 단지보다 먼저(라벨을 눌렀으면 그 카드)
            const gosiHit = redevOn ? m.queryRenderedFeatures(e.point, { layers: [...GOSI_PICK] }) : [];
            const zoneUnder = redevOn && (m.queryRenderedFeatures(e.point, { layers: [...REDEV_PICK] }).length > 0 || gosiHit.length > 0);
            // DS9 R1(D527): 개발 계획 레이어를 켰으면 단지 경계 채움만 눌린 자리는 구역 카드가 먼저(가격 글씨·점을 누르면 단지)
            const f = gosiHit.some((g) => g.layer.id === 'gosi-lbl') || (hit && hit.layer.id === 'area-fill' && zoneUnder) ? undefined : hit;
            if (!f) {
              // 정비사업 구역(서울시 추진현황)이 고시 구역보다 먼저 — 고시 라벨을 직접 눌렀을 때만 고시 카드가 먼저
              const g = gosiHit.find((x) => x.layer.id === 'gosi-lbl') ?? (m.queryRenderedFeatures(e.point, { layers: [...REDEV_PICK] }).length ? undefined : gosiHit[0]);
              if (g) {
                openZoneCard(m, gosiCardEl(g.properties as GosiCardProps, () => redevPopup.current?.remove()), e.lngLat, '300px');
                return;
              }
              // DS12-C C1(D598) 단지가 아니면 개발 계획 구역·점 → 개발 계획 패널(상세·목록과 같은 패널). id가 없는 옛 파일이면 작은 카드
              const r = redevOn ? m.queryRenderedFeatures(e.point, { layers: [...REDEV_PICK] })[0] : undefined;
              if (r) {
                const pid = (r.properties as { id?: unknown } | null)?.id;
                redevPopup.current?.remove();
                if (typeof pid === 'string') openPlan(pid);
                else openZoneCard(m, redevCardEl(r.properties as RedevCardProps, () => redevPopup.current?.remove()), e.lngLat, '280px');
                return;
              }
              return cb.current.onClear();
            }
            // 동 유리 상자 → 그 동 가까이(줌 15 — 경계·가격 글씨가 보이는 줌)
            if (f.layer.id === 'dong-box') {
              // DS12-C C2(D599) 손가락 기기는 첫 누름에 설명, 같은 상자를 한 번 더 누르면 그 동으로(마우스는 올리면 설명 · 누르면 바로)
              const bjd = String(f.properties?.bjd ?? '');
              if (isTouchOnly() && legendFor.current !== bjd) {
                showLegend(m, f, true);
                return;
              }
              legendPopup.current?.remove();
              legendFor.current = null;
              const b = dongBounds(fitRef.current.features, bjd);
              if (b) m.fitBounds(b, { padding: cb.current.padding, minZoom: MID_ZOOM, maxZoom: 14.5, duration: reduce ? 0 : 500 } as never);
              else m.easeTo({ center: (f.geometry as unknown as { coordinates: [number, number] }).coordinates, zoom: 13.5, duration: reduce ? 0 : 400 });
              cb.current.onDongBox?.(bjd);
              return;
            }
            // DS12-C C3(D600) 줌 15 미만에서는 빨강·회색 경계가 안 보여 누르기도 받지 않음
            if (f.layer.id === 'area-fill' && m.getZoom() < NEAR_ZOOM && (f.properties?.color === 'red' || f.properties?.color === 'gray')) return cb.current.onClear();
            const cx = f.properties?.cx;
            if (typeof cx === 'string') cb.current.onSelect(cx);
          });
          for (const id of [...PICK_LAYERS, ...REDEV_PICK, ...GOSI_PICK]) {
            m.on('mouseenter', id, () => (m.getCanvas().style.cursor = 'pointer'));
            m.on('mouseleave', id, () => (m.getCanvas().style.cursor = ''));
          }
          // DS12-C C2(D599) 동 상자 위에 마우스를 올리면 설명, 떠나거나 줌 13 이상이면 닫음
          m.on('mousemove', 'dong-box', (ev) => {
            const hf = ev.features?.[0];
            if (hf && !isTouchOnly()) showLegend(m, hf, false);
          });
          const dropLegend = () => {
            legendPopup.current?.remove();
            legendPopup.current = null;
            legendFor.current = null;
          };
          m.on('mouseleave', 'dong-box', () => !isTouchOnly() && dropLegend());
          m.on('zoomstart', dropLegend);
          // DS10 S12(D560) 지금 줌(레이어 패널 "확대하면 보여요") · (D561) 배경 타일 연속 실패 한 줄
          setMapZoom(m.getZoom(), (z) => m.easeTo({ zoom: z, duration: reduce ? 0 : 400 }));
          m.on('zoomend', () => setMapZoom(m.getZoom()));
          const tracker = createBasemapTracker();
          m.on('error', (ev) => {
            if (isBasemapSource((ev as { sourceId?: string }).sourceId) && tracker.failure()) setBaseFail(true);
          });
          m.on('sourcedata', (ev) => {
            if (isBasemapSource(ev.sourceId) && ev.tile) tracker.success();
          });
          setReady(true);
        });
        mapRef.current = map;
        // DS5-1 화면 검사 빌드에서만(줌 11·13·16 장면 — check:dist가 운영 빌드에서 막음)
        if (import.meta.env.MODE === 'review') (window as unknown as { __propediaListMap?: unknown }).__propediaListMap = map;
      });
    return () => {
      alive = false;
      map?.remove();
      mapRef.current = null;
    };
    // 지도는 한 번만 만든다(자료·레이어는 아래 효과가 setData·visibility로 바꿈)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 단지 점·동 상자 자료(탭·조건이 바뀌면 setData만)
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    (m.getSource('cx') as GeoJSONSource).setData(fit as never);
    (m.getSource('dbox') as GeoJSONSource).setData(boxFc as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fit, blueOn, ready]);

  // 단지 경계: /pro와 같은 영역 파일을 한 번 받아(필지 경계 → 건물 윤곽, pickAreaSources) 모든 단지 도형을 색과 함께 한 소스로(줌 15 이상에서만 그림)
  const [areaGeo, setAreaGeo] = useState<ReadonlyMap<string, unknown> | null>(null);
  const hasAny = fit.features.length > 0;
  useEffect(() => {
    if (!ready || !hasAny || areaGeo) return;
    let alive = true;
    void loadAreaFiles().then(({ parcels, footprints }) => {
      if (!alive) return;
      const pick = pickAreaSources(parcels, footprints);
      const geo = new Map<string, unknown>();
      for (const f of parcels?.features ?? []) if (pick.get(f.properties.id)?.source === 'parcel') geo.set(f.properties.id, f.geometry);
      for (const f of footprints?.features ?? []) if (pick.get(f.properties.id)?.source === 'building') geo.set(f.properties.id, f.geometry);
      setAreaGeo(geo);
    });
    return () => {
      alive = false;
    };
  }, [ready, hasAny, areaGeo]);
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m || !areaGeo) return;
    const features = fit.features.flatMap((p) => {
      const g = areaGeo.get(p.properties.cx);
      return g ? [{ type: 'Feature' as const, properties: { cx: p.properties.cx, color: p.properties.color }, geometry: g }] : [];
    });
    (m.getSource('area') as GeoJSONSource).setData({ type: 'FeatureCollection', features } as never);
  }, [fit, ready, areaGeo]);

  // 멀리 보이는 점(초록·파랑 + 스위치 + 고른 단지)·고른 단지 가격 글씨
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    m.setFilter('far-dot', farFilter(far, selected?.cx ?? null, mode === 'age') as unknown as maplibregl.FilterSpecification);
    m.setFilter('band-sel', ['all', ['!=', ['get', 'band'], ''], ['==', ['get', 'cx'], selected?.cx ?? '']]);
    m.setFilter('band-lbl', selected ? ['all', ['!=', ['get', 'band'], ''], ['!=', ['get', 'cx'], selected.cx]] : ['!=', ['get', 'band'], '']);
    // DS12-C C3(D600) 중간 줌 글씨: 초록·파랑·노랑만(건물 나이 기준이면 모든 나이 색), 고른 단지는 band-sel이 그림
    const midColors = mode === 'age' ? (['literal', [...AGE_COLORS]] as const) : null;
    m.setFilter('band-lbl-mid', ['all', ['!=', ['get', 'band'], ''], midColors ? ['in', ['get', 'color'], midColors] : midFilter(), ['!=', ['get', 'cx'], selected?.cx ?? '']] as unknown as maplibregl.FilterSpecification);
    // 줌 13 미만은 동 상자만 — 건물 나이 기준이면 상자가 없어 점을 처음부터
    m.setLayerZoomRange('far-dot', mode === 'age' ? 0 : MID_ZOOM, NEAR_ZOOM);
  }, [far.farRed, far.farGray, selected?.cx, ready, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // DS10 S5 배경 지도 바꾸기(기본·회색·위성·하이브리드 — /pro와 같은 브이월드 배경, 키가 없으면 회색 바탕 그대로)
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m || baseShown.current === basemap) return;
    for (const l of m.getStyle().layers ?? []) if (l.id.startsWith('basemap-')) m.removeLayer(l.id);
    for (const id of Object.keys(m.getStyle().sources ?? {})) if (id.startsWith('basemap-')) m.removeSource(id);
    const before = (m.getStyle().layers ?? []).find((l) => l.id !== 'bg')?.id;
    for (const t of basemapTileSources(keyRef.current, basemap)) {
      m.addSource(t.id, { type: 'raster', tiles: [t.url], tileSize: 256, attribution: '© VWorld' });
      m.addLayer({ id: t.id, type: 'raster', source: t.id }, before);
    }
    baseShown.current = basemap;
  }, [basemap, ready]);

  // DS10 S5 공식 지도 3종(용도지역·지구단위계획·지적도): 켜고 시험 그림이 통과했을 때만 같은 출처 /api/wms 그림을 겹친다
  const wmsOn = WMS_LAYER_IDS.some((id) => layers[id]);
  const wms = useWmsProbeState(wmsOn);
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    for (const id of WMS_LAYER_IDS) {
      const wid = WMS_OF[id];
      const show = layers[id] && wms.state === 'ready';
      if (show && !m.getSource(wid)) {
        m.addSource(wid, { type: 'raster', tiles: [wmsTileUrl(wid, window.location.origin)], tileSize: 256, bounds: [...WMS_BOUNDS_LONLAT], minzoom: wmsMinZoom(wid) });
        m.addLayer({ id: wid, type: 'raster', source: wid, minzoom: wmsMinZoom(wid), paint: { 'raster-opacity': wmsDefaultOpacity(wid) } }, 'area-fill');
      }
      if (m.getLayer(wid)) m.setLayoutProperty(wid, 'visibility', show ? 'visible' : 'none');
    }
  }, [layers.zoning, layers.district, layers.cadastral, wms.state, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // D20 마우스 아래 동 이름(데스크톱 — 동 경계 파일은 처음 마우스를 움직일 때 한 번 받음)
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m || !zoomButtons) return;
    let polys: { name: string; rings: number[][][][] }[] | null = null;
    let loading = false;
    const onMove = (e: maplibregl.MapMouseEvent) => {
      if (!polys) {
        if (loading) return;
        loading = true;
        void fetch(BJD_URL)
          .then((r) => (r.ok ? r.json() : null))
          .then((g: { features?: { properties: { name: string }; geometry: { type: string; coordinates: number[][][][] | number[][][] } }[] } | null) => {
            polys = (g?.features ?? []).map((f) => ({ name: f.properties.name, rings: f.geometry.type === 'Polygon' ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]) }));
          })
          .catch(() => undefined);
        return;
      }
      const hit = polys.find((p) => p.rings.some((poly) => inRing(e.lngLat.lng, e.lngLat.lat, poly[0] ?? [])));
      setHoverDong(hit?.name ?? '');
    };
    const onOut = () => setHoverDong('');
    m.on('mousemove', onMove);
    m.getCanvas().addEventListener('mouseleave', onOut);
    return () => {
      m.off('mousemove', onMove);
      m.getCanvas().removeEventListener('mouseleave', onOut);
    };
  }, [ready, zoomButtons]);

  // 규제 레이어 켬/끔 → 허가 대상 단지 빨간 테두리(가격 글씨 그림 이름·멀리 점 둘레)
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    for (const id of ['band-lbl', 'band-sel']) m.setLayoutProperty(id, 'icon-image', bandImageExpr(layers.reg));
    m.setPaintProperty('far-dot', 'circle-stroke-color', dotStrokeExpr(layers.reg));
    m.setPaintProperty('far-dot', 'circle-stroke-width', dotStrokeWidthExpr(layers.reg));
  }, [layers.reg, ready]);

  // DS5-1 D 동 범위·검색 단지로 이동(요청마다 한 번)
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m || !flyTo) return;
    if (flyTo.bounds) m.fitBounds(flyTo.bounds, { padding, maxZoom: 16, duration: reduce ? 0 : 600 });
    else if (flyTo.center) m.flyTo({ center: flyTo.center, zoom: Math.max(m.getZoom(), 16), duration: reduce ? 0 : 600, padding: focusPadding });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyTo?.seq, ready]);

  // 레이어 켜고 끄기
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    const vis = layers.complex ? 'visible' : 'none';
    for (const id of COMPLEX_LAYERS) m.setLayoutProperty(id, 'visibility', vis);
    for (const id of AREA_LAYERS) m.setLayoutProperty(id, 'visibility', layers.complex && layers.area ? 'visible' : 'none');
  }, [layers.complex, layers.area, ready]);

  // 지하철역·학교 점: 켤 때 한 번 받고 그 뒤로는 보이기만 바꿈
  const loadedPts = useRef(new Set<string>());
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    for (const [id, p] of Object.entries(POINT_LAYERS)) {
      const on = layers[id as keyof typeof POINT_LAYERS];
      m.setLayoutProperty(`pt-${id}`, 'visibility', on ? 'visible' : 'none');
      if (!on || loadedPts.current.has(id)) continue;
      loadedPts.current.add(id);
      fetch(p.url)
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (g: unknown) => {
            if (g && mapRef.current) (mapRef.current.getSource(`pt-${id}`) as GeoJSONSource | undefined)?.setData(g as never);
          },
          () => loadedPts.current.delete(id),
        );
    }
  }, [layers.subway, layers.school, layers.bus, layers.mart, layers.hospital, layers.park, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // DS5-4 C 개발 계획: 켤 때 한 번 받고 그 뒤로는 보이기만 바꿈(끄면 열린 카드도 닫음)
  const redevLoaded = useRef(false);
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    for (const id of [...REDEV_LAYERS, ...GOSI_LAYERS]) m.setLayoutProperty(id, 'visibility', layers.redev ? 'visible' : 'none');
    if (!layers.redev) redevPopup.current?.remove();
    if (!layers.redev || redevLoaded.current) return;
    redevLoaded.current = true;
    // DS10 S6 고시·사업 구역도 켤 때 한 번
    void Promise.all(GOSI_FILES.map((u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null))).then((files) => {
      if (mapRef.current) (mapRef.current.getSource('gosi') as GeoJSONSource | undefined)?.setData(gosiFeatures(files) as never);
    });
    fetch(REDEV_GEOJSON_PATH)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (g: unknown) => {
          if (g && mapRef.current) (mapRef.current.getSource('redev') as GeoJSONSource | undefined)?.setData(g as never);
        },
        () => {
          redevLoaded.current = false;
        },
      );
  }, [layers.redev, ready]);

  // DS10 S7(D535) 3D 켬/끔: 켤 때 기울기 60°·방위 −20°(줌 15 아래면 15로) + 돌리기 허용, 건물 묶음은 그때 받음 / 끄면 건물을 빼고 북쪽 위로 평평하게
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    if (!view3d) {
      bld.current?.remove();
      bld.current = null;
      m.dragRotate.disable();
      m.touchPitch.disable();
      m.touchZoomRotate.disableRotation();
      if (m.getPitch() !== 0 || m.getBearing() !== 0) m.easeTo({ pitch: 0, bearing: 0, duration: reduce ? 0 : 500 });
      return;
    }
    let cancelled = false;
    m.setMaxPitch(VIEW_3D.maxPitch);
    m.dragRotate.enable();
    m.touchPitch.enable();
    m.touchZoomRotate.enableRotation();
    m.easeTo({ pitch: VIEW_3D.pitch, bearing: VIEW_3D.bearing, zoom: Math.max(m.getZoom(), VIEW_3D.minZoom), duration: reduce ? 0 : 600 });
    void import('./map3d').then((mod) => {
      if (cancelled || !mapRef.current) return;
      const { colorById: c, sel } = live3d.current;
      bld.current = mod.start3d(mapRef.current, {
        colorById: c,
        sel,
        hidden: hiddenRef.current,
        before: 'clusters',
        // 첫 건물 그림이 오래 걸리면(느린 기기) 2D로 돌아가고 한 줄 안내
        onFirstPaint: (ms) => {
          if (ms > VIEW_3D.slowMs) {
            setView3d(false);
            setNote3d(L.map3d.slow);
          }
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [view3d, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  // DS10 S8(D536) 미래 모습 켬/끔: 켤 때 묶음을 받아 미래 도형을 넣고, 3D 지금 건물 중 바뀔 건물은 숨김 / 끄면 빼고 다시 보임
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    if (!future) {
      fut.current?.remove();
      fut.current = null;
      return;
    }
    let cancelled = false;
    void import('./futureView').then((mod) => {
      if (cancelled || !mapRef.current || fut.current) return;
      fut.current = mod.startFuture(mapRef.current, {
        before: 'clusters',
        onHidden: (ids) => {
          hiddenRef.current = ids;
          bld.current?.setHidden(ids);
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [future, ready]);
  // DS10 S12 늦게 받는 지도 묶음: 점 레이어·새 레이어·찜·동 보기 중 하나라도 필요해지면 한 번 받아 시작, 그 뒤로는 상태만 넘김
  const pinsRef = useRef(fit);
  const centerCb = useRef(onCenterDong);
  useEffect(() => {
    pinsRef.current = fit;
    centerCb.current = onCenterDong;
  }, [fit, onCenterDong]);
  const needExt = ([...(Object.keys(POINT_LAYERS) as (keyof typeof POINT_LAYERS)[]), ...EXTRA_LAYER_IDS] as const).some((id) => layers[id]);
  const wantExt = needExt || (watched?.size ?? 0) > 0 || !!focusDong || !!onCenterDong;
  const [extOn, setExtOn] = useState(false);
  useEffect(() => {
    if (!ready || !wantExt || extOn) return;
    let alive = true;
    void import('./mapExtras').then((mod) => {
      if (!alive || !mapRef.current || ext.current) return;
      ext.current = mod.startExtras(mapRef.current, {
        before: 'clusters',
        reduce,
        getPins: () => pinsRef.current.features.map((f) => ({ cx: f.properties.cx, lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] })),
        onCenterDong: (c) => centerCb.current?.(c),
        getSelected: () => (selRef.current ? { name: selRef.current.label.split(' · ')[0] ?? '', lng: selRef.current.lng, lat: selRef.current.lat } : null),
      });
      setExtOn(true);
    });
    return () => {
      alive = false;
    };
  }, [ready, wantExt, extOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (extOn) ext.current?.setLayers(layers);
  }, [extOn, layers]);
  useEffect(() => {
    if (extOn) ext.current?.setWatched(watched ?? new Set());
  }, [extOn, watched, fit]);
  useEffect(() => {
    if (extOn) ext.current?.setFocusDong(focusDong);
  }, [extOn, focusDong]);
  const onView = (is3d: boolean) => {
    setNote3d('');
    setView3d(is3d);
  };
  const onNorth = () => mapRef.current?.easeTo({ bearing: 0, duration: reduce ? 0 : 400 });

  // 고른 단지: 확대 이동 · 고른 핀(DOM) · 둘레 원 · 데스크톱 팝오버
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    (m.getSource('sel') as GeoJSONSource).setData({ type: 'FeatureCollection', features: selected ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [selected.lng, selected.lat] } }] : [] });
    if (!selected) return;
    const cam = focusCamera(selected, reduce);
    // 패널·카드가 가리지 않는 칸의 가운데로(지도 padding은 바꾸지 않고 이번 이동에만)
    const pad = focusPadding;
    if (cam.duration === 0) m.jumpTo({ center: cam.center, zoom: Math.max(m.getZoom(), cam.zoom), padding: pad });
    else m.flyTo({ center: cam.center, zoom: Math.max(m.getZoom(), cam.zoom), duration: cam.duration, padding: pad });
    // DS9 R1: 고른 단지 표시 = 둘레 원 + 같은 색 가격 글씨(band-sel, 늘 그림) — 상자 핀(DOM)은 두지 않는다
    const pop = popover !== null && popEl ? new maplibregl.Marker({ element: popEl, anchor: 'top', offset: [0, 16] }).setLngLat([selected.lng, selected.lat]).addTo(m) : null;
    return () => {
      pop?.remove();
    };
    // popover 내용이 바뀌는 것만으로는 마커를 다시 만들지 않는다(portal이 그림)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.cx, ready, popover === null]);

  return (
    <div ref={box} className="v2l-map" role="region" aria-label={label} data-testid="list-map" data-map-ready={ready ? '1' : '0'} data-pins={fit.features.length} data-good={fit.features.filter((f) => f.properties.color === 'green' || f.properties.color === 'blue').length} data-boxes={boxes.length} data-areas={areaGeo ? '1' : '0'} data-view={view3d ? '3d' : '2d'} data-future={future ? '1' : '0'}>
      {popEl && popover && selected ? createPortal(popover, popEl) : null}
      <div className="v2l-mapright" data-testid="v2l-mapright">
        <FitLegend reg={!!layers.reg} far={far} blueOn={blueOn} onFar={onFar} prefs={prefs} onPrefs={onPrefs} loanAvailable={loanAvailable} ageReady={!!th} view={webgl2 ? { is3d: view3d, onView, onNorth } : undefined} future={onPrefs ? { on: future, onFuture: (on) => onPrefs({ future: on }) } : undefined} />
        {zoomButtons && (
          <div className="v2l-zoom" role="group" aria-label={MAP_ZOOM.group} data-testid="v2l-zoom">
            <button type="button" aria-label={MAP_ZOOM.in} onClick={() => mapRef.current?.zoomIn({ duration: reduce ? 0 : 250 })} data-testid="v2l-zoom-in">
              <span aria-hidden="true">+</span>
            </button>
            <button type="button" aria-label={MAP_ZOOM.out} onClick={() => mapRef.current?.zoomOut({ duration: reduce ? 0 : 250 })} data-testid="v2l-zoom-out">
              <span aria-hidden="true">−</span>
            </button>
          </div>
        )}
      </div>
      {future && (
        <p className="v2l-futurenote" data-copy="meta" data-testid="v2l-future-note">
          {L.map3d.futureNote}
        </p>
      )}
      {note3d && (
        <p className="v2l-note3d" role="status" data-copy="meta" data-testid="v2l-note3d">
          {note3d}
        </p>
      )}
      {baseFail && (
        <p className="v2l-note3d" role="status" data-copy="meta" data-testid="v2l-basemap-fail">
          {BASEMAP_NOTICE_TEXT.tile_failed}
        </p>
      )}
      {zoomButtons && hoverDong && (
        <span className="v2l-hoverdong" data-copy="meta" data-testid="v2l-hover-dong">
          {hoverDong}
        </span>
      )}
    </div>
  );
}
