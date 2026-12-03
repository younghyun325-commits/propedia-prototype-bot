/**
 * P40 A-2(0-C 3) 대시보드 지도 위 동 칩 줄 없음: 대시보드(DashModeContext true)에서는 동 칩 줄을 그리지 않고, 숨긴 기존 홈(지도 화면 S13)은 그대로.
 * 동을 고르는 길은 '동별' 탭 줄(키보드로 닿는 버튼)과 동 배지 두 가지.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MapScreen from '../src/features/map/MapScreen';
import { DongTab } from '../src/features/map/panel/DongTab';
import { DongBadge } from '../src/features/map/map/DongBadge';
import { DashModeContext } from '../src/lib/dashMode';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useUiPrefs } from '../src/store/uiPrefs';
import { D, DONGS, seedP39 } from './helpers/p39Fixture';
import { installFetch } from './helpers/smokeHarness';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  useMapStore.setState({ panelTab: 'dong', selected: null });
  seedP39();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const wrap = (dash: boolean, node: React.ReactNode) =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <DashModeContext.Provider value={dash}>{node}</DashModeContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );

describe('P40 A-2 동 칩 줄', () => {
  it('대시보드: 지도 위 동 칩 줄이 없다', async () => {
    wrap(true, <MapScreen initialSearch="" />);
    await act(async () => {});
    expect(screen.getByTestId('map-screen')).toBeTruthy();
    expect(screen.queryByTestId('dong-chips')).toBeNull();
  });
  it('숨긴 기존 홈(지도 화면 S13): 동 칩 줄은 그대로(동 14개 중 자료에 있는 동)', async () => {
    useAppLayer.setState({ dongs: DONGS, bjd: D.daechi });
    wrap(false, <MapScreen initialSearch="" />);
    await act(async () => {});
    const chips = screen.getByTestId('dong-chips');
    expect(chips.querySelectorAll('button').length).toBe(DONGS.length);
  });
  it('코드: 동 칩은 대시보드가 아닐 때만 그린다(조건 그대로 고정)', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src', 'features', 'map', 'MapScreen.tsx'), 'utf8');
    expect(src).toMatch(/\{!dash && \(\s*<div className="pointer-events-auto">\s*<DongChips \/>/);
  });
});

describe('P40 A-2 동 고르는 다른 길', () => {
  it("'동별' 탭 줄: 키보드로 닿는 버튼이고 누르면 그 동으로 들어간다", () => {
    wrap(true, <DongTab />);
    const row = screen.getByTestId(`dong-row-${D.gaepo}`);
    const btn = row.querySelector<HTMLButtonElement>('button')!;
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.tabIndex).not.toBe(-1);
    btn.focus();
    expect(document.activeElement).toBe(btn);
    fireEvent.click(btn);
    expect(useAppLayer.getState().bjd).toBe(D.gaepo);
  });
  it('동 배지: 누르면 그 동으로 들어간다', () => {
    wrap(true, <DongBadgeHarness />);
    fireEvent.click(screen.getByRole('button'));
    expect(useAppLayer.getState().bjd).toBe(D.daechi);
  });
});

function DongBadgeHarness() {
  return (
    <DongBadge
      b={{ code: D.daechi, name: '대치동', parts: [{ cat: 'green', n: 1 }], total: 1, aria: '대치동, 조건에 맞아요 1곳' }}
      compact={false}
      hovered={false}
      colorOf={() => '#000'}
    />
  );
}
