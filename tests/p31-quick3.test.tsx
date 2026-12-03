/**
 * P31 F 질문 3개로 시작: S01 시작 카드 3개(P41: 세 번째 카드 '내 AI로 채우기'는 붙여넣기 시트를 연다) → ① 활용 방식 ② 집 종류·평형대 ③ 보유 자산 구간 → 확인 화면 → S13.
 * 구간을 고르면 아래쪽 값 + user(P40 '내가 고름', 실선), 대출 "예"면 칩 "아직 안 넣음 [넣기]". S01 첫 화면에서 지도까지 누르는 횟수 6번 이하.
 * 보유 자산 구간 경계는 rules.yaml 규칙 숫자와 겹치지 않는다(lib/glossaryCheck ruleNumberSet, 예외 목록 없음).
 * smoke: "질문 3개만 답한 상태"(테스트 전용 고정 자료)로 17화면.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { FLOW_ORDER, installFetch, smokeScreenWith } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { emptySections, freshConditionProfile, useAnalysisStore } from '../src/store/analysis';
import { resetAllDataCaches } from '../src/data/resetData';
import { ASSET_RANGES, QUICK3_FLOW_NOTE, QUICK3_RANGE_BASIS, assetRangeLabel, quick3Changes, quick3Sections, type Quick3Answers } from '../src/lib/quickStart';
import { numbersIn, ruleNumberSet } from '../src/lib/glossaryCheck';
import { formatMan } from '../src/lib/money';
import { applyConditionChanges, markQuickStart } from '../src/lib/conditionProfileStore';
import { entryBlock, QUICK_START_OPEN } from '../src/engine/flow';
import { getScreen } from '../src/screens';
import { forbiddenIn } from '../src/lib/wording';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

beforeEach(() => {
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [], conditionBar: null });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function fresh() {
  resetAllDataCaches();
  localStorage.clear();
  useAnalysisStore.setState({
    ...emptySections(),
    favorites: [],
    contactPlan: [],
    callPrep: {},
    callLogs: [],
    recent: [],
    nav: {},
    conditionProfile: freshConditionProfile(),
  });
}

/** 테스트 전용 고정 자료: 질문 3개만 답한 상태(전세 놓기 · 아파트 20평대 · 10억~20억 구간, P46부터 대출 질문 없음) */
export const QUICK3_FIXTURE: Quick3Answers = { use: 'jeonse', assetTypes: ['apartment'], aptBands: ['20'], assets: { rangeId: 'r3' } };
function applyQuick3Fixture() {
  fresh();
  applyConditionChanges(quick3Changes(QUICK3_FIXTURE), 'quick3', { extraSections: (s) => quick3Sections(s, QUICK3_FIXTURE) });
  markQuickStart(true);
}

const ROOT = path.resolve(__dirname, '..');

describe('P31 질문 3개 구간 경계', () => {
  it('보유 자산 구간 글의 숫자가 rules.yaml 규칙 숫자와 겹치지 않는다(예외 목록 없이)', () => {
    const rules = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'rules.json'), 'utf8')).rules;
    const set = ruleNumberSet(rules);
    const nums = ASSET_RANGES.flatMap((r) => numbersIn(assetRangeLabel(r)));
    expect(nums.filter((n) => set.has(n))).toEqual([]);
    expect(ASSET_RANGES.map(assetRangeLabel)).toEqual(['1억~7억', '7억~10억', '10억~20억', '20억~35억', '35억 이상']);
    for (const r of ASSET_RANGES) expect(forbiddenIn(assetRangeLabel(r))).toEqual([]);
  });
});

describe('P31 흐름', () => {
  it('질문 3개로 시작하면 S12~S14는 S09 계산 없이 들어가고, S10·S11은 그대로 막힌다', () => {
    const st = { loanChoice: 'none' as const, fundingReady: false, quickStart: true };
    for (const id of QUICK_START_OPEN) expect(entryBlock(st, id)).toBeNull();
    expect(entryBlock(st, 'S10')).toBe('funding_incomplete');
    expect(entryBlock({ ...st, quickStart: false }, 'S10')).toBe('funding_incomplete');
  });
});

describe('P31 질문 3개 화면', () => {
  it('S01 시작 카드 → 질문 3개 → 확인 → S13, 누르는 횟수 6번', async () => {
    fresh();
    const router = createMemoryRouter(routes, { initialEntries: [getScreen('S01').path] });
    render(<RouterProvider router={router} />);
    let clicks = 0;
    const click = (el: Element) => {
      clicks++;
      fireEvent.click(el);
    };
    const start = await waitFor(() => document.querySelector('[data-testid="start-cards"]')!, { timeout: 15000 });
    // P41 E-1: '내 AI로 채우기'로 바뀌어 누를 수 있다(붙여넣기 시트 — tests/p41-ai-fill-sheet)
    const ai = within(start as HTMLElement).getByTestId('start-ai');
    expect(ai.hasAttribute('disabled')).toBe(false);
    expect(ai.textContent).toContain('내 AI로 채우기');
    expect(ai.textContent).not.toContain('준비 중');
    expect(within(start as HTMLElement).getByTestId('start-detail')).toBeTruthy();
    click(within(start as HTMLElement).getByTestId('start-quick3'));
    await waitFor(() => expect(document.querySelector('[data-testid="quick3"]')?.getAttribute('data-step')).toBe('1'), { timeout: 15000 });
    expect(document.querySelector('[data-testid="quick3-progress"]')!.textContent).toBe('1/3');
    click(document.querySelector('[data-testid="quick3-use-jeonse"]')!);
    await waitFor(() => expect(document.querySelector('[data-testid="quick3"]')?.getAttribute('data-step')).toBe('2'));
    // 평형대 옆 ㎡ 범위(areaBand.ts 경계에서 계산)
    expect(document.querySelector('[data-testid="quick3-band-20"]')!.textContent).toContain('전용 49.5~82.5㎡');
    click(document.querySelector('[data-testid="quick3-band-20"]')!);
    click(document.querySelector('[data-testid="quick3-next"]')!);
    await waitFor(() => expect(document.querySelector('[data-testid="quick3"]')?.getAttribute('data-step')).toBe('3'));
    click(document.querySelector('[data-testid="quick3-range-r3"]')!);
    await waitFor(() => expect(document.querySelector('[data-testid="quick3"]')?.getAttribute('data-step')).toBe('confirm'));
    const st = useAnalysisStore.getState();
    expect(st.listing.use).toBe('jeonse');
    expect(st.regions.band).toBe('20');
    expect(st.funding.totalAssetsMan).toBe(100000);
    // P46 D112: 대출은 묻지 않아 loanChoice를 쓰지 않는다
    expect(st.funding.loanChoice).toBeUndefined();
    expect(document.querySelector('[data-testid="quick3-skip"]')).toBeNull();
    expect(st.conditions.sizeBand).toBe('20');
    const f = st.conditionProfile!.fields['funding.totalAssetsMan']!;
    // P40 0-C: 질문에 직접 답한 값은 '내가 고름'(user, 고정)
    expect(f).toMatchObject({ source: 'user', locked: true, basis: QUICK3_RANGE_BASIS, value: 100000 });
    expect(st.conditionProfile!.history.at(-1)!.via).toBe('quick3');
    // 확인 화면: 아래쪽 값 안내 + 모든 칩(출처 표시) — 보유 자산은 실선(내가 고름)
    expect(document.querySelector('[data-testid="quick3-range-note"]')!.textContent).toBe(`계산에는 아래쪽 값 ${formatMan(100000)}을 썼어요. 칩에서 고칠 수 있어요`);
    const bar = await waitFor(() => document.querySelector<HTMLElement>('[data-testid="condition-chip-bar"][data-screen="quick3"]')!);
    const assets = within(bar).getByTestId('condition-chip-funding.totalAssetsMan');
    expect(assets.dataset.dashed).toBe('false');
    expect(within(assets).getByTestId('chip-source').textContent).toBe('내가 고름');
    // 지도에서 보기
    click(document.querySelector('[data-testid="quick3-to-map"]')!);
    await waitFor(() => expect(router.state.location.pathname).toBe(getScreen('S13').path));
    expect(clicks).toBeLessThanOrEqual(6);
    expect(clicks).toBe(6);
    // 진행 표시 옆 안내
    await waitFor(() => expect(document.querySelector('[data-testid="quick-start-note"]')?.textContent).toBe(QUICK3_FLOW_NOTE));
  }, 60_000);

  it('대출 "예"면 칩 "대출: 아직 안 넣음" + [대출 넣기] → S03', async () => {
    applyQuick3Fixture();
    const router = createMemoryRouter(routes, { initialEntries: [`${getScreen('S01').path}?quick=confirm`] });
    render(<RouterProvider router={router} />);
    const bar = await waitFor(() => document.querySelector<HTMLElement>('[data-testid="condition-chip-bar"]')!, { timeout: 15000 });
    expect(within(bar).getByTestId('condition-chip-loan').textContent).toContain('아직 안 넣음');
    fireEvent.click(within(bar).getByTestId('condition-loan-add'));
    await waitFor(() => expect(router.state.location.pathname).toBe(getScreen('S03').path));
    expect(useAnalysisStore.getState().funding.loanChoice).toBe('use');
  }, 60_000);

  it('답하지 않은 질문은 기본값(건너뛰고 확인하기)', async () => {
    fresh();
    applyConditionChanges(quick3Changes({}), 'quick3', { extraSections: (s) => quick3Sections(s, {}) });
    const p = useAnalysisStore.getState().conditionProfile!;
    expect(useAnalysisStore.getState().listing.use).toBe('live');
    expect(p.fields['listing.use']?.source ?? 'default').toBe('default');
    expect(useAnalysisStore.getState().funding.totalAssetsMan).toBeUndefined();
  });
});

describe('P31 smoke: 질문 3개만 답한 상태로 17화면', () => {
  for (const id of FLOW_ORDER)
    it(id, async () => {
      const r = await smokeScreenWith(applyQuick3Fixture, id);
      expect(r.problems).toEqual([]);
    }, 60_000);
});
