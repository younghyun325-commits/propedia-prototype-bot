/**
 * P38 C-1 첫 화면·주소: `/` = 지도 대시보드, 숨긴 주소 → 대시보드(쿼리·해시 유지), 옮긴 주소 → /settings/*, 안내는 한 번만,
 * VITE_LEGACY_HOME 두 모드(buildRoutes 두 번째 인자). 지도 그리기는 무거워 보낼 곳 자리에는 위치만 찍는 작은 화면을 둔다.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter, useLocation, type RouteObject } from 'react-router-dom';
import { buildRoutes } from '../src/router';
import { SCREENS } from '../src/screens';
import { SCREEN_HANDLING, hiddenRouteTarget, settingsPath, MOVED_NOTICE } from '../src/config/home';
import HiddenRedirect from '../src/components/HiddenRedirect';
import { MovedNotice } from '../src/pages/dashboard/DashboardPage';
import { useUiPrefs } from '../src/store/uiPrefs';

const allPaths = (rs: RouteObject[]): string[] => rs.flatMap((r) => [...(r.path ? [r.path] : []), ...allPaths(r.children ?? [])]);

function Where() {
  const l = useLocation();
  return (
    <p data-testid="where" data-moved={(l.state as { moved?: boolean } | null)?.moved ? '1' : '0'}>
      {`${l.pathname}${l.search}${l.hash}`}
    </p>
  );
}

/** 대시보드 모드처럼 숨긴 주소 → HiddenRedirect, 보낼 곳은 위치만 찍는다 */
function stubRoutes(): RouteObject[] {
  return [
    // A01 D268: 대시보드는 `/pro`, 설정은 `/pro/settings/:menu`
    { path: '/pro', element: <Where /> },
    { path: '/pro/settings/:menu', element: <Where /> },
    ...SCREENS.filter((s) => SCREEN_HANDLING[s.id] !== 'keep').map((s) => ({ path: s.path, element: <HiddenRedirect id={s.id} /> })),
  ];
}

beforeEach(() => {
  localStorage.clear();
  useUiPrefs.getState().reload();
});
afterEach(cleanup);

describe('P38 C-1 라우트 두 모드', () => {
  it('대시보드 모드(기본): `/`·/settings/:menu가 있고, S14~S17은 그대로, 숨긴 화면도 주소는 남아 보낸다', () => {
    const p = allPaths(buildRoutes(false, false));
    // A01 D268: `/`는 새 시작 화면, 지도 대시보드는 `/pro`, 설정은 `/pro/settings/:menu`(옛 `/settings/:menu`는 보내는 주소로 남음)
    expect(p).toContain('/');
    expect(p).toContain('/pro');
    expect(p).toContain('/pro/settings/:menu');
    expect(p).toContain('/settings/:menu');
    for (const s of SCREENS) expect(p).toContain(s.path);
    expect(SCREENS.filter((s) => SCREEN_HANDLING[s.id] === 'keep').map((s) => s.id)).toEqual(['S14', 'S15', 'S16', 'S17']);
  });
  it('되돌리기(VITE_LEGACY_HOME=1): 설정 주소 없이 P37 구조', () => {
    const p = allPaths(buildRoutes(false, true));
    expect(p).not.toContain('/settings/:menu');
    expect(p).not.toContain('/pro/settings/:menu');
    for (const s of SCREENS) expect(p).toContain(s.path);
  });
});

describe('P38 C-1 숨긴 주소 보내기(순수)', () => {
  it('대시보드로 보내는 화면은 쿼리·해시를 그대로', () => {
    expect(hiddenRouteTarget('S13', '?bjd=1168010600&sel=cx:1&v=3d', '#c=abc')).toEqual({ pathname: '/pro', search: '?bjd=1168010600&sel=cx:1&v=3d', hash: '#c=abc' });
    expect(hiddenRouteTarget('S01', '', '')).toEqual({ pathname: '/pro', search: '', hash: '' });
    expect(hiddenRouteTarget('S12', '?x=1', '')!.pathname).toBe('/pro');
  });
  it('자금 조달 S02~S09 → 조달 가능한 금액 조회, S10·S11 → 기회비용 비교(단계는 ?step)', () => {
    for (const id of ['S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09'] as const)
      expect(hiddenRouteTarget(id, '', '#monthly')).toEqual({ pathname: settingsPath('funding'), search: `?step=${id}`, hash: '#monthly' });
    expect(hiddenRouteTarget('S10', '', '')!.pathname).toBe(settingsPath('opportunity'));
    expect(hiddenRouteTarget('S11', '', '')!.search).toBe('?step=S11');
    expect(hiddenRouteTarget('S15', '', '')).toBeNull();
  });
});

describe('P38 C-1 라우터에서 보내기', () => {
  it('숨긴 지도 주소 → `/pro`(쿼리 유지, 안내 표시 state)', async () => {
    const r = createMemoryRouter(stubRoutes(), { initialEntries: ['/analyze/map?bjd=1168010600&sel=cx:abc'] });
    render(<RouterProvider router={r} />);
    const w = await screen.findByTestId('where');
    expect(w.textContent).toBe('/pro?bjd=1168010600&sel=cx:abc');
    expect(w.dataset.moved).toBe('1');
  });
  it('옮긴 계산 주소 → /pro/settings/funding?step=S03(해시 유지), 안내 없음', async () => {
    const r = createMemoryRouter(stubRoutes(), { initialEntries: ['/analyze/funding/common#monthly'] });
    render(<RouterProvider router={r} />);
    const w = await screen.findByTestId('where');
    expect(w.textContent).toBe('/pro/settings/funding?step=S03#monthly');
    expect(w.dataset.moved).toBe('0');
  });
});

describe('P38 C-1 안내는 한 번만', () => {
  it('보내져 왔을 때만 보이고 닫으면 uiPrefs에 남아 다시 안 뜬다', () => {
    const { rerender } = render(<MovedNotice moved={false} />);
    expect(screen.queryByTestId('moved-notice')).toBeNull();
    rerender(<MovedNotice moved />);
    expect(screen.getByTestId('moved-notice').textContent).toContain(MOVED_NOTICE);
    fireEvent.click(screen.getByTestId('moved-notice-close'));
    expect(useUiPrefs.getState().movedNoticeSeen).toBe(true);
    rerender(<MovedNotice moved />);
    expect(screen.queryByTestId('moved-notice')).toBeNull();
    expect(JSON.parse(localStorage.getItem('propedia-ui')!).movedNoticeSeen).toBe(true);
  });
});
