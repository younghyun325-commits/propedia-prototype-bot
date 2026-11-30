/**
 * P38 D 설정 페이지: 메뉴 4개, [← 지도로 돌아가기]가 지도 상태(주소)를 되살림, 옮긴 계산 화면(S09·S10·S11)의 숫자 = 옮기기 전(시나리오 4개, 숨은 숫자 표식 NumMark 대조),
 * [조건에 반영]은 잠긴 칸을 바꾸지 않고 알림, 대응표(보유 자산(합계)·가격 기준).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes, legacyRoutes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { PRESETS, applyPresetState, presetById, type PresetId } from '../src/dev/presets';
import { SETTINGS_MENUS } from '../src/config/home';
import { rememberDashboard } from '../src/lib/dashReturn';
import { APPLY_FIELD_MAP, APPLY_LOCKED_TEXT, applyPlan } from '../src/lib/dashCopy';
import { useAnalysisStore } from '../src/store/analysis';
import { ensureProfile, applyConditionChanges } from '../src/lib/conditionProfileStore';
import { getScreen, type ScreenId } from '../src/screens';

const dashRoutes = buildRoutes(false, false);

beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  installFetch();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const LOADING_RE = /불러오는 중|계산하는 중|불러오고 있어요/;
async function settle(scope: () => HTMLElement | null): Promise<void> {
  await waitFor(
    () => {
      const el = scope();
      expect(el).not.toBeNull();
      expect((el!.textContent ?? '').length).toBeGreaterThan(50);
      expect(el!.textContent).not.toMatch(LOADING_RE);
    },
    { timeout: 20_000, interval: 100 },
  );
  await new Promise((r) => setTimeout(r, 80));
}

/** 숨은 숫자 표식(NumMark) 목록(종류·열쇠·값) */
function marks(root: HTMLElement): string[] {
  return [...root.querySelectorAll<HTMLElement>('[data-lo]')]
    .filter((e) => e.dataset.key !== 'settings-max-purchase')
    .map((e) => `${e.dataset.testid ?? e.getAttribute('data-testid')}|${e.dataset.key}|${e.dataset.lo}|${e.dataset.hi}`)
    .sort();
}

async function legacyMarks(preset: PresetId, id: ScreenId): Promise<string[]> {
  resetAllDataCaches();
  applyPresetState(presetById(preset).build());
  const r = createMemoryRouter(legacyRoutes, { initialEntries: [getScreen(id).path] });
  render(<RouterProvider router={r} />);
  await settle(() => document.querySelector('main'));
  const m = marks(document.querySelector('main')!);
  cleanup();
  return m;
}

async function settingsMarks(preset: PresetId, id: ScreenId): Promise<string[]> {
  resetAllDataCaches();
  applyPresetState(presetById(preset).build());
  const menu = id === 'S10' || id === 'S11' ? 'opportunity' : 'funding';
  const r = createMemoryRouter(dashRoutes, { initialEntries: [`/settings/${menu}?step=${id}`] });
  render(<RouterProvider router={r} />);
  await settle(() => document.querySelector('[data-testid="settings-embedded"]'));
  const el = document.querySelector<HTMLElement>('[data-testid="settings-embedded"]')!;
  expect(el.dataset.step).toBe(id);
  const m = marks(el);
  cleanup();
  return m;
}

describe('P38 D-1 설정 구조', () => {
  it('메뉴 4개, 돌아가기 = 설정으로 오기 전 지도 주소', async () => {
    // A01 D268: 대시보드는 `/pro`, 설정은 `/pro/settings/*`
    rememberDashboard({ pathname: '/pro', search: '?bjd=1168010600&sel=cx:abc&z=16&v=3d', hash: '' });
    const r = createMemoryRouter(dashRoutes, { initialEntries: ['/pro/settings/display'] });
    render(<RouterProvider router={r} />);
    const menu = await screen.findByTestId('settings-menu');
    expect(within(menu).getAllByRole('link').map((a) => a.textContent)).toEqual(SETTINGS_MENUS.map((m) => m.label));
    expect(screen.getByTestId('settings-back').getAttribute('href')).toBe('/pro?bjd=1168010600&sel=cx:abc&z=16&v=3d');
    expect(screen.getByTestId('settings-color-age')).toBeTruthy();
    fireEvent.click(screen.getByTestId('settings-color-age'));
    expect(screen.getByTestId('settings-color-age').getAttribute('aria-pressed')).toBe('true');
  });
  it('/settings 모르는 메뉴 → 조달 가능한 금액 조회', async () => {
    const r = createMemoryRouter(dashRoutes, { initialEntries: ['/settings/nope'] });
    render(<RouterProvider router={r} />);
    // 옛 주소 `/settings/nope` → `/pro/settings/nope` → 모르는 메뉴라 `/pro/settings/funding`
    await waitFor(() => expect(r.state.location.pathname).toBe('/pro/settings/funding'));
  });
});

describe('P38 D-2 옮긴 계산 화면 숫자 = 옮기기 전(시나리오 4개)', () => {
  for (const p of PRESETS) {
    it(`${p.id}: S09·S10·S11 숨은 숫자 표식이 같다`, async () => {
      for (const id of ['S09', 'S10', 'S11'] as const) {
        const before = await legacyMarks(p.id, id);
        const after = await settingsMarks(p.id, id);
        expect(after, `${p.id} ${id}`).toEqual(before);
      }
    }, 120_000);
  }
});

describe('P38 D-3 [조건에 반영]', () => {
  it('대응표 = 보유 자산(합계)·가격 기준, 잠긴 칸은 빼고 이름만', () => {
    expect(APPLY_FIELD_MAP.map((x) => x.key)).toEqual(['funding.totalAssetsMan', 'price.limit']);
    const plan = applyPlan({ 'funding.totalAssetsMan': 120000, 'price.limit': 161200 }, (k) => k === 'price.limit');
    expect(plan.changes).toEqual([{ key: 'funding.totalAssetsMan', value: 120000, source: 'derived', basis: '조달 가능한 금액 조회 결과' }]);
    expect(plan.lockedKeys).toEqual(['price.limit']);
    expect(applyPlan({ 'funding.totalAssetsMan': null, 'price.limit': 0 }, () => false).changes).toEqual([]);
  });
  it('화면: 잠긴 칸은 바꾸지 않고 "잠겨 있어 바꾸지 않았어요"', async () => {
    applyPresetState(presetById('baseline').build());
    ensureProfile();
    applyConditionChanges([{ key: 'price.limit', value: 100000, source: 'user' }], 'chip');
    expect(useAnalysisStore.getState().conditionProfile!.fields['price.limit']!.locked).toBe(true);
    const r = createMemoryRouter(dashRoutes, { initialEntries: ['/settings/funding'] });
    render(<RouterProvider router={r} />);
    await waitFor(() => expect(screen.getByTestId('settings-stat-max-value').textContent).not.toBe('—'), { timeout: 20_000 });
    fireEvent.click(screen.getByTestId('settings-apply'));
    expect(screen.getByTestId('settings-apply-notice').textContent).toContain(APPLY_LOCKED_TEXT);
    expect(useAnalysisStore.getState().conditionProfile!.fields['price.limit']!.value).toBe(100000);
    expect(useAnalysisStore.getState().regions.limitOverrideMan).toBe(100000);
  });
});
