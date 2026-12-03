/**
 * P38 F-2 대시보드 인스펙터: 빈 상태 2줄(40자 이하), 단지 카드 = 머리 + 숫자 3개 + 접힌 섹션(기본 모두 접힘, "왜 이 색이에요?" 맨 위·요약 보임),
 * 펼치면 P37 카드의 문구가 그대로, 선택 상태 160자 이하(이름 제외). 대시보드가 아니면 P37 빈 상태 그대로.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Inspector from '../src/features/map/inspector/Inspector';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { DashAppCard } from '../src/pages/analyze/S13MapPage';
import { DASH_EMPTY_LINES } from '../src/lib/dashCopy';
import { budgetProblems, measureTextBudget, netChars } from '../scripts/review/text-budget';
import { installFetch } from './helpers/smokeHarness';
import { FIT_WHY_TITLE } from '../src/lib/fitView';
import type { FitResult } from '../src/engine/fit';
import type { AppPoint } from '../src/features/map/state/appLayer';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useMapStore.setState({ selected: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderInspector(dash: boolean) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <DashModeContext.Provider value={dash}>
        <Inspector style={{}} />
      </DashModeContext.Provider>
    </QueryClientProvider>,
  );
}

describe('P38 F-2 빈 상태', () => {
  it('대시보드: 2줄, 40자 이하, 옛 긴 안내는 (i) 안', () => {
    renderInspector(true);
    const e = screen.getByTestId('inspector-empty');
    expect(e.textContent).toContain(DASH_EMPTY_LINES[0]);
    expect(e.textContent).toContain(DASH_EMPTY_LINES[1]);
    expect(e.querySelectorAll('p')).toHaveLength(2);
    const m = measureTextBudget(document).find((x) => x.area === 'inspector-empty')!;
    expect(m.chars).toBeLessThanOrEqual(40);
    expect(screen.getByTestId('inspector-empty-info').getAttribute('aria-label')!.length).toBeGreaterThan(40);
  });
  it('기존 흐름(대시보드 아님): P37 빈 상태 그대로', () => {
    renderInspector(false);
    expect(screen.getByTestId('inspector-empty').querySelector('[data-text-budget]')).toBeNull();
    expect(screen.getByTestId('inspector-empty').querySelectorAll('p').length).toBeGreaterThan(2);
  });
});

const point: AppPoint = {
  complexId: 'kapt:A1',
  assetType: 'apartment',
  name: '가나다래미안아파트',
  bjd: '1168011200',
  lon: 127.1,
  lat: 37.47,
  coord: 'origin',
  originId: null,
  status: 'green',
  pnu: '1168011200100010000',
};
const fit: FitResult = {
  status: 'yellow',
  band: '30',
  items: [
    { key: 'price', verdict: 'partial', severity: 'yellow', fact: '추정 범위 일부가 가격 기준을 넘어요' },
    { key: 'grade', verdict: 'partial', severity: 'yellow', fact: '추정 등급이 C예요' },
  ],
  priceBasis: 'maxPrice',
  priceLimitMan: 150000,
  perBand: [],
};

describe('P38 F-2 단지 카드', () => {
  // P49: "왜 이 색이에요?" 위에 좋은 점·아쉬운 점(D136), 단지 카드 글자 예산 200자(D140)
  it('머리 + 숫자 3개 + 접힌 섹션(좋은 점·아쉬운 점 → 왜 이 색이에요?), 펼치면 P37 문구 그대로, 선택 상태 200자 이하', () => {
    render(
      <MemoryRouter>
        <div data-text-budget="inspector-complex">
          <DashAppCard p={point} row={undefined} gosi={null} mode="live" band="30" edu={undefined} eduFile={null} fit={fit} fitTrace={null} households={1234} dongName="자곡동" />
        </div>
      </MemoryRouter>,
    );
    const head = screen.getByTestId('dash-card-head');
    expect(head.querySelector('[data-role="name"]')!.textContent).toBe(point.name);
    const stats = within(screen.getByTestId('dash-card-stats'));
    expect(stats.getByTestId('dash-stat-households-value').textContent).toBe('1,234');
    expect(stats.getByTestId('dash-stat-status-value').textContent).toBe('확인이 필요해요');
    expect(stats.getByTestId('dash-stat-year-value').textContent).toBe('—');
    const secs = screen.getByTestId('dash-card-sections').querySelectorAll(':scope > section');
    // P54 D172 "나에게 중요한 것"이 좋은 점·아쉬운 점 바로 위
    expect(secs[0]!.getAttribute('data-testid')).toBe('dash-sec-purpose');
    expect(secs[1]!.getAttribute('data-testid')).toBe('dash-sec-proscons');
    expect(secs[2]!.getAttribute('data-testid')).toBe('dash-sec-fit');
    for (const s of secs) expect(s.getAttribute('data-open')).toBe('0');
    expect(screen.getByTestId('dash-sec-fit-head').textContent).toContain(FIT_WHY_TITLE);
    expect(screen.getByTestId('dash-sec-fit-summary').textContent!.length).toBeGreaterThan(0);
    const m = measureTextBudget(document).find((x) => x.area === 'inspector-complex')!;
    expect(netChars(m)).toBeLessThanOrEqual(200);
    expect(budgetProblems([m])).toEqual([]);
    // 펼치면 P37 문구 그대로
    fireEvent.click(screen.getByTestId('dash-sec-fit-head'));
    expect(screen.getByTestId('dash-sec-fit').textContent).toContain('추정 범위 일부가 가격 기준을 넘어요');
    fireEvent.click(screen.getByTestId('dash-sec-price-head'));
    expect(screen.getByText('고른 평형대에는 추정 시세가 없어요')).toBeTruthy();
    fireEvent.click(screen.getByTestId('dash-sec-gosi-head'));
    // P39 A-5 '고시'가 쉬운 설명(<Term>)으로 감싸여 글이 요소로 나뉜다 — 섹션 글로 본다
    expect(screen.getByTestId('dash-sec-gosi').textContent).toContain('연결된 계획·사업 고시 없음');
    fireEvent.click(screen.getByTestId('dash-sec-loc-head'));
    expect(screen.getByTestId('card-parcel')).toBeTruthy();
  });
});
