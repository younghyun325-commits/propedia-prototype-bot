/**
 * P41 F 설정 '내 AI 연결'(/settings/ai): 메뉴 한 줄, MCP 주소(VITE_PUBLIC_ORIGIN → 없으면 지금 창의 origin) + /api/mcp + [복사],
 * 읽기 전용 두 줄, 접힌 "AI 앱별 연결 방법"은 앱 이름과 일반 문장만(메뉴 이름·단계 없음), MCP가 없는 AI는 [내 AI로 채우기].
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SettingsPage from '../src/pages/settings/SettingsPage';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { SETTINGS_MENUS } from '../src/config/home';
import { AI_CONNECT_COPY } from '../src/lib/conditionCopy';
import { mcpUrl } from '../src/lib/mcpUrl';
import { MCP_PATH } from '../src/config/publicOrigin';
import { resetConditionUi } from '../src/lib/conditionUiStore';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { budgetProblems, measureTextBudget } from '../scripts/review/text-budget';
import { installFetch } from './helpers/smokeHarness';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  useUiPrefs.getState().setFirstVisitDismissed(true);
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => undefined) }, configurable: true });
});
afterEach(() => {
  act(() => resetConditionUi());
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const renderAi = () =>
  render(
    <MemoryRouter initialEntries={['/settings/ai']}>
      <Routes>
        <Route path="/settings/:menu" element={<SettingsPage />} />
      </Routes>
      <ConditionOverlays />
    </MemoryRouter>,
  );

describe('P41 F 설정 내 AI 연결', () => {
  it('설정 메뉴에 한 줄', () => {
    expect(SETTINGS_MENUS.map((m) => m.key)).toContain('ai');
    expect(SETTINGS_MENUS.find((m) => m.key === 'ai')!.label).toBe(AI_CONNECT_COPY.menu);
  });
  it('MCP 주소 = VITE_PUBLIC_ORIGIN 또는 지금 창 origin + /api/mcp, [복사]는 클립보드만', async () => {
    expect(mcpUrl('https://prod.example/', 'http://localhost')).toBe('https://prod.example/api/mcp');
    expect(mcpUrl(undefined, 'http://localhost:4180')).toBe('http://localhost:4180/api/mcp');
    expect(MCP_PATH).toBe('/api/mcp');
    renderAi();
    const url = await screen.findByTestId('settings-ai-url', {}, { timeout: 10_000 });
    expect(url.textContent).toBe(mcpUrl());
    fireEvent.click(screen.getByTestId('settings-ai-copy'));
    await waitFor(() => expect(screen.getByTestId('settings-ai-copy-status').textContent).toBe(AI_CONNECT_COPY.copied));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(mcpUrl());
  });
  it('읽기 전용 두 줄, 앱별 섹션은 접혀 있고 앱 이름 + 일반 문장만(메뉴 이름·단계 없음)', async () => {
    renderAi();
    expect((await screen.findByTestId('settings-ai-line1', {}, { timeout: 10_000 })).textContent).toBe(AI_CONNECT_COPY.line1);
    expect(screen.getByTestId('settings-ai-line2').textContent).toBe(AI_CONNECT_COPY.line2);
    expect(AI_CONNECT_COPY.line2).toContain('읽기만');
    const acc = screen.getByTestId('settings-ai-apps');
    expect(acc.dataset.open).toBe('0');
    fireEvent.click(acc.querySelector('button')!);
    const apps = screen.getAllByTestId('settings-ai-app').map((x) => x.textContent ?? '');
    expect(apps).toEqual(AI_CONNECT_COPY.apps.map((a) => `${a} · ${AI_CONNECT_COPY.appsLine}`));
    for (const a of apps) {
      expect(a).not.toMatch(/[>›→]|단계|클릭|메뉴|탭|Settings|Connectors|Developer/);
      expect(a.endsWith(AI_CONNECT_COPY.appsLine)).toBe(true);
    }
  });
  it('MCP가 없는 AI는 [내 AI로 채우기] → 붙여넣기 시트', async () => {
    renderAi();
    fireEvent.click(await screen.findByTestId('settings-ai-open-sheet', {}, { timeout: 10_000 }));
    await screen.findByTestId('ai-fill-sheet', {}, { timeout: 10_000 });
  });
  it('설정 기본 상태 글자 예산 검사 통과(제목·요약)', async () => {
    renderAi();
    await screen.findByTestId('settings-ai', {}, { timeout: 10_000 });
    expect(budgetProblems(measureTextBudget(document).filter((r) => r.area === 'settings-content'))).toEqual([]);
  });
});
