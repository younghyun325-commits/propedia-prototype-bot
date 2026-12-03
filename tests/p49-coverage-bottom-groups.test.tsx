/**
 * P49 D135 조건 맞춤순 맨 아래 까닭 묶음: 가격 세 묶음 밖 단지를 ① 고른 평형대 거래 없음 → ② 시세 추정 없음 → ③ 판단할 자료 없음으로 나눈다.
 * 한 단지는 한 묶음에만(우선순위), 합계 = 전체, 0곳 묶음 숨김, 범례 회색 필터만 켜면 ③ 펼침, 가격 세 묶음은 P48 그대로.
 * 실제 자료: 시나리오 1·3의 여섯 묶음별 곳 수(P49_PRINT=1이면 출력 — 보고서용).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  BOTTOM_REASONS,
  bottomReason,
  bottomReasonOfFit,
  coverageGroups,
  coverageList,
  groupByPrice,
  priceGroup,
  PRICE_GROUPS,
} from '../src/engine/fitCoverage';
import { classifyAll, NO_ESTIMATE_FACT, type FitAll, type FitItem, type FitResult, type FitStatus } from '../src/engine/fit';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { countDataOf } from './helpers/p31Data';
import type { AnalysisSections } from '../src/store/analysis';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { CoverageView } from '../src/features/map/panel/CoverageView';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { useFitStore } from '../src/lib/fitStore';
import { useUiPrefs } from '../src/store/uiPrefs';
import { BOTTOM_GROUP_TEXT, bottomGroupHead, COVERAGE_COPY } from '../src/lib/coverageCopy';
import { resetCoverageShown } from '../src/features/map/panel/coverageShown';
import { installFetch } from './helpers/smokeHarness';
import { forbiddenIn } from '../src/lib/wording';

const it_ = (key: FitItem['key'], verdict: FitItem['verdict'], fact = 'f'): FitItem => ({ key, verdict, severity: 'none', fact });
const res = (status: FitStatus, items: FitItem[]): FitResult => ({ status, band: '30', items, priceBasis: 'maxPrice', priceLimitMan: 1, perBand: [] });
const NOEST = it_('price', 'unknown', NO_ESTIMATE_FACT);

describe('P49 bottomReasonOfFit', () => {
  it('가격 묶음 단지면 null', () => {
    expect(bottomReasonOfFit(res('green', [it_('price', 'pass'), it_('band', 'pass')]))).toBeNull();
    expect(bottomReasonOfFit(res('red', [it_('price', 'fail'), it_('band', 'pass')]))).toBeNull();
    expect(bottomReasonOfFit(res('yellow', [it_('price', 'unknown'), it_('budget', 'unknown'), it_('band', 'pass')]))).toBeNull();
  });
  it('① 고른 평형대 거래 없음(평형대 fail, 가격 줄 없음)', () => {
    expect(bottomReasonOfFit(res('red', [it_('band', 'fail')]))).toBe('no_band_trades');
  });
  it('② 고른 평형대 거래는 있고 추정 시세 없음(빨강이어도)', () => {
    expect(bottomReasonOfFit(res('gray', [NOEST, it_('band', 'pass')]))).toBe('no_estimate');
    expect(bottomReasonOfFit(res('red', [NOEST, it_('band', 'pass'), it_('regulation', 'fail')]))).toBe('no_estimate');
  });
  it('③ 그 밖 회색(단지 거래 기록이 아예 없음)', () => {
    expect(bottomReasonOfFit(res('gray', [NOEST, it_('band', 'unknown')]))).toBe('no_data');
  });
  it('우선순위: 평형대 fail이 먼저', () => {
    expect(bottomReasonOfFit(res('gray', [NOEST, it_('band', 'fail')]))).toBe('no_band_trades');
  });
  it('bottomReason(all, id)', () => {
    const all: FitAll = { byId: { a: res('red', [it_('band', 'fail')]) }, meta: { a: { bjd: '1', assetType: 'apartment', name: 'A' } } };
    expect(bottomReason(all, 'a')).toBe('no_band_trades');
    expect(bottomReason(all, 'x')).toBeNull();
  });
  it('묶음 이름에 순위·추천 말이 없고 금지어가 없다', () => {
    for (const t of Object.values(BOTTOM_GROUP_TEXT)) {
      expect(forbiddenIn(t)).toEqual([]);
      expect(t).not.toMatch(/위|순위|추천|점수/);
    }
  });
});

const NOW = '2026-11-25T00:00:00.000Z';
const fitOf = (s: AnalysisSections) => classifyAll(applyDerive(profileFromSections(s, { now: NOW, batchId: 'p49' }), { now: NOW }).profile, countDataOf(s)).value;

describe('P49 실제 자료: 여섯 묶음', () => {
  const cases: [string, AnalysisSections][] = [
    ['시나리오 1', PRESETS.find((p) => p.id === 'baseline')!.build().sections],
    ['시나리오 3', PRESETS.find((p) => p.id === 'officetel_wolse')!.build().sections],
  ];
  for (const [name, s] of cases)
    it(`${name}: 한 단지는 한 묶음에만, 합 = 전체, 가격 세 묶음은 P48 그대로`, () => {
      const all = fitOf(s);
      const list = coverageList(all);
      const g = coverageGroups(all);
      const bottomTotal = BOTTOM_REASONS.reduce((a, r) => a + g.bottom[r].length, 0);
      expect(g.met.length + g.check.length + g.unmet.length + bottomTotal).toBe(list.length);
      expect(bottomTotal).toBe(g.gray.length);
      const seen = new Set<string>();
      for (const r of BOTTOM_REASONS)
        for (const row of g.bottom[r]) {
          expect(seen.has(row.complexId)).toBe(false);
          seen.add(row.complexId);
          expect(bottomReason(all, row.complexId)).toBe(r);
        }
      for (const k of PRICE_GROUPS) for (const r of g[k]) expect(priceGroup(all, r.complexId)).toBe(k);
      // 회색은 모두 맨 아래
      for (const r of list) if (r.status === 'gray') expect(seen.has(r.complexId)).toBe(true);
      if (process.env.P49_PRINT)
        console.log(
          `\n## ${name}: 맞아요 ${g.met.length} · 확인 필요 ${g.check.length} · 안 맞아요 ${g.unmet.length} · 평형대 거래 없음 ${g.bottom.no_band_trades.length} · 추정 없음 ${g.bottom.no_estimate.length} · 자료 없음 ${g.bottom.no_data.length} = ${list.length}`,
        );
    });
});

// ── 화면 ──────────────────────────────
const D1 = '1168010100';
type Mk = { id: string; name: string; status: FitStatus; items: FitItem[] };
const mk = (i: number, status: FitStatus, items: FitItem[]): Mk => ({ id: `kapt:B${i}`, name: `단지${i}`, status, items });
const seedFit = (list: Mk[], filter: FitStatus[] = []) => {
  const fit: FitAll = {
    byId: Object.fromEntries(list.map((r) => [r.id, res(r.status, r.items)])),
    meta: Object.fromEntries(list.map((r) => [r.id, { bjd: D1, assetType: 'apartment' as const, name: r.name }])),
  };
  useFitStore.setState({ fit: { value: fit, trace: { formula: '', rules: [], assumptions: [], warnings: [] } } });
  useAppLayer.setState({
    dongs: [{ bjd_code: D1, name: '역삼동' }],
    points: list.map((r, i) => ({ complexId: r.id, assetType: 'apartment', name: r.name, bjd: D1, lon: 127.03 + i * 0.001, lat: 37.5, coord: 'gis_building', originId: null, status: r.status, pnu: null }) as AppPoint),
    noLocation: [],
    bjd: null,
    fitFilter: filter,
  });
};
const wrap = () =>
  render(
    <MemoryRouter>
      <DashModeContext.Provider value={true}>
        <CoverageView />
      </DashModeContext.Provider>
    </MemoryRouter>,
  );
const rowsIn = (id: string) => [...screen.getByTestId(id).querySelectorAll<HTMLElement>('[data-testid^="coverage-row-"]')];

describe('P49 화면: 맨 아래 까닭 묶음', () => {
  beforeEach(() => {
    localStorage.clear();
    installFetch();
    useUiPrefs.getState().reload();
    useMapStore.setState({ selected: null });
    resetCoverageShown();
    useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
    useAnalysisStore.getState().setSection('funding', { totalAssetsMan: 100000 });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  const SET: Mk[] = [
    mk(1, 'green', [it_('price', 'pass'), it_('band', 'pass')]),
    mk(2, 'red', [it_('band', 'fail')]),
    mk(3, 'red', [it_('band', 'fail')]),
    mk(4, 'gray', [NOEST, it_('band', 'pass')]),
    mk(5, 'gray', [NOEST, it_('band', 'unknown')]),
  ];
  it('세 묶음이 순서대로, 모두 기본 접힘, 머리 "이름 n곳"', () => {
    seedFit(SET);
    wrap();
    const ids = [...screen.getByTestId('coverage-bottom').querySelectorAll('[data-testid^="coverage-bottom-"][data-count]')].map((e) => e.getAttribute('data-testid'));
    expect(ids).toEqual(BOTTOM_REASONS.map((r) => `coverage-bottom-${r}`));
    for (const r of BOTTOM_REASONS) expect(screen.getByTestId(`coverage-bottom-${r}-head`)).toHaveAttribute('aria-expanded', 'false');
    const flat = (s: string | null) => (s ?? '').replace(/\s/g, '');
    expect(flat(screen.getByTestId('coverage-bottom-no_band_trades-head').textContent)).toBe(flat(bottomGroupHead('no_band_trades', 2)));
    expect(flat(screen.getByTestId('coverage-bottom-no_estimate-head').textContent)).toBe(flat(bottomGroupHead('no_estimate', 1)));
    expect(flat(screen.getByTestId('coverage-bottom-no_data-head').textContent)).toBe(flat(bottomGroupHead('no_data', 1)));
    // 가격 묶음은 그대로(①만)
    expect(screen.getByTestId('coverage-group-met')).toHaveAttribute('data-count', '1');
    expect(screen.queryByTestId('coverage-group-unmet')).toBeNull();
  });
  it('누르면 펼쳐지고 그 묶음 단지만', () => {
    seedFit(SET);
    wrap();
    fireEvent.click(screen.getByTestId('coverage-bottom-no_band_trades-head'));
    expect(rowsIn('coverage-bottom-no_band_trades-list').map((e) => e.dataset.testid)).toEqual(['coverage-row-kapt:B2', 'coverage-row-kapt:B3']);
  });
  it('0곳 묶음은 숨긴다', () => {
    seedFit([SET[0]!, SET[3]!]);
    wrap();
    expect(screen.queryByTestId('coverage-bottom-no_band_trades')).toBeNull();
    expect(screen.queryByTestId('coverage-bottom-no_data')).toBeNull();
    expect(screen.getByTestId('coverage-bottom-no_estimate')).toBeInTheDocument();
  });
  it('범례 회색만 켜면 ③ "판단할 자료가 없는 단지"만 펼친 채로', () => {
    seedFit(SET, ['gray']);
    wrap();
    expect(screen.queryByTestId('coverage-groups')).toBeNull();
    expect(screen.getByTestId('coverage-bottom-no_data-head')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('coverage-bottom-no_estimate-head')).toHaveAttribute('aria-expanded', 'false');
    expect(rowsIn('coverage-bottom-no_data-list').length).toBe(1);
  });
  it('머리 글은 글자 예산 영역(coverage-list) 밖, 숫자는 data-role="name"', () => {
    seedFit(SET);
    wrap();
    const budget = document.querySelector('[data-text-budget="coverage-list"]')!;
    expect(budget.contains(screen.getByTestId('coverage-bottom'))).toBe(false);
    expect(screen.getByTestId('coverage-bottom-no_data-head').querySelector('[data-role="name"]')!.textContent).toBe(COVERAGE_COPY.priceGroupCount(1));
  });
  it('groupByPrice: bottom 칸이 없는 줄은 ③으로(옛 줄 호환)', () => {
    const g = groupByPrice([{ complexId: 'x', name: 'x', bjd: '1', assetType: 'apartment', status: 'gray', met: 0, check: 0, unmet: 0, unknown: 1, total: 0, percent: null, items: [] }]);
    expect(g.bottom.no_data.length).toBe(1);
  });
});
