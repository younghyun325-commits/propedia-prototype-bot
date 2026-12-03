/**
 * P39 A-2 대시보드 지금 지도 사업 카드(ProjectView) = P37 사업 카드 구조: 머리(인스펙터 Header) · '미래 모습'(D45, 머리 바로 아래) ·
 * StatTile 3개(단계 · 구역 면적 · 고시 날짜, 없으면 "자료 없음") · 접힌 섹션(개요·근거·사업 필지·주변 단지·이력).
 * 기존 문구·숫자는 지우지 않았다(펼치면 그대로). 대청마을 고시 수치 표는 2열 세로 목록(줄바꿈 없는 값 칸이 카드 밖으로 나가던 것),
 * 주변 단지 표는 섹션 안 가로 스크롤 상자(tabindex=0·이름). 기존 흐름(대시보드 아님)은 탭 그대로.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readFileSync } from 'node:fs';
import Inspector from '../src/features/map/inspector/Inspector';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { installFetch } from './helpers/smokeHarness';
import { NO_DATA, projectStats } from '../src/features/map/inspector/projectCardModel';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';
import type { ProjectFeature } from '../src/features/map/api/feature';

const FEATURE = JSON.parse(readFileSync('public/data/map/feature/project/2.json', 'utf8')) as ProjectFeature;

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useMapStore.setState({ selected: { kind: 'project', id: '2' } });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderCard(dash: boolean) {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <DashModeContext.Provider value={dash}>
          <Inspector style={{}} />
        </DashModeContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('P39 A-2 숫자 3칸 규칙(순수)', () => {
  it('대청마을: 단계 · 관리지역 면적 · 마지막 고시 날짜', () => {
    const s = projectStats(FEATURE);
    expect(s.stage).toBe(FEATURE.sections.progress.current.title);
    expect(s.area).toBe('90,992㎡');
    expect(s.date).toBe('2026.04.17');
  });
  it('값이 없으면 null(화면 "자료 없음")', () => {
    const empty = { ...FEATURE, sections: { ...FEATURE.sections, history: [], progress: { ...FEATURE.sections.progress, facts: [], current: { ...FEATURE.sections.progress.current, title: '' } } } };
    expect(projectStats(empty as ProjectFeature)).toEqual({ stage: null, area: null, date: null });
    expect(NO_DATA).toBe('자료 없음');
  });
});

describe('P39 A-2 대시보드 사업 카드 구조', () => {
  it('머리 · StatTile 3 · 섹션 5(기본 접힘), 펼치면 기존 문구·숫자', async () => {
    renderCard(true);
    const card = await waitFor(() => {
      const c = document.querySelector<HTMLElement>('[data-testid="dash-project-card"]');
      expect(c).not.toBeNull();
      return c!;
    });
    expect(document.querySelector('[data-testid="inspector-header"]')).not.toBeNull();
    expect(document.querySelector('[data-testid="inspector-tabs"]')).toBeNull();
    const stats = within(card).getByTestId('dash-project-stats');
    expect(stats.querySelectorAll('[data-testid$="-value"]')).toHaveLength(3);
    expect(within(stats).getByTestId('dash-project-area-value').textContent).toBe('90,992㎡');
    const secs = within(card).getByTestId('dash-project-sections').querySelectorAll(':scope > section');
    expect([...secs].map((s) => s.getAttribute('data-testid'))).toEqual([
      'dash-project-sec-overview',
      'dash-project-sec-evidence',
      'dash-project-sec-parcels',
      'dash-project-sec-nearby',
      'dash-project-sec-history',
    ]);
    for (const s of secs) expect(s.getAttribute('data-open')).toBe('0');
    // '미래 모습' 자리는 숫자 칸보다 위(머리 바로 아래) — 자료가 없으면 비어 있음
    expect(card.firstElementChild?.getAttribute('data-testid')).toBe('dash-project-stats');
    // 기본 상태 글자(이름 제외) 160자 이하
    const m = measureTextBudget(document).find((x) => x.area === 'inspector');
    expect(m && netChars(m)).toBeLessThanOrEqual(160);
    // 펼치면 기존 고시 수치 문구·숫자 그대로(2열 세로 목록)
    act(() => {
      fireEvent.click(within(card).getByTestId('dash-project-sec-overview-head'));
    });
    const facts = within(card).getByTestId('project-facts');
    expect(facts.getAttribute('data-layout')).toBe('list');
    expect(facts.tagName).toBe('DL');
    for (const f of FEATURE.sections.progress.facts) expect(facts.textContent).toContain(f.label);
    expect(facts.textContent).toContain('제1종/제2종(7층)일반주거지역 → 제2종일반주거지역 종상향');
    expect(facts.querySelectorAll('.whitespace-nowrap')).toHaveLength(0);
    // 주변 단지 표: 섹션 안에서만 가로 스크롤(키보드로 닿음 · 이름)
    act(() => {
      fireEvent.click(within(card).getByTestId('dash-project-sec-nearby-head'));
    });
    const boxes = card.querySelectorAll<HTMLElement>('[data-testid="project-scroll-box"]');
    expect(boxes.length).toBeGreaterThan(0);
    for (const b of boxes) {
      expect(b.getAttribute('tabindex')).toBe('0');
      expect(b.getAttribute('aria-label')!.length).toBeGreaterThan(0);
      expect(b.className).toContain('overflow-x-auto');
    }
  });

  it('기존 흐름(대시보드 아님): 탭 그대로, 고시 수치는 표', async () => {
    renderCard(false);
    await waitFor(() => expect(document.querySelector('[data-testid="inspector-tabs"]')).not.toBeNull());
    expect(document.querySelector('[data-testid="dash-project-card"]')).toBeNull();
    expect(document.querySelector('[data-testid="project-facts"]')!.tagName).toBe('TABLE');
  });
});
