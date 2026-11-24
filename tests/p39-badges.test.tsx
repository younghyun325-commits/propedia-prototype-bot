/**
 * P39 F-1·F-2 동 배지: 줌 14 기준 전환(구 전체만, 동 범위·옛 흐름은 배지 없음), 자리 = 동 도형 안쪽 대표점(14개 동 모두 안),
 * 크기 고정(숫자와 무관 — CSS 고정 폭, 많고 적음을 크기·색 진하기로 나타내지 않음), button + aria-label, 누르면 동 들어가기,
 * 조건이 없으면 "단지 n", 겹치면 겹친 배지만 숫자만.
 */
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DongBadge } from '../src/features/map/map/DongBadge';
import { DONG_BADGE_MAX_ZOOM, badgeModeOn, dongBadgeView, placeDongBadges } from '../src/features/map/map/dongBadges';
import { labelPoint } from '../src/features/map/map/geo';
import { selectDongCounts } from '../src/domain/dongCounts';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { DASH } from '../src/config/dash';
import { D, FIT, seedP39 } from './helpers/p39Fixture';

beforeEach(() => seedP39());
afterEach(() => cleanup());

const COUNTS = () => selectDongCounts({ fit: FIT, ages: {}, mode: 'fit', dongs: [D.yeoksam, D.gaepo, D.daechi] });

describe('P39 F-2 줌 14 기준 전환', () => {
  it('구 전체 + 줌 14 미만만 배지, 14 이상은 핀, 동 범위·옛 흐름은 배지 없음', () => {
    expect(DONG_BADGE_MAX_ZOOM).toBe(14);
    expect(badgeModeOn(true, null, 13.99)).toBe(true);
    expect(badgeModeOn(true, null, 14)).toBe(false);
    expect(badgeModeOn(true, D.yeoksam, 12)).toBe(false);
    expect(badgeModeOn(false, null, 12)).toBe(false);
  });
});

describe('P39 F-1 자리: 동 도형 안쪽 대표점', () => {
  it('14개 동 모두 대표점이 도형 안(무게중심이 밖으로 나가는 동도)', () => {
    type Ring = [number, number][];
    const fc = JSON.parse(fs.readFileSync('public/data/map/base/bjd.geojson', 'utf8')) as {
      features: { properties: { name: string }; geometry: { type: 'MultiPolygon' | 'Polygon'; coordinates: unknown } }[];
    };
    const inRing = (p: [number, number], r: Ring) => {
      let inside = false;
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [xi, yi] = r[i]!;
        const [xj, yj] = r[j]!;
        if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };
    expect(fc.features).toHaveLength(14);
    for (const f of fc.features) {
      const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as Ring[][];
      const p = labelPoint(f.geometry as never);
      expect(polys.some((poly) => inRing(p, poly[0]!) && !poly.slice(1).some((h) => inRing(p, h))), f.properties.name).toBe(true);
    }
  });
});

describe('P39 F-1 내용·접근성', () => {
  it('조건이 있으면 이름 + 초록 n · 노랑 n, aria-label에 이름과 수', () => {
    const v = dongBadgeView(D.yeoksam, '역삼동', COUNTS().byDong[D.yeoksam], 'fit', true, null);
    expect(v.parts).toEqual([
      { cat: 'green', n: 9 },
      { cat: 'yellow', n: 1 },
    ]);
    // P46: 파랑은 0이면 배지에서 뺀다, 초록 이름은 '내 돈으로 맞아요'
    expect(v.aria).toBe('역삼동, 내 돈으로 맞아요 9곳, 확인이 필요해요 1곳');
  });
  it('조건이 없으면 "단지 n"', () => {
    const v = dongBadgeView(D.yeoksam, '역삼동', COUNTS().byDong[D.yeoksam], 'fit', false, null);
    expect(v.parts).toEqual([]);
    expect(v.aria).toBe('역삼동, 단지 11곳');
    render(<DongBadge b={v} compact={false} hovered={false} colorOf={() => 'red'} />);
    expect(screen.getByTestId('dong-badge').textContent).toBe('역삼동단지 11');
  });
  it('button + aria-label, 누르면 동 들어가기', () => {
    const v = dongBadgeView(D.gaepo, '개포동', COUNTS().byDong[D.gaepo], 'fit', true, null);
    render(<DongBadge b={v} compact={false} hovered={false} colorOf={() => '#2a7'} />);
    const b = screen.getByRole('button', { name: '개포동, 내 돈으로 맞아요 0곳, 확인이 필요해요 2곳' });
    fireEvent.click(b);
    expect(useAppLayer.getState().bjd).toBe(D.gaepo);
  });
});

describe('P39 F-1 크기 고정·겹침', () => {
  it('배지 크기는 CSS 고정(숫자와 무관), 크기·투명도를 수에 묶지 않음', () => {
    const css = fs.readFileSync('src/features/map/map.css', 'utf8');
    const rule = css.slice(css.indexOf('.map-scope .map-dong-badge {'), css.indexOf('}', css.indexOf('.map-scope .map-dong-badge {')));
    expect(rule).toContain(`width: calc(${DASH.badge.w}px * var(--font-scale, 1))`);
    expect(rule).toContain(`height: calc(${DASH.badge.h}px * var(--font-scale, 1))`);
    const v = dongBadgeView(D.yeoksam, '역삼동', COUNTS().byDong[D.yeoksam], 'fit', true, null);
    render(<DongBadge b={v} compact={false} hovered={false} colorOf={() => '#2a7'} />);
    const el = screen.getByTestId('dong-badge');
    expect(el.getAttribute('style')).toBeNull();
  });
  it('겹친 배지만 숫자만, 숫자만으로도 겹치면 알림', () => {
    const w = DASH.badge.w;
    const h = DASH.badge.h;
    const r = placeDongBadges(
      [
        { code: 'a', x: 0, y: 0, w, h },
        { code: 'b', x: w - 10, y: 0, w, h },
        { code: 'c', x: 500, y: 500, w, h },
      ],
      DASH.badge.compactW,
    );
    expect([...r.compact].sort()).toEqual(['a', 'b']);
    expect(r.overlaps).toEqual([]);
    const r2 = placeDongBadges(
      [
        { code: 'a', x: 0, y: 0, w, h },
        { code: 'b', x: 5, y: 0, w, h },
      ],
      DASH.badge.compactW,
    );
    expect(r2.overlaps).toEqual([['a', 'b']]);
  });
});
