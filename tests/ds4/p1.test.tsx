/**
 * DS4 P1: 예산 질문 제목 "지금 가진 돈"(D413 — 저장 칸이 대출을 뺀 현금), 직접 고르기 되돌리기 알림(3초, 되돌리기 = 직전 값),
 * 0005 마이그레이션(서버 키 권한, D414)이 all.sql에 들어 있음.
 */
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';
import { setUiForce } from '../../src/ui/uiV2';
import { plain } from '../../src/copy/plain';
import { currentIntakeView, nowIso, saveIntake } from '../../src/lib/intakeStore';
import { setIntakeField } from '../../src/domain/intakeProfile';
import { UNDO_TOAST_MS } from '../../src/app/v2/ProfileV2';

const P = plain.profile;

beforeEach(() => {
  setUiForce(null);
  clearAllState();
  useAnalysisStore.setState({ profile: null, profileHistory: [] });
  vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setUiForce('v1');
});

describe('D413 예산 질문 제목', () => {
  it('"지금 가진 돈은 / 얼마인가요?", 파랑 말 "지금 가진 돈", 설명 그대로', () => {
    expect(plain.start.q.cash.title).toEqual(['지금 가진 돈은', '얼마인가요?']);
    expect(plain.start.q.cash.titleHi).toBe('지금 가진 돈');
    expect(plain.start.q.cash.desc.startsWith('대출은 빼고 가진 돈만요.')).toBe(true);
    // DS10 S11(D540) 직접 고르기 줄 이름은 짧게 "가진 돈"(질문 제목은 그대로 "지금 가진 돈" — '쓸 수 있는 돈'이 아님은 같음)
    expect(P.rows.cash_band).toBe('가진 돈');
  });
});

describe('직접 고르기 되돌리기 알림', () => {
  it('처음 저장(이전 값 없음)은 알림 없음', () => {
    render(<RouterProvider router={createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/profile'] })} />);
    useAnalysisStore.setState({ profile: null, profileHistory: [] });
    fireEvent.click(screen.getByTestId('v2p-head-use'));
    fireEvent.click(within(screen.getByTestId('v2p-edit-use')).getByRole('button', { name: plain.start.use.live }));
    expect(screen.queryByTestId('v2p-undo-toast')).toBeNull();
  });
  it('값을 바꾸면 알림 → 되돌리기 누르면 직전 값', () => {
    saveIntake((p) => setIntakeField(p, 'use', 'live', 'user', { at: nowIso() }));
    render(<RouterProvider router={createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/profile'] })} />);
    expect(screen.queryByTestId('v2p-undo-toast')).toBeNull();
    // 새 흐름에만 있는 칸(지금 집)으로 — 같은 칸(평수 등)은 `/pro` 값도 보여 되돌리기 뒤에도 보일 수 있다
    // DS10 S11(D540) 고른 조건이 있으면 나머지 줄은 "더 고르기" 안
    fireEvent.click(screen.getByTestId('v2p-more'));
    fireEvent.click(screen.getByTestId('v2p-head-homes'));
    fireEvent.click(within(screen.getByTestId('v2p-edit-homes')).getByRole('button', { name: plain.start.homes.none }));
    expect(currentIntakeView().homes?.value).toBe('none');
    expect(screen.getByTestId('v2p-undo-toast').textContent).toContain(P.changed);
    fireEvent.click(screen.getByTestId('v2p-undo'));
    expect(currentIntakeView().homes).toBeUndefined();
    expect(currentIntakeView().use?.value).toBe('live');
    expect(screen.queryByTestId('v2p-undo-toast')).toBeNull();
  });
  it('3초 뒤 저절로 사라짐', () => {
    saveIntake((p) => setIntakeField(p, 'use', 'live', 'user', { at: nowIso() }));
    vi.useFakeTimers();
    render(<RouterProvider router={createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/profile'] })} />);
    fireEvent.click(screen.getByTestId('v2p-more'));
    fireEvent.click(screen.getByTestId('v2p-head-area_m2'));
    fireEvent.click(within(screen.getByTestId('v2p-edit-area_m2')).getByRole('button', { name: P.area['20'] }));
    expect(screen.getByTestId('v2p-undo-toast')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(UNDO_TOAST_MS + 10);
    });
    expect(screen.queryByTestId('v2p-undo-toast')).toBeNull();
  });
});

describe('D414 서버 키 권한 마이그레이션', () => {
  it('all.sql에 0005가 있고 세 표를 service_role에 줌, 공개 키 권한은 늘리지 않음', () => {
    const sql = fs.readFileSync('supabase/apply/all.sql', 'utf8');
    expect(sql).toContain('0005_service_role_grants');
    const m = fs.readFileSync('supabase/migrations/0005_service_role_grants.sql', 'utf8');
    for (const t of ['feedback', 'test_events', 'invites']) expect(m).toContain(`public.${t}`);
    expect(m).not.toMatch(/to (anon|authenticated)/);
  });
});
