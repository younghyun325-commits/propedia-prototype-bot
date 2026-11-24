/**
 * P47 B-2 '동별' 탭 [동별 | 조건 맞춤순]: 전환·uiPrefs 저장, 머리 고정 문구·범위 줄, 줄 내용(신호등 점·이름·오피스텔 표시·법정동·맞음 a/b·n%·판정 못함),
 * 처음 50줄 + 더 보기(50줄씩), 범례 신호등 필터 적용·0줄 안내, 줄 누르기 = 그 동 들어가기 + 단지 선택, 탭을 다시 열어도 보던 줄 수 그대로,
 * 예산 없음 안내, 글자 예산(coverage-list 80자·왼쪽 패널 250자).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DongTab } from '../src/features/map/panel/DongTab';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { useFitStore } from '../src/lib/fitStore';
import { useUiPrefs } from '../src/store/uiPrefs';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { BOTTOM_GROUP_TEXT, COVERAGE_COPY } from '../src/lib/coverageCopy';
import { resetCoverageShown } from '../src/features/map/panel/coverageShown';
import type { FitAll, FitItem, FitResult, FitStatus } from '../src/engine/fit';
import { TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';
import { selectionFor } from '../src/features/map/state/appLayer';
import { installFetch } from './helpers/smokeHarness';

const D1 = '1168010100';
const D2 = '1168010300';
const STATUSES: FitStatus[] = ['green', 'blue', 'yellow', 'red', 'gray'];
const N = 150;
const item = (key: FitItem['key'], verdict: FitItem['verdict']): FitItem => ({ key, verdict, severity: 'none', fact: 'f' });
const rows = Array.from({ length: N }, (_, i) => {
  const status = STATUSES[i % 5]!;
  const verdicts: FitItem['verdict'][] = [i % 3 ? 'pass' : 'fail', i % 4 ? 'pass' : 'partial', i % 7 ? 'pass' : 'unknown'];
  return {
    id: `kapt:R${String(i).padStart(3, '0')}`,
    name: `단지${String(i).padStart(3, '0')}`,
    bjd: i % 2 ? D2 : D1,
    assetType: (i === 1 ? 'officetel' : 'apartment') as 'apartment' | 'officetel',
    status,
    items: [item('price', verdicts[0]!), item('band', verdicts[1]!), item('pref.station_near', verdicts[2]!)],
  };
});
const GRAY = rows.filter((r) => r.status === 'gray').length;
const MAIN = N - GRAY;
const FIT: FitAll = {
  byId: Object.fromEntries(rows.map((r) => [r.id, { status: r.status, band: '30', items: r.items, priceBasis: 'maxPrice', priceLimitMan: 1, perBand: [] } as FitResult])),
  meta: Object.fromEntries(rows.map((r) => [r.id, { bjd: r.bjd, assetType: r.assetType, name: r.name }])),
};
const POINTS: AppPoint[] = rows.map((r, i) => ({ complexId: r.id, assetType: r.assetType, name: r.name, bjd: r.bjd, lon: 127.03 + i * 0.0001, lat: 37.49, coord: 'gis_building', originId: null, status: r.status, pnu: null }) as AppPoint);

const seed = (budget: boolean) => {
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  if (budget) useAnalysisStore.getState().setSection('funding', { totalAssetsMan: 100000 });
  useFitStore.setState({ fit: { value: FIT, trace: { formula: '', rules: [], assumptions: [], warnings: [] } } });
  useAppLayer.setState({ dongs: [{ bjd_code: D1, name: '역삼동' }, { bjd_code: D2, name: '개포동' }], points: POINTS, noLocation: [], bjd: null, conditionsFilled: true, fitFilter: [] });
};
const wrap = () =>
  render(
    <MemoryRouter>
      <DashModeContext.Provider value={true}>
        <div data-text-budget="left-panel">
          <DongTab />
        </div>
      </DashModeContext.Provider>
    </MemoryRouter>,
  );
// P48 D128: 본 목록은 가격 묶음 셋(met·check·unmet, unmet은 기본 접힘)으로 나뉜다 — 보이는(펼친) 묶음의 줄
const listRows = () => [...document.querySelectorAll<HTMLElement>('[data-testid="coverage-groups"] [data-testid^="coverage-row-"]')];
const groupRows = (g: string) => [...(screen.queryByTestId(`coverage-list-${g}`)?.querySelectorAll<HTMLElement>('[data-testid^="coverage-row-"]') ?? [])];
// 이 자료의 가격: i % 3 ? pass : fail → 가격이 맞아요 80곳, 안 맞아요 40곳(회색 30곳 제외)
const MET = rows.filter((r) => r.status !== 'gray' && r.items[0]!.verdict === 'pass').length;

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  useMapStore.setState({ selected: null });
  resetCoverageShown();
  seed(true);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P47 보기 전환', () => {
  it('기본 동별, [조건 맞춤순]을 누르면 목록 + uiPrefs dongTabView 저장(주소에 넣지 않음)', () => {
    wrap();
    expect(screen.getByTestId('dong-view-dong')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('coverage-view')).toBeNull();
    fireEvent.click(screen.getByTestId('dong-view-coverage'));
    expect(screen.getByTestId('coverage-view')).toBeInTheDocument();
    expect(useUiPrefs.getState().dongTabView).toBe('coverage');
    expect(JSON.parse(localStorage.getItem('propedia-ui') ?? '{}').dongTabView).toBe('coverage');
    expect(window.location.search).not.toContain('coverage');
  });
});

describe('P47 조건 맞춤순 목록', () => {
  beforeEach(() => useUiPrefs.getState().setDongTabView('coverage'));
  it('머리 고정 문구·범위 줄, 예산이 있으면 예산 안내 없음', () => {
    wrap();
    expect(screen.getByTestId('coverage-head-text').textContent).toBe(COVERAGE_COPY.head);
    expect(screen.getByTestId('coverage-scope').textContent).toBe(COVERAGE_COPY.scopeGu(N));
    expect(screen.queryByTestId('coverage-no-budget')).toBeNull();
  });
  it('관심 동이 있으면 그 동만 · 범위 줄 "관심 동 1곳 · n곳"', () => {
    useAnalysisStore.getState().setSection('conditions', { dongs: [D1] });
    wrap();
    expect(screen.getByTestId('coverage-scope').textContent).toBe(COVERAGE_COPY.scopeDongs(1, N / 2));
  });
  it('줄: 신호등 점·이름·오피스텔 작은 글·법정동·맞음 a/b · n%·판정 못함, 정렬은 백분율 높은 순', () => {
    wrap();
    const r = groupRows('met');
    expect(r.length).toBe(50);
    const pct = r.map((x) => Math.floor((Number(x.dataset.met) * 100) / Number(x.dataset.total)));
    expect([...pct].sort((a, b) => b - a)).toEqual(pct);
    const first = r[0]!;
    expect(first.querySelector('[data-testid="fit-dot"]')).not.toBeNull();
    expect(first.textContent).toMatch(/맞음 \d+\/\d+ · \d+%/);
    const off = screen.getByTestId('coverage-row-kapt:R001');
    expect(off.textContent).toContain(COVERAGE_COPY.officetel);
    expect(off.textContent).toContain('개포동');
    const unk = screen.queryByTestId('coverage-row-kapt:R000') ?? null;
    if (unk) expect(unk.textContent).toContain('판정 못함 1');
  });
  it('더 보기는 50줄씩, 탭을 다시 열어도 보던 줄 수 그대로', () => {
    wrap();
    // P48: 묶음마다 50줄씩(가격이 맞아요 80곳)
    expect(MET).toBe(80);
    fireEvent.click(screen.getByTestId('coverage-more-met'));
    expect(groupRows('met').length).toBe(MET);
    expect(screen.queryByTestId('coverage-more-met')).toBeNull();
    fireEvent.click(screen.getByTestId('dong-view-dong'));
    fireEvent.click(screen.getByTestId('dong-view-coverage'));
    expect(groupRows('met').length).toBe(MET);
    fireEvent.click(screen.getByTestId('coverage-group-unmet-head'));
    expect(groupRows('unmet').length).toBe(MAIN - MET);
  });
  // P49 D135: 맨 아래 묶음이 까닭별 셋으로 — 이 자료의 회색(평형대 거래 있음·추정 줄이 "추정 없음"이 아님)은 모두 ③ "판단할 자료가 없는 단지"
  it('회색은 본 목록에 없고 맨 아래 접힌 묶음 "판단할 자료가 없는 단지 n곳"에만', () => {
    wrap();
    expect(listRows().some((x) => x.dataset.status === 'gray')).toBe(false);
    const head = screen.getByTestId('coverage-bottom-no_data-head');
    expect(head.textContent).toContain(BOTTOM_GROUP_TEXT.no_data);
    expect(head.textContent).toContain(COVERAGE_COPY.priceGroupCount(GRAY));
    expect(head).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('coverage-bottom-no_data-list')).toBeNull();
    fireEvent.click(head);
    expect(head).toHaveAttribute('aria-expanded', 'true');
    const g = [...screen.getByTestId('coverage-bottom-no_data-list').querySelectorAll<HTMLElement>('[data-testid^="coverage-row-"]')];
    expect(g.length).toBe(GRAY);
    expect(g.every((x) => x.dataset.status === 'gray')).toBe(true);
  });
  it('범례에서 회색만 켜면 ③ 묶음이 펼쳐진 채로(본 목록은 비어 있음)', () => {
    useAppLayer.setState({ fitFilter: ['gray'] });
    wrap();
    expect(screen.queryByTestId('coverage-groups')).toBeNull();
    expect(screen.getByTestId('coverage-bottom-no_data-head')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('coverage-bottom-no_data-list')).toBeInTheDocument();
  });
  it('머리 둘째 줄 "자료가 없어 판정 못 한 조건은 빼고 셌어요."', () => {
    wrap();
    expect(screen.getByTestId('coverage-head-unknown').textContent).toBe(COVERAGE_COPY.headUnknown);
  });
  it('범례 신호등 필터를 그대로 적용, 0줄이면 안내', () => {
    useAppLayer.setState({ fitFilter: ['red'] });
    wrap();
    fireEvent.click(screen.getByTestId('coverage-group-unmet-head'));
    expect(listRows().length).toBeGreaterThan(0);
    expect(listRows().every((x) => x.dataset.status === 'red')).toBe(true);
    cleanup();
    useAppLayer.setState({ fitFilter: [] });
    useFitStore.setState({ fit: { value: { byId: {}, meta: {} }, trace: { formula: '', rules: [], assumptions: [], warnings: [] } } });
    useAppLayer.setState({ fitFilter: ['green'] });
    wrap();
    expect(screen.getByTestId('coverage-empty').textContent).toBe(COVERAGE_COPY.emptyFilter);
  });
  it('줄 누르기 = 그 동으로 들어가고 단지 선택(동 목록 단지 줄과 같은 동작), 목록은 그대로 보임', () => {
    wrap();
    const r = listRows()[0]!;
    const id = r.dataset.testid!.replace('coverage-row-', '');
    const p = POINTS.find((x) => x.complexId === id)!;
    fireEvent.click(r);
    expect(useAppLayer.getState().bjd).toBe(p.bjd);
    expect(useMapStore.getState().selected).toEqual(selectionFor(p));
    expect(screen.getByTestId('coverage-view')).toBeInTheDocument();
  });
  it('예산이 비어 있으면 "예산을 넣으면 가격도 함께 세요."', () => {
    seed(false);
    wrap();
    expect(screen.getByTestId('coverage-no-budget').textContent).toBe(COVERAGE_COPY.noBudget);
  });
  it('글자 예산: 머리 80자 이하, 왼쪽 패널 250자 이하(단지 이름·숫자 제외)', () => {
    // 예산이 있을 때: 가격 묶음 머리 둘(맞아요·안 맞아요)이 보인다
    wrap();
    let head = measureTextBudget(document).find((x) => x.area === 'coverage-list')!;
    expect(netChars(head)).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['coverage-list']!);
    cleanup();
    // P48: 예산이 비면 실제 판정처럼 가격이 '판정 못함'(예산 줄) → 모두 "가격 확인이 필요해요" 한 묶음
    seed(false);
    const noBudgetFit: FitAll = {
      byId: Object.fromEntries(
        Object.entries(FIT.byId).map(([id, r]) => [id, { ...r, items: [item('price', 'unknown'), item('budget', 'unknown'), ...r.items.slice(1)] }]),
      ),
      meta: FIT.meta,
    };
    useFitStore.setState({ fit: { value: noBudgetFit, trace: { formula: '', rules: [], assumptions: [], warnings: [] } } });
    wrap();
    expect(screen.queryByTestId('coverage-group-met')).toBeNull();
    expect(screen.getByTestId('coverage-group-check')).toBeInTheDocument();
    const m = measureTextBudget(document);
    head = m.find((x) => x.area === 'coverage-list')!;
    expect(netChars(head)).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['coverage-list']!);
    const left = m.find((x) => x.area === 'left-panel')!;
    expect(netChars(left)).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['left-panel']!);
  });
});
