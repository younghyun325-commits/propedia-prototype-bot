/**
 * P63-2b 결정 B 모바일(창 900px 미만):
 *  - 900px 이상 모양은 그대로 — 바뀐 요소의 클래스에서 `max-[899px]:`·`min-[900px]:` 변형을 빼면 옛 클래스와 같고, 셸의 최소 폭은 900px 이상에서만
 *  - 좁은 창의 대시보드 지도 버튼은 맨 위 한 줄(지금/계획 · 2D/3D · 배경 지도), 색 기준 줄은 그 아래(NARROW_CTRL_ROW_H)
 *  - 넓은 창(matchMedia 없음·안 맞음)은 P38 세로 패널 그대로
 * 실제 폭별 가로 스크롤 0과 핵심 동작은 화면 검사 REVIEW_ONLY=p632b(docs/review/MOBILE_P63_2B.md).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MapControls } from '../src/features/map/map/MapControls';
import { NARROW_CTRL_ROW_H, NARROW_WINDOW_QUERY } from '../src/features/map/map/narrowWindow';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import type { FutureProjectsFile } from '../src/data/future';
import DashTopBar from '../src/components/DashTopBar';

const NARROW_TOKEN = /^(max-\[899px\]|min-\[900px\]):/;
const wide = (cls: string) => cls.split(/\s+/).filter((t) => t && !NARROW_TOKEN.test(t)).join(' ');

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q === NARROW_WINDOW_QUERY ? matches : false,
    media: q,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function renderControls() {
  return render(
    <DashModeContext.Provider value={true}>
      <MapControls insets={{ top: 60, bottom: 8, left: 12, right: 12 }} basemapNotice="no_key" onDismissBasemapNotice={() => undefined} />
    </DashModeContext.Provider>,
  );
}

beforeEach(() => {
  useMapStore.setState({ future: { status: 'ready', file: { projects: [] } as unknown as FutureProjectsFile }, buildings: { status: 'none' } as never, webgl2: true, basemap: 'base' as never });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P63-2b 900px 이상은 그대로', () => {
  it('상단 바: 좁은 창 변형을 빼면 옛 클래스', () => {
    stubMatchMedia(false);
    render(
      <MemoryRouter>
        <DashTopBar />
      </MemoryRouter>,
    );
    expect(wide(screen.getByTestId('dash-topbar').className)).toBe('@container relative z-30 flex h-topbar shrink-0 items-center gap-2 border-b border-border bg-white px-4');
    expect(wide(screen.getByTestId('dash-logo').className)).toBe('shrink-0 text-base font-bold text-brand-indigo');
    expect(wide(screen.getByTestId('dash-search').className)).toBe('inline-flex shrink-0 items-center gap-1.5 rounded-control border border-border px-2.5 py-1 text-xs text-ink-muted hover:bg-surface');
    expect(wide(screen.getByTestId('dash-topbar-right').className)).toBe('flex min-w-0 flex-1 items-center justify-end gap-2');
    expect(wide(screen.getByTestId('dash-settings').className)).toBe('inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-ink-muted hover:bg-surface');
  });
  it('넓은 창의 지도 버튼은 P38 세로 패널(map-controls-panel), 좁은 창 줄 없음', () => {
    stubMatchMedia(false);
    renderControls();
    expect(screen.getByTestId('map-controls-panel')).toBeTruthy();
    expect(screen.getByTestId('map-controls').dataset.compact).toBeUndefined();
    expect(wide(screen.getByTestId('view-2d').className)).toBe('flex h-7 items-center rounded-control px-2.5 map-chip-on font-semibold');
    expect(wide(screen.getByTestId('future-view-now').className)).toBe('flex h-7 items-center whitespace-nowrap rounded-control px-2.5 map-chip-on font-semibold');
  });
  it('matchMedia가 없는 환경(서버·옛 브라우저)은 넓은 창으로 본다', () => {
    renderControls();
    expect(screen.getByTestId('map-controls-panel')).toBeTruthy();
  });
});

describe('P63-2b 900px 미만', () => {
  it('지도 버튼은 맨 위 한 줄(지금/계획 → 2D/3D → 배경 지도), 줄만 가로로 밀림, 44px 칸 변형', () => {
    stubMatchMedia(true);
    renderControls();
    const root = screen.getByTestId('map-controls');
    expect(root.dataset.compact).toBe('1');
    expect(screen.queryByTestId('map-controls-panel')).toBeNull();
    const row = screen.getByTestId('view-row');
    expect(row.className).toMatch(/overflow-x-auto/);
    expect(row.className).not.toMatch(/flex-col/);
    expect(row.dataset.textBudget).toBe('map-controls');
    const order = Array.from(row.children).map((c) => c.getAttribute('data-testid'));
    expect(order).toEqual(['future-view-toggle', 'view-toggle-wrap', 'basemap-switch']);
    for (const id of ['view-2d', 'view-3d', 'future-view-plan']) expect(screen.getByTestId(id).className).toMatch(/max-\[899px\]:min-h-11/);
    // 안내 상자는 색 기준 줄 아래(같은 왼쪽 위 칩과 겹치지 않게)
    const notice = screen.getByTestId('basemap-missing');
    expect(row.contains(notice)).toBe(false);
  });
  it('색 기준 줄을 내리는 높이 = 44px 칸 + 안쪽 여백', () => {
    expect(NARROW_CTRL_ROW_H).toBeGreaterThanOrEqual(44 + 8);
  });
});
