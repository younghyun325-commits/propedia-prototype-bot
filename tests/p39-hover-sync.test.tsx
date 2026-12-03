/**
 * P39 E-1 목록 ↔ 지도 강조: '동별' 줄에 마우스를 올리거나 포커스하면 지도 쪽 강조 대상(appLayer.hoverDong)이 그 동,
 * 지도(동 배지·동 면)에 올리면 목록의 그 줄이 강조. 지도 쪽은 동 경계선만 진하게(MapView bjd-line paint — 채우기 없음).
 */
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DongTab } from '../src/features/map/panel/DongTab';
import { DongBadge } from '../src/features/map/map/DongBadge';
import { DashModeContext } from '../src/lib/dashMode';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { dongBadgeView } from '../src/features/map/map/dongBadges';
import { D, seedP39 } from './helpers/p39Fixture';
import { installFetch } from './helpers/smokeHarness';

beforeEach(() => {
  installFetch();
  seedP39();
});
afterEach(() => cleanup());

const wrap = () =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <DashModeContext.Provider value={true}>
          <DongTab />
        </DashModeContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );

describe('P39 E-1 목록 → 지도', () => {
  it('줄에 마우스 올림·포커스 → hoverDong, 떠나면 풀림', () => {
    wrap();
    fireEvent.mouseEnter(screen.getByTestId(`dong-row-${D.daechi}`));
    expect(useAppLayer.getState().hoverDong).toBe(D.daechi);
    fireEvent.mouseLeave(screen.getByTestId(`dong-row-${D.daechi}`));
    expect(useAppLayer.getState().hoverDong).toBeNull();
    fireEvent.focus(screen.getByTestId(`dong-enter-${D.gaepo}`));
    expect(useAppLayer.getState().hoverDong).toBe(D.gaepo);
  });
});

describe('P39 E-1 지도 → 목록', () => {
  it('지도에서 동을 가리키면(hoverDong) 그 줄 강조', () => {
    wrap();
    expect(screen.getByTestId(`dong-row-${D.yeoksam}`).dataset.hover).toBe('0');
    act(() => useAppLayer.setState({ hoverDong: D.yeoksam }));
    expect(screen.getByTestId(`dong-row-${D.yeoksam}`).dataset.hover).toBe('1');
    expect(screen.getByTestId(`dong-row-${D.gaepo}`).dataset.hover).toBe('0');
  });
  it('동 배지에 마우스를 올리면 hoverDong, 강조된 배지는 표시 클래스', () => {
    const v = dongBadgeView(D.gaepo, '개포동', { total: 3, green: 0, yellow: 2, red: 0, gray: 1 }, 'fit', true, null);
    render(<DongBadge b={v} compact={false} hovered={true} colorOf={() => '#2a7'} />);
    const b = screen.getByTestId('dong-badge');
    expect(b.className).toContain('map-dong-badge--hover');
    fireEvent.mouseEnter(b);
    expect(useAppLayer.getState().hoverDong).toBe(D.gaepo);
  });
  it('지도 쪽 강조는 동 경계선만(MapView: bjd-line 굵기·색, 채우기 없음)', () => {
    const src = fs.readFileSync('src/features/map/map/MapView.tsx', 'utf8');
    const i = src.indexOf("map.setPaintProperty('bjd-line', 'line-width'");
    expect(i).toBeGreaterThan(0);
    const block = src.slice(i - 400, i + 400);
    expect(block).toContain('hoverDong');
    expect(block).not.toContain('fill-opacity');
  });
});
