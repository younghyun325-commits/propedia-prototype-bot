/**
 * P41 C-3(D68) 조건 링크 미리보기·적용: 머리 문구 두 가지, StatTile(새로 채움·바뀜·그대로 둠), [빈 칸만 채우기]는 내가 고른 값을 안 바꿈,
 * [링크 조건으로 바꾸기]는 링크 값으로(링크에 없는 항목은 그대로), 10초 [되돌리기], `#c=`는 적용·그만두기 뒤 replace로 지움,
 * 못 읽는 링크는 안내 한 줄 + 지금 조건 그대로, 링크로 들어오면 첫 방문 팝업을 그 위에 띄우지 않음, 7줄 넘으면 [더 보기].
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../src/proLazyScreens', async (orig) => {
  const real = await orig<typeof import('../src/proLazyScreens')>();
  return { ...real, SCREEN_COMPONENTS: { ...real.SCREEN_COMPONENTS, S13: { ...real.SCREEN_COMPONENTS.S13, Component: () => <div data-testid="map-stub" /> } } };
});

import DashboardPage from '../src/pages/dashboard/DashboardPage';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { resetConditionUi, useConditionUi } from '../src/lib/conditionUiStore';
import { ensureProfile, setCondition } from '../src/lib/conditionProfileStore';
import { conditionLinkUrl, encodeLink, LINKABLE_KEYS, type LinkEntry } from '../src/domain/conditionLink';
import { LINK_COPY, LINK_PREVIEW_ROWS } from '../src/lib/conditionCopy';
import { LINK_UNDO_MS } from '../src/lib/linkApply';
import { installFetch } from './helpers/smokeHarness';

const ORIGIN = 'http://localhost:3000';
const setHash = (entries: Record<string, LinkEntry> | string) =>
  window.history.replaceState(null, '', typeof entries === 'string' ? `/${entries}` : `/#c=${encodeLink(entries)}`);

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  useUiPrefs.getState().setFirstVisitDismissed(true);
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  vi.useRealTimers();
  act(() => resetConditionUi());
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const renderOverlays = () =>
  render(
    <MemoryRouter>
      <ConditionOverlays />
    </MemoryRouter>,
  );
const preview = () => screen.findByTestId('link-preview', {}, { timeout: 10_000 });

/** 내가 고른 활용 방식(잠김) + AI가 채운 평형대 */
function seed() {
  setCondition('listing.use', 'live', 'user');
  setCondition('regions.band', ['30'], 'llm');
  setCondition('conditions.dongs', ['1168010600'], 'user');
}
const LINK3: Record<string, LinkEntry> = {
  'listing.use': { value: 'jeonse', s: 'llm' },
  'regions.band': { value: ['20'], s: 'said' },
  'conditions.moveIn': { value: 'within_3m', s: 'llm' },
};

describe('P41 C-3 머리 문구', () => {
  it('AI가 채움·내가 말함이 있으면 "AI가 만든 조건 링크예요"', async () => {
    setHash(LINK3);
    renderOverlays();
    await preview();
    expect(screen.getByTestId('link-preview-title').textContent).toBe(LINK_COPY.aiTitle);
    expect(screen.getByTestId('link-preview').getAttribute('role')).toBe('dialog');
  });
  it('내가 고름만 있으면 "공유받은 조건 링크예요"', async () => {
    setHash({ 'listing.use': { value: 'wolse', s: 'user' } });
    renderOverlays();
    await preview();
    expect(screen.getByTestId('link-preview-title').textContent).toBe(LINK_COPY.sharedTitle);
  });
});

describe('P41 C-3 숫자와 적용', () => {
  it('StatTile 새로 채움 1 · 바뀜 1 · 그대로 둠 1(내가 고른 값이라), 목록 = 이름 · 지금 → 링크 · 출처', async () => {
    seed();
    setHash(LINK3);
    renderOverlays();
    await preview();
    expect(screen.getByTestId('link-stat-new-value').textContent).toBe('1');
    expect(screen.getByTestId('link-stat-changed-value').textContent).toBe('1');
    expect(screen.getByTestId('link-stat-kept-value').textContent).toBe('1');
    expect(screen.getByTestId('link-stat-kept').textContent).toContain(LINK_COPY.keptWhy);
    const rows = screen.getAllByTestId('link-preview-row');
    expect(rows.map((r) => [r.dataset.key, r.dataset.outcome])).toEqual([
      ['listing.use', 'kept'],
      ['conditions.moveIn', 'new'],
      ['regions.band', 'changed'],
    ]);
    expect(rows[2]!.textContent).toContain('30평대');
    expect(rows[2]!.textContent).toContain('20평대');
  });
  it('[빈 칸만 채우기]: 내가 고른 값은 그대로, 링크에 없는 항목도 그대로, #c= 지움, 10초 [되돌리기]', async () => {
    seed();
    setHash(LINK3);
    renderOverlays();
    await preview();
    fireEvent.click(screen.getByTestId('link-fill'));
    const p = ensureProfile();
    expect(p.fields['listing.use']).toMatchObject({ value: 'live', source: 'user', locked: true });
    expect(p.fields['regions.band']).toMatchObject({ value: ['20'], source: 'said' });
    expect(p.fields['conditions.moveIn']).toMatchObject({ value: 'within_3m', source: 'llm' });
    expect(p.fields['conditions.dongs']).toMatchObject({ value: ['1168010600'], source: 'user' });
    expect(window.location.hash).toBe('');
    await waitFor(() => expect(screen.queryByTestId('link-preview')).toBeNull());
    expect(screen.getByTestId('link-undo-notice')).toBeTruthy();
    fireEvent.click(screen.getByTestId('link-undo'));
    expect(ensureProfile().fields['regions.band']).toMatchObject({ value: ['30'], source: 'llm' });
    expect(ensureProfile().fields['conditions.moveIn']?.value ?? null).toBeNull();
  });
  it('10초가 지나면 [되돌리기]가 사라진다', async () => {
    setHash(LINK3);
    renderOverlays();
    await preview();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(screen.getByTestId('link-fill'));
    expect(screen.getByTestId('link-undo')).toBeTruthy();
    act(() => vi.advanceTimersByTime(LINK_UNDO_MS + 10));
    expect(screen.queryByTestId('link-undo-notice')).toBeNull();
  });
  it('[링크 조건으로 바꾸기]: 내가 고른 값도 링크 값으로(내가 고름), 링크에 없는 항목은 그대로', async () => {
    seed();
    setHash(LINK3);
    renderOverlays();
    await preview();
    fireEvent.click(screen.getByTestId('link-replace'));
    const p = ensureProfile();
    expect(p.fields['listing.use']).toMatchObject({ value: 'jeonse', source: 'user' });
    expect(p.fields['regions.band']).toMatchObject({ value: ['20'], source: 'said' });
    expect(p.fields['conditions.dongs']).toMatchObject({ value: ['1168010600'] });
    expect(useAnalysisStore.getState().listing.use).toBe('jeonse');
    expect(window.location.hash).toBe('');
  });
  it('[그만두기]: 아무것도 바꾸지 않고 #c= 지움(replace — 기록이 늘지 않음)', async () => {
    seed();
    setHash(LINK3);
    const len = window.history.length;
    renderOverlays();
    await preview();
    fireEvent.click(screen.getByTestId('link-cancel'));
    expect(ensureProfile().fields['regions.band']).toMatchObject({ value: ['30'], source: 'llm' });
    expect(window.location.hash).toBe('');
    expect(window.history.length).toBe(len);
  });
});

describe('P41 C-3 못 읽는 링크·첫 방문', () => {
  it('"링크를 읽지 못했어요" 안내 한 줄, 미리보기 없음, 지금 조건 그대로, 주소에서 지움', async () => {
    seed();
    const before = JSON.stringify(ensureProfile().fields);
    setHash('#c=2.@@@@');
    renderOverlays();
    expect((await screen.findByTestId('link-undo-notice')).textContent).toContain(LINK_COPY.bad);
    expect(screen.queryByTestId('link-preview')).toBeNull();
    expect(screen.queryByTestId('link-undo')).toBeNull();
    expect(JSON.stringify(ensureProfile().fields)).toBe(before);
    expect(window.location.hash).toBe('');
  });
  it('조건 링크로 들어오면 첫 방문 팝업 대신 미리보기', async () => {
    useUiPrefs.getState().setFirstVisitDismissed(false);
    setHash(LINK3);
    render(
      <MemoryRouter>
        <DashboardPage />
        <ConditionOverlays />
      </MemoryRouter>,
    );
    await preview();
    await act(async () => {});
    expect(screen.queryByTestId('question-popup')).toBeNull();
    expect(useConditionUi.getState().popup).toBeNull();
  });
  it('적용 뒤 판정에 필요한 빈 칸이 남으면 빈 칸 팝업(붙여넣기 뒤와 같은 조건)', async () => {
    setHash(LINK3);
    renderOverlays();
    await preview();
    fireEvent.click(screen.getByTestId('link-fill'));
    const pop = await screen.findByTestId('question-popup', {}, { timeout: 10_000 });
    expect(pop.dataset.reason).toBe('paste');
  });
});

describe('P41 C-3 목록 길이', () => {
  it(`${LINK_PREVIEW_ROWS}줄 넘으면 [더 보기]`, async () => {
    const many = Object.fromEntries(LINKABLE_KEYS.filter((k) => k.startsWith('pref.')).slice(0, 10).map((k) => [k, { value: { selected: true, level: 'must' }, s: 'llm' } as LinkEntry]));
    window.history.replaceState(null, '', conditionLinkUrl(ORIGIN, many).replace(ORIGIN, ''));
    renderOverlays();
    await preview();
    expect(screen.getAllByTestId('link-preview-row')).toHaveLength(LINK_PREVIEW_ROWS);
    fireEvent.click(screen.getByTestId('link-preview-more'));
    await waitFor(() => expect(screen.getAllByTestId('link-preview-row')).toHaveLength(10));
  });
});
