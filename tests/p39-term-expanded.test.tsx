/**
 * P39 A-5 쉬운 설명 첫 등장 검사를 기본 상태와 '모든 섹션 펼침' 상태 두 번: 대시보드 인스펙터(단지 카드)·사업 카드(대청마을)·설정 2화면.
 * - 처음 나오는 용어가 접힌 섹션 안에 있으면, 펼쳤을 때 그 섹션 안에서 <Term>이 된다.
 * - 같은 화면에서 접힌 곳과 보이는 곳 양쪽에 있으면 보이는 쪽이 첫 등장(lib/termRegistry isFirstTerm).
 * 예외는 src/config/termExceptions.ts 그대로(늘리지 않음).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { buildRoutes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { scanTermCoverage } from './helpers/termCoverage';
import { resetAllDataCaches } from '../src/data/resetData';
import { applyPresetState, presetById } from '../src/dev/presets';
import Inspector from '../src/features/map/inspector/Inspector';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { isFirstTerm, registerTerm } from '../src/lib/termRegistry';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  useMapStore.setState({ selected: null });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** 접힌 섹션 머리(aria-expanded=false)를 모두 연다(연 섹션 안에서 새로 생긴 것까지, 최대 4번) */
function expandAll(root: Element): number {
  let opened = 0;
  for (let round = 0; round < 4; round++) {
    // P48: 섹션 올리기 머리(한 번에 하나만)는 따로 하나씩 연다
    const heads = [...root.querySelectorAll<HTMLElement>('button[aria-expanded="false"]:not([data-promote-head])')];
    if (!heads.length) break;
    for (const h of heads) {
      act(() => {
        fireEvent.click(h);
      });
      opened++;
    }
  }
  return opened;
}

function misses(roots: Element[], label: string): string[] {
  return scanTermCoverage(roots).misses.map((m) => `${label} · ${m.text}(${m.id}) · ${m.where} · …${m.context}…`);
}

describe('P39 A-5 첫 등장 규칙: 보이는 쪽 우선', () => {
  it('접힌 곳(hidden) 표식은 보이는 곳 표식보다 나중', () => {
    const hidden = document.createElement('div');
    hidden.hidden = true;
    const a = document.createElement('span');
    hidden.appendChild(a);
    const b = document.createElement('span');
    document.body.append(hidden, b);
    const offA = registerTerm('ltv', a);
    const offB = registerTerm('ltv', b);
    expect(isFirstTerm('ltv', b)).toBe(true);
    expect(isFirstTerm('ltv', a)).toBe(false);
    hidden.hidden = false;
    expect(isFirstTerm('ltv', a)).toBe(true);
    offA();
    offB();
    hidden.remove();
    b.remove();
  });
});

describe('P39 A-5 대시보드 인스펙터 단지 카드: 기본 · 펼침', () => {
  it('기준 시나리오 즐겨찾기 단지', async () => {
    const st = presetById('baseline').build();
    const fav = st.favorites.find((x) => x.kind === 'complex')!;
    applyPresetState(st);
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/?sel=${encodeURIComponent(`cx:${fav.id}`)}`] });
    render(<RouterProvider router={r} />);
    await waitFor(() => expect(document.querySelector('[data-testid="app-card-body"]')).not.toBeNull(), { timeout: 20_000 });
    await new Promise((res) => setTimeout(res, 200));
    const panel = document.querySelector('[data-testid="right-panel"]')!;
    expect(misses([panel], '기본')).toEqual([]);
    // P48 D133 단지 카드 섹션은 한 번에 하나만 펼친다 — 나머지(더 보기·흐름 카드 ②③ 등)를 모두 연 뒤, 섹션마다 하나씩 펼쳐 그 상태를 검사한다
    expect(expandAll(panel)).toBeGreaterThan(0);
    const keys = [...panel.querySelectorAll<HTMLElement>('[data-promote-head]')].map((h) => h.getAttribute('data-testid')!);
    expect(keys.length).toBeGreaterThan(2);
    const out: string[] = [];
    for (const k of keys) {
      const h = panel.querySelector<HTMLElement>(`[data-testid="${k}"]`)!;
      act(() => {
        fireEvent.click(h);
      });
      expandAll(panel);
      await new Promise((res) => setTimeout(res, 50));
      out.push(...misses([panel], `펼침 ${k}`));
    }
    expect([...new Set(out)]).toEqual([]);
  });
});

describe('P39 A-5 사업 카드(대청마을): 기본 · 펼침', () => {
  it('지금 지도 사업 2', async () => {
    useMapStore.setState({ selected: { kind: 'project', id: '2' } });
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <DashModeContext.Provider value={true}>
            <Inspector style={{}} />
          </DashModeContext.Provider>
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(document.querySelector('[data-testid="dash-project-card"]')).not.toBeNull(), { timeout: 20_000 });
    const panel = document.querySelector('[data-testid="right-panel"]')!;
    expect(misses([panel], '기본')).toEqual([]);
    expect(expandAll(panel)).toBeGreaterThanOrEqual(5);
    await new Promise((res) => setTimeout(res, 100));
    expect(misses([panel], '펼침')).toEqual([]);
  });
});

describe('P39 A-5 설정 2화면: 기본 · 펼침("어떻게 계산했나요?" 포함)', () => {
  for (const [menu, step] of [
    ['funding', 'S09'],
    ['opportunity', 'S11'],
  ] as const)
    it(`${menu} ${step}`, async () => {
      applyPresetState(presetById('baseline').build());
      const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/settings/${menu}?step=${step}`] });
      render(<RouterProvider router={r} />);
      await waitFor(
        () => {
          const el = document.querySelector('[data-testid="settings-embedded"]');
          expect((el?.textContent ?? '').length).toBeGreaterThan(200);
          expect(el!.textContent).not.toMatch(/불러오는 중|계산하는 중|불러오고 있어요/);
        },
        { timeout: 20_000 },
      );
      await new Promise((res) => setTimeout(res, 150));
      const el = document.querySelector('[data-testid="settings-embedded"]')!;
      expect(misses([el], '기본')).toEqual([]);
      const how = el.querySelector<HTMLElement>('[data-testid="settings-how-calc-head"]')!;
      act(() => {
        fireEvent.click(how);
      });
      await new Promise((res) => setTimeout(res, 100));
      expect(misses([el], '펼침')).toEqual([]);
    });
});
