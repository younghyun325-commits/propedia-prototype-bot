/**
 * P48 D128 조건 맞춤순 가격 묶음: 세 묶음(가격이 맞아요·가격 확인이 필요해요·가격이 안 맞아요)이 신호등 가격 결과와 같음, 묶음 안 정렬은 D126 그대로,
 * ③ 기본 접힘, 0곳 묶음 머리 숨김, 범례 필터 뒤 0곳이면 숨김, 회색 묶음 그대로, 충족률 분모 불변(D125).
 * 실제 자료: 시나리오 1(+역 가까움·신축·대단지 꼭)과 시나리오 3의 묶음별 곳 수(P48_PRINT=1이면 앞 5줄·빨강 까닭 출력 — 보고서용).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  compareCoverage,
  coverageGroups,
  coverageList,
  coverageOf,
  groupByPrice,
  priceGroup,
  priceGroupOf,
  priceResultOfFit,
  PRICE_GROUPS,
  splitCoverage,
  type CoverageRow,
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
import { BOTTOM_GROUP_TEXT, COVERAGE_COPY, PRICE_GROUP_TEXT } from '../src/lib/coverageCopy';
import { resetCoverageShown } from '../src/features/map/panel/coverageShown';
import { installFetch } from './helpers/smokeHarness';
import { forbiddenIn } from '../src/lib/wording';

const item = (key: FitItem['key'], verdict: FitItem['verdict']): FitItem => ({ key, verdict, severity: 'none', fact: 'f' });
const res = (status: FitStatus, items: FitItem[]): FitResult => ({ status, band: '30', items, priceBasis: 'maxPrice', priceLimitMan: 1, perBand: [] });

describe('P48 priceGroupOf', () => {
  it('가격 pass → 맞아요, partial·판정 못함(예산 없음) → 확인 필요, fail → 안 맞아요', () => {
    expect(priceGroupOf(coverageOf(res('green', [item('price', 'pass')]), 'apartment'))).toBe('met');
    expect(priceGroupOf(coverageOf(res('blue', [item('price', 'pass')]), 'apartment'))).toBe('met');
    expect(priceGroupOf(coverageOf(res('yellow', [item('price', 'partial')]), 'apartment'))).toBe('check');
    expect(priceGroupOf(coverageOf(res('yellow', [item('price', 'unknown'), item('budget', 'unknown')]), 'apartment'))).toBe('check');
    expect(priceGroupOf(coverageOf(res('red', [item('price', 'fail')]), 'apartment'))).toBe('unmet');
  });
  it('묶음은 신호등 판정의 가격 줄 그대로(다시 계산하지 않음) — 빨강이어도 가격이 맞으면 ①', () => {
    const all: FitAll = {
      byId: { a: res('red', [item('price', 'pass'), item('pref.new_5y', 'fail')]) },
      meta: { a: { bjd: '1', assetType: 'apartment', name: 'A' } },
    };
    expect(priceGroup(all, 'a')).toBe('met');
    expect(priceGroup(all, 'none')).toBeNull();
  });
  it("가격 줄이 없거나(고른 평형대 거래 없음) 추정 시세가 없으면 'nodata' — 맨 아래 묶음으로", () => {
    expect(priceResultOfFit(res('red', [item('band', 'fail')]))).toBe('nodata');
    expect(priceResultOfFit(res('gray', [{ ...item('price', 'unknown'), fact: NO_ESTIMATE_FACT }]))).toBe('nodata');
    expect(priceResultOfFit(res('yellow', [item('price', 'unknown'), item('budget', 'unknown')]))).toBe('check');
  });
});

describe('P48 groupByPrice', () => {
  type RowIn = { name: string; price: FitItem['verdict']; status: FitStatus; percent?: number };
  const row = (o: RowIn): CoverageRow => {
    const c = coverageOf(res(o.status, [item('price', o.price), item('band', 'pass')]), 'apartment');
    return { complexId: o.name, name: o.name, bjd: '1', assetType: 'apartment', status: o.status, ...c, ...(o.percent !== undefined ? { percent: o.percent } : {}) };
  };
  const rows = [
    row({ name: '가', price: 'pass', status: 'green' }),
    row({ name: '나', price: 'fail', status: 'red' }),
    row({ name: '다', price: 'partial', status: 'yellow' }),
    row({ name: '라', price: 'pass', status: 'red', percent: 90 }),
    row({ name: '마', price: 'unknown', status: 'gray' }),
    row({ name: '바', price: 'pass', status: 'blue' }),
  ].sort(compareCoverage);
  const g = groupByPrice(rows);
  it('세 묶음 + 회색, 합 = 전체, 회색은 splitCoverage와 같음', () => {
    expect(g.met.map((r) => r.name).sort()).toEqual(['가', '라', '바']);
    expect(g.check.map((r) => r.name)).toEqual(['다']);
    expect(g.unmet.map((r) => r.name)).toEqual(['나']);
    expect(g.gray.map((r) => r.name)).toEqual(splitCoverage(rows).gray.map((r) => r.name));
    expect(g.met.length + g.check.length + g.unmet.length + g.gray.length).toBe(rows.length);
  });
  it('묶음 안 순서 = D126 정렬 그대로(원래 목록에서의 상대 순서)', () => {
    for (const k of PRICE_GROUPS) {
      const idx = g[k].map((r) => rows.indexOf(r));
      expect([...idx].sort((a, b) => a - b)).toEqual(idx);
      expect([...g[k]].sort(compareCoverage)).toEqual(g[k]);
    }
  });
  it('충족률 분모·계산(D125) 그대로 — 묶음으로 나눠도 줄 값은 같은 객체', () => {
    for (const k of PRICE_GROUPS) for (const r of g[k]) expect(rows).toContain(r);
    expect(g.met.find((r) => r.name === '가')!.total).toBe(3); // 가격·집 종류·평형대
  });
  it('묶음 이름·안내에 순위·추천 말이 없다', () => {
    for (const t of Object.values(PRICE_GROUP_TEXT)) {
      expect(forbiddenIn(t)).toEqual([]);
      expect(t).not.toMatch(/위|순위|추천|점수|가중/);
    }
  });
});

const NOW = '2026-11-24T00:00:00.000Z';
const fitOf = (s: AnalysisSections) => classifyAll(applyDerive(profileFromSections(s, { now: NOW, batchId: 'p48' }), { now: NOW }).profile, countDataOf(s)).value;
const withMust = (s: AnalysisSections, ids: string[]): AnalysisSections => ({
  ...s,
  conditions: { ...s.conditions, preferences: [...new Set([...(s.conditions.preferences ?? []), ...ids])] },
});

describe('P48 실제 자료', () => {
  const cases: [string, AnalysisSections][] = [
    ['시나리오 1', PRESETS.find((p) => p.id === 'baseline')!.build().sections],
    ['시나리오 1 + 역 가까움·신축·대단지 꼭', withMust(PRESETS.find((p) => p.id === 'baseline')!.build().sections, ['station_near', 'new_5y', 'large_complex'])],
    ['시나리오 3', PRESETS.find((p) => p.id === 'officetel_wolse')!.build().sections],
  ];
  for (const [name, s] of cases)
    it(`${name}: 세 묶음 + 회색 = 전체, 묶음마다 가격 결과 그대로, 분모 = 목록과 같음`, () => {
      const all = fitOf(s);
      const list = coverageList(all);
      const g = coverageGroups(all);
      expect(g.met.length + g.check.length + g.unmet.length + g.gray.length).toBe(list.length);
      for (const k of PRICE_GROUPS) for (const r of g[k]) expect(priceGroup(all, r.complexId)).toBe(k);
      // 가격이 맞아요 = 신호등 가격 pass, 초록·파랑은 모두 여기에
      for (const r of list) if (r.status === 'green' || r.status === 'blue') expect(priceGroupOf(r)).toBe('met');
      // 맨 아래 묶음 = 신호등 회색 + 가격 줄이 없는(추정 없음·고른 평형대 거래 없음) 단지
      for (const r of list) if (r.status === 'gray') expect(g.gray).toContain(r);
      for (const r of g.gray) expect(r.status === 'gray' || priceGroup(all, r.complexId) === 'nodata').toBe(true);
      // 확인 필요 = 가격 걸침 + 예산·가격 기준이 아직 없는 판정 못함만
      for (const r of g.check) {
        const p = all.byId[r.complexId]!.items.find((i) => i.key === 'price')!;
        expect(p.verdict === 'partial' || p.verdict === 'unknown').toBe(true);
      }
      if (process.env.P48_PRINT) {
        const line = (r: CoverageRow) => {
          const bad = r.items.filter((i) => i.result === 'unmet').map((i) => i.label);
          return `${r.name}(${r.status}) ${r.met}/${r.total} ${r.percent}% 판정못함${r.unknown} 안맞음[${bad.join(',')}]`;
        };
        console.log(`\n## ${name}: met ${g.met.length} · check ${g.check.length} · unmet ${g.unmet.length} · gray ${g.gray.length}`);
        console.log(`P47 앞 10줄(묶기 전): ${splitCoverage(list).main.slice(0, 10).map(line).join(' | ')}`);
        for (const k of PRICE_GROUPS) console.log(`${k} 앞 5줄: ${g[k].slice(0, 5).map(line).join(' | ')}`);
        const tally: Record<string, number> = {};
        for (const r of g.gray) {
          const fit = all.byId[r.complexId]!;
          const k = `${r.status}:${fit.items.find((i) => i.key === 'price') ? '추정 없음' : '가격 줄 없음(평형대)'}`;
          tally[k] = (tally[k] ?? 0) + 1;
        }
        console.log(`맨 아래 묶음 내역: ${JSON.stringify(tally)}`);
      }
    });
});

// ── 화면 ──────────────────────────────
const D1 = '1168010100';
const mk = (i: number, status: FitStatus, price: FitItem['verdict']) => ({
  id: `kapt:Q${i}`,
  name: `단지${i}`,
  status,
  items: [item('price', price), item('band', 'pass')],
});
const seedFit = (list: ReturnType<typeof mk>[]) => {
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
    fitFilter: [],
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

describe('P48 화면: 가격 묶음', () => {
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
  it('① ② 펼침 · ③ 접힘(aria-expanded), 머리 "가격이 맞아요 n곳", 회색 묶음은 맨 아래 그대로', () => {
    seedFit([mk(1, 'green', 'pass'), mk(2, 'yellow', 'partial'), mk(3, 'red', 'fail'), mk(4, 'red', 'fail'), mk(5, 'gray', 'unknown')]);
    wrap();
    const heads = PRICE_GROUPS.map((g) => screen.getByTestId(`coverage-group-${g}-head`));
    expect(heads.map((h) => h.getAttribute('aria-expanded'))).toEqual(['true', 'true', 'false']);
    expect(heads[0]!.textContent).toBe(`${PRICE_GROUP_TEXT.met}${COVERAGE_COPY.priceGroupCount(1)}`);
    expect(heads[2]!.textContent).toContain('2곳');
    expect(screen.queryByTestId('coverage-list-unmet')).toBeNull();
    fireEvent.click(heads[2]!);
    expect(screen.getByTestId('coverage-list-unmet').querySelectorAll('[data-testid^="coverage-row-"]').length).toBe(2);
    // 회색은 묶음 셋에 없고 맨 아래 접힌 묶음에만
    expect(screen.getByTestId('coverage-groups').querySelector('[data-status="gray"]')).toBeNull();
    // P49 D135: 맨 아래는 까닭 묶음(이 회색은 평형대 거래·추정 줄이 있어 ③)
    expect(screen.getByTestId('coverage-bottom-no_data-head').textContent).toBe(`${BOTTOM_GROUP_TEXT.no_data}${COVERAGE_COPY.priceGroupCount(1)}`);
    // 순서: 묶음 셋 → 맨 아래 까닭 묶음
    const all = [...document.querySelectorAll('[data-testid^="coverage-group-"][data-count], [data-testid="coverage-bottom"]')].map((e) => e.getAttribute('data-testid'));
    expect(all).toEqual(['coverage-group-met', 'coverage-group-check', 'coverage-group-unmet', 'coverage-bottom']);
  });
  it('0곳 묶음은 머리를 보이지 않는다', () => {
    seedFit([mk(1, 'green', 'pass'), mk(3, 'red', 'fail')]);
    wrap();
    expect(screen.queryByTestId('coverage-group-check')).toBeNull();
    expect(screen.getByTestId('coverage-group-met')).toBeInTheDocument();
    expect(screen.getByTestId('coverage-group-unmet')).toBeInTheDocument();
  });
  it('범례 필터 뒤 0곳인 묶음은 머리를 숨긴다', () => {
    seedFit([mk(1, 'green', 'pass'), mk(2, 'yellow', 'partial'), mk(3, 'red', 'fail')]);
    useAppLayer.setState({ fitFilter: ['red'] });
    wrap();
    expect(screen.queryByTestId('coverage-group-met')).toBeNull();
    expect(screen.queryByTestId('coverage-group-check')).toBeNull();
    expect(screen.getByTestId('coverage-group-unmet-head').textContent).toContain('1곳');
  });
  it('묶음 접힘은 저장하지 않는다(다시 그리면 ③ 다시 접힘)', () => {
    seedFit([mk(3, 'red', 'fail')]);
    wrap();
    fireEvent.click(screen.getByTestId('coverage-group-unmet-head'));
    expect(screen.getByTestId('coverage-group-unmet-head')).toHaveAttribute('aria-expanded', 'true');
    cleanup();
    wrap();
    expect(screen.getByTestId('coverage-group-unmet-head')).toHaveAttribute('aria-expanded', 'false');
    expect(localStorage.getItem('propedia-ui') ?? '').not.toContain('unmet');
  });
});
