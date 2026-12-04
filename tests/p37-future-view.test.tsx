/**
 * P37 C 보기 시점 [지금 | 계획대로 지어지면]: 버튼 aria-pressed·키보드, 0건이면 숨김, URL fv=plan 우선·복원, 0건 + fv=plan → 지금,
 * 2D는 점선·라벨만, 고지 문구 늘 보임·닫기 없음, "검토 전 자료 포함" 배지.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FutureViewToggle } from '../src/features/map/map/MapControls';
import { FutureNotice } from '../src/features/map/future/Notice';
import { FUTURE_NOTICE, REVIEW_PENDING_BADGE } from '../src/features/map/future/ids';
import { futureVisibility } from '../src/features/map/future/model';
import { resolveFutureView, useMapStore } from '../src/features/map/state/useMapStore';
import { parseAppUrl, toAppSearch, defaultUrlState, mergeAppSearch } from '../src/features/map/state/url';
import { UI_PREFS_KEY, useUiPrefs } from '../src/store/uiPrefs';
import type { FutureProjectsFile } from '../src/data/future';

const FILE = { projects: [], pending: [] } as unknown as FutureProjectsFile;
const INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

beforeEach(() => {
  localStorage.clear();
  useUiPrefs.getState().reload();
  useMapStore.setState({ futureView: 'now', future: { status: 'ready', file: FILE } });
});
afterEach(cleanup);

describe('P37 C-1 버튼', () => {
  it('두 칸, aria-pressed, 누르면 바뀌고 화면 설정에 남는다', () => {
    render(<FutureViewToggle />);
    const now = screen.getByTestId('future-view-now');
    const plan = screen.getByTestId('future-view-plan');
    expect(now.textContent).toBe('지금');
    expect(plan.textContent).toBe('미래 모습'); // DS10 S8(D536) 이름 바꿈
    expect(now.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(plan);
    expect(useMapStore.getState().futureView).toBe('plan');
    expect(JSON.parse(localStorage.getItem(UI_PREFS_KEY)!).futureView).toBe('plan');
    expect(screen.getByTestId('future-view-plan').getAttribute('aria-pressed')).toBe('true');
  });
  it('←/→·Home·End로 바꾸고 포커스가 따라간다(고른 칸만 Tab 순서)', () => {
    render(<FutureViewToggle />);
    const now = screen.getByTestId('future-view-now');
    expect(now.tabIndex).toBe(0);
    expect(screen.getByTestId('future-view-plan').tabIndex).toBe(-1);
    fireEvent.keyDown(now, { key: 'ArrowRight' });
    expect(useMapStore.getState().futureView).toBe('plan');
    expect(document.activeElement).toBe(screen.getByTestId('future-view-plan'));
    fireEvent.keyDown(screen.getByTestId('future-view-plan'), { key: 'Home' });
    expect(useMapStore.getState().futureView).toBe('now');
  });
  it('그릴 미래 사업이 0건이면(또는 확인 전이면) 버튼을 숨긴다', () => {
    act(() => useMapStore.setState({ future: { status: 'none', file: FILE } }));
    const r = render(<FutureViewToggle />);
    expect(r.container.innerHTML).toBe('');
    act(() => useMapStore.setState({ future: { status: 'checking', file: null } }));
    expect(screen.queryByTestId('future-view-toggle')).toBeNull();
  });
});

describe('P37 C-3 저장·URL', () => {
  it('URL fv=plan을 읽고 쓴다(계획일 때만), 다른 키는 그대로', () => {
    expect(parseAppUrl('?fv=plan').futureView).toBe('plan');
    expect(parseAppUrl('?fv=now').futureView).toBeNull();
    expect(parseAppUrl('?fv=xx').futureView).toBeNull();
    expect(toAppSearch({ ...defaultUrlState(), futureView: 'plan' })).toBe('fv=plan');
    expect(toAppSearch(defaultUrlState())).toBe('');
    expect(mergeAppSearch('?bjd=1168010100&fv=plan', '')).toBe('?bjd=1168010100');
  });
  it('URL이 화면 설정보다 먼저, 0건이면 늘 지금', () => {
    expect(resolveFutureView('plan', 'now', 'ready')).toBe('plan');
    expect(resolveFutureView(null, 'plan', 'ready')).toBe('plan');
    expect(resolveFutureView(null, 'now', 'checking')).toBe('now');
    expect(resolveFutureView('plan', 'plan', 'none')).toBe('now');
  });
  it('0건 + fv=plan → 조용히 지금(화면 설정은 바꾸지 않음), 새로고침(resetFromUrl)에서 복원', () => {
    act(() => useMapStore.setState({ futureView: 'plan', future: { status: 'checking', file: null } }));
    act(() => useMapStore.getState().setFuture({ status: 'none', file: FILE }));
    expect(useMapStore.getState().futureView).toBe('now');
    expect(localStorage.getItem(UI_PREFS_KEY)).toBeNull();
    act(() => useMapStore.setState({ future: { status: 'ready', file: FILE } }));
    act(() => useMapStore.getState().resetFromUrl('?bjd=1168010100&fv=plan'));
    expect(useMapStore.getState().futureView).toBe('plan');
    act(() => useMapStore.getState().resetFromUrl('?bjd=1168010100'));
    expect(useMapStore.getState().futureView).toBe(useUiPrefs.getState().futureView);
  });
});

describe('P37 C-2 동작·고지', () => {
  it('2D 계획 보기 = 점선·라벨만, 지금 = 모두 숨김', () => {
    expect(futureVisibility('plan', false)).toMatchObject({ fill: false, outline: true, labels: true });
    expect(Object.values(futureVisibility('now', false)).every((x) => x === false)).toBe(true);
  });
  it('고지 문구는 늘 보이고 닫기 버튼이 없다', () => {
    render(<FutureNotice projects={[{ review: { status: '검토 끝', by: 'x', on: '2026-01-01' } }]} insets={INSETS} />);
    const n = screen.getByTestId('future-notice');
    expect(n.textContent).toContain(FUTURE_NOTICE);
    expect(FUTURE_NOTICE).toBe('계획은 바뀔 수 있어요. 정확한 내용은 원문에서 확인하세요.');
    expect(n.querySelector('button')).toBeNull();
    expect(screen.queryByTestId('future-review-badge')).toBeNull();
  });
  it('검토 전 사업이 하나라도 보이면 "검토 전 자료 포함" 배지', () => {
    render(
      <FutureNotice
        projects={[{ review: { status: '검토 끝', by: 'x', on: '2026-01-01' } }, { review: { status: '검토 전', by: null, on: null } }]}
        insets={INSETS}
      />,
    );
    expect(screen.getByTestId('future-review-badge').textContent).toBe(REVIEW_PENDING_BADGE);
  });
});
