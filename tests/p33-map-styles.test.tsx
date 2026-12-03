/**
 * P33 B·C 지도 레이어 색·선 모양 한 곳(src/config/mapStyles.ts): 지도 paint 값 = 상수, 범례 그림 = 같은 상수, 선 모양 3종이 서로 다름.
 */
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { gosiLink, zones } from '../src/config/colors';
import {
  GOSI_LINK_STYLE,
  LINE_DASH,
  SELECT_STYLE,
  ZONE_STYLE,
  dashPaint,
  dashPx,
  linkLabelOf,
  linkOfInclusion,
} from '../src/config/mapStyles';
import { REF_ZONE, refGeoLayers } from '../src/features/map/map/reference';
import { DEFAULT_COLORS, PANEL_LAYERS, hatchImage, linkFilter, propediaLayers } from '../src/features/map/map/layers';
import { LayerSwatch, LinkSwatch, ZoneSwatch } from '../src/features/map/panel/LayerSwatch';
import { shownMarks } from '../src/features/map/panel/mapMarksModel';

type L = { id: string; type: string; filter?: unknown; paint: Record<string, unknown>; layout?: Record<string, unknown> };
const byId = (ls: unknown[], id: string) => ls.find((l) => (l as L).id === id) as L;

describe('P33 B-1 상수 = 계획서 3-5 색', () => {
  it('세 구역 색·모양', () => {
    expect(ZONE_STYLE.urbanProject).toMatchObject({ stroke: '#eb6834', width: 2, fill: '#eb6834', fillOpacity: 0.15, shape: 'solid', hatch: null });
    expect(ZONE_STYLE.deemedZone).toMatchObject({ stroke: '#13865f', fill: '#1baf7a', fillOpacity: 0.15, shape: 'solid' });
    expect(ZONE_STYLE.deemedZone.hatch).toMatchObject({ angle: 45, color: '#13865f' });
    expect(ZONE_STYLE.districtUnit).toMatchObject({ stroke: '#6250d6', shape: 'dashed', fillOpacity: 0 });
    for (const k of Object.keys(zones) as (keyof typeof zones)[]) expect(ZONE_STYLE[k].stroke).toBe(zones[k].stroke);
  });
  it('고시 연결 선 3종: 실선·점선·가는 점선, 서로 다른 모양', () => {
    expect(GOSI_LINK_STYLE.included.shape).toBe(gosiLink.included);
    expect(GOSI_LINK_STYLE.maybe.shape).toBe(gosiLink.maybe);
    expect(GOSI_LINK_STYLE.reference.shape).toBe(gosiLink.reference);
    expect(LINE_DASH.solid).toBeNull();
    expect(LINE_DASH.dashed).not.toEqual(LINE_DASH['dotted-thin']);
    expect(GOSI_LINK_STYLE.reference.width).toBeLessThan(GOSI_LINK_STYLE.maybe.width);
    const sigs = (['included', 'maybe', 'reference'] as const).map((k) => `${GOSI_LINK_STYLE[k].width}|${dashPx(GOSI_LINK_STYLE[k].shape, GOSI_LINK_STYLE[k].width)}`);
    expect(new Set(sigs).size).toBe(3);
    expect(GOSI_LINK_STYLE.maybe.note).toBe('포함될 수 있음은 지도에서 겹쳐 본 결과라 확인이 필요해요');
  });
  it('필지 판정 → 고시 연결 선(included 포함 / likely 포함될 수 있음 / possible 참고), 화면 이름도 같은 이름', () => {
    expect(linkOfInclusion('included')).toBe('included');
    expect(linkOfInclusion('likely')).toBe('maybe');
    expect(linkOfInclusion('possible')).toBe('reference');
    expect(linkLabelOf('possible', '포함될 수 있음')).toBe('참고');
    expect(linkLabelOf('likely', '포함된 것으로 보임 (확인 필요)')).toBe('포함될 수 있음');
    expect(linkLabelOf('nearby', '주변 사업')).toBe('주변 사업');
  });
});

describe('P33 B-3 지도 paint 값 = 상수', () => {
  it('참고 레이어(도시계획사업·의제처리구역): 면·빗금·테두리', () => {
    for (const id of ['ref-seoulplan', 'ref-uije'] as const) {
      const z = ZONE_STYLE[REF_ZONE[id]];
      const ls = refGeoLayers(id);
      expect(byId(ls, `${id}-fill`).paint).toMatchObject({ 'fill-color': z.fill, 'fill-opacity': z.fillOpacity });
      const line = byId(ls, `${id}-line`).paint;
      expect(line['line-color']).toBe(z.stroke);
      expect(line['line-width']).toBe(z.width);
      expect(line['line-dasharray']).toEqual(dashPaint(z.shape));
      const hatch = byId(ls, `${id}-hatch`);
      if (z.hatch) expect(hatch.paint['fill-pattern']).toBe(z.hatch.imageId);
      else expect(hatch).toBeUndefined();
      // 투명도 슬라이더 기준값도 상수
      expect(PANEL_LAYERS[id].paint.find((p) => p.layer === `${id}-fill`)?.base).toBe(z.fillOpacity);
    }
    expect(REF_ZONE).toEqual({ 'ref-seoulplan': 'urbanProject', 'ref-uije': 'deemedZone' });
  });
  it('의제처리구역 빗금 그림은 코드로 만든다(이미지 파일 없음)', () => {
    const h = ZONE_STYLE.deemedZone.hatch!;
    const img = hatchImage(h.color, h.size, h.lineWidth, h.alpha);
    expect(img.width).toBe(h.size);
    const px = [...img.data].filter((_, i) => i % 4 === 3 && (img.data[i] ?? 0) > 0).length;
    expect(px).toBeGreaterThan(0);
    expect(px).toBeLessThan(h.size * h.size);
  });
  it('필지 선 3종(포함·포함될 수 있음·참고)의 굵기·대시 = 상수, 필터는 판정으로 나눔', () => {
    const ls = propediaLayers(DEFAULT_COLORS);
    const pairs = [
      ['propedia-parcel-line', 'included'],
      ['propedia-parcel-line-likely', 'maybe'],
      ['propedia-parcel-line-reference', 'reference'],
    ] as const;
    for (const [id, k] of pairs) {
      const l = byId(ls, id);
      expect(l.paint['line-width']).toBe(GOSI_LINK_STYLE[k].width);
      expect(l.paint['line-dasharray']).toEqual(dashPaint(GOSI_LINK_STYLE[k].shape));
      expect(l.filter).toEqual(linkFilter(k));
    }
    expect(linkFilter('reference')).toEqual(['==', ['get', 'inclusion'], 'possible']);
    expect(PANEL_LAYERS.parcels.layers).toContain('propedia-parcel-line-reference');
  });
  it('선택 강조 굵기 = SELECT_STYLE', () => {
    const ls = propediaLayers(DEFAULT_COLORS);
    for (const k of ['project', 'regulation', 'parcel']) expect(byId(ls, `propedia-${k}-selected`).paint['line-width']).toBe(SELECT_STYLE.width);
  });
});

describe('P33 C 범례 그림 = 같은 상수', () => {
  it('구역 네모: 테두리 색·굵기·대시(px = 배수 × 굵기)', () => {
    for (const k of Object.keys(ZONE_STYLE) as (keyof typeof ZONE_STYLE)[]) {
      const { container } = render(<ZoneSwatch zone={k} />);
      const svg = container.querySelector('svg')!;
      const z = ZONE_STYLE[k];
      expect(svg.getAttribute('data-stroke')).toBe(z.stroke);
      expect(svg.getAttribute('data-width')).toBe(String(z.width));
      expect(svg.getAttribute('data-dash')).toBe(dashPx(z.shape, z.width) ?? '');
      const border = svg.querySelectorAll('rect');
      const last = border[border.length - 1]!;
      expect(last.getAttribute('stroke')).toBe(z.stroke);
      expect(last.getAttribute('stroke-dasharray')).toBe(dashPx(z.shape, z.width) ?? null);
      expect(!!svg.querySelector('pattern')).toBe(!!z.hatch);
    }
  });
  it('고시 연결 선 그림 3종, 레이어 패널 칩(parcel·parcel-likely·parcel-reference)도 같은 그림', () => {
    const kinds = { included: 'parcel', maybe: 'parcel-likely', reference: 'parcel-reference' } as const;
    for (const k of Object.keys(GOSI_LINK_STYLE) as (keyof typeof GOSI_LINK_STYLE)[]) {
      const a = render(<LinkSwatch link={k} />).container.querySelector('svg')!;
      const b = render(<LayerSwatch kind={kinds[k]} />).container.querySelector('svg')!;
      for (const svg of [a, b]) {
        expect(svg.getAttribute('data-width')).toBe(String(GOSI_LINK_STYLE[k].width));
        expect(svg.getAttribute('data-dash')).toBe(dashPx(GOSI_LINK_STYLE[k].shape, GOSI_LINK_STYLE[k].width) ?? '');
      }
    }
  });
  it("'지도 위 표시'는 켜져 있고 자료가 준비된 레이어만", () => {
    const layers = { parcels: { visible: true }, 'ref-seoulplan': { visible: true }, 'ref-uije': { visible: false }, 'ref-district': { visible: true } };
    const readyAll = () => true;
    expect(shownMarks(layers, readyAll).zones.map((z) => z.zone)).toEqual(['urbanProject', 'districtUnit']);
    expect(shownMarks(layers, readyAll).links).toBe(true);
    // 지금 참고 레이어는 H-06으로 꺼져 '준비 중'(manifest pending)이라 보이지 않는다
    const readyNow = (id: string) => !id.startsWith('ref-');
    expect(shownMarks(layers, readyNow).zones).toEqual([]);
    expect(shownMarks({ parcels: { visible: false } }, readyAll).links).toBe(false);
  });
});
