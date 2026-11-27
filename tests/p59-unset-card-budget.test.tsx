// @vitest-environment jsdom
/**
 * P59 D220 목적을 고르지 않은(unset) 카드도 글자 예산(inspector-complex 200자) 안 — 운영 캡처에서 은마 접힌 카드 217자를 찾았다
 * (P58 '공시지가 추이' 머리가 더해졌고, 줄이기(D190)는 목적 요약이 있는 카드에서만 돌았다). 실제 미래 사업 자료로 그려 잰다.
 */
import { createElement } from 'react';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashAppCard } from '../src/pages/analyze/S13MapPage';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { ensureProfile } from '../src/lib/conditionProfileStore';
import { classifyAll } from '../src/engine/fit';
import { countDataOf, readData } from './helpers/p31Data';
import { installFetch } from './helpers/smokeHarness';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';
import { TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';

const MAX = TEXT_BUDGET_AREA_MAX['inspector-complex']!;
afterAll(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P59 목적 unset 카드 글자 예산', () => {
  it('은마(계획 사업 있음) · 목적 unset · 실거주·전세·월세: 200자 안, 줄이기가 돌았음', async () => {
    installFetch();
    useMapStore.setState({ selected: null, future: { status: 'ready', file: readData<never>('gangnam', 'future-projects.json') } });
    const id = 'kapt:A13583507';
    for (const use of ['live', 'jeonse', 'wolse'] as const) {
      act(() => {
        useAnalysisStore.setState({ ...emptySections(), conditionProfile: null, purpose: 'unset' });
        useAnalysisStore.setState((s) => ({ listing: { ...s.listing, assetTypes: ['apartment', 'officetel'], use }, funding: { ...s.funding, totalAssetsMan: 250000 } }));
      });
      const all = classifyAll(ensureProfile(), countDataOf(useAnalysisStore.getState())).value;
      const r = all.byId[id]!;
      const meta = all.meta[id]!;
      const pt = { complexId: id, assetType: meta.assetType, name: meta.name, bjd: meta.bjd, lon: 127.0635, lat: 37.4995, coord: 'origin' as const, originId: null, status: r.status, pnu: null };
      render(
        createElement(
          MemoryRouter,
          null,
          createElement(
            'div',
            { 'data-text-budget': 'inspector-complex' },
            createElement(DashAppCard, { p: pt, row: undefined, gosi: null, mode: use, band: '30', edu: undefined, eduFile: null, fit: r, fitTrace: null, households: 4424, dongName: '대치동', estimateAsOf: '2026-10', areaHead: { bands: ['20', '30'], kapt: true } } as never),
          ),
        ),
      );
      await new Promise((res) => setTimeout(res, 300));
      expect(screen.queryByTestId('card-top-summary')).toBeNull();
      const c = netChars(measureTextBudget(document).find((x) => x.area === 'inspector-complex')!);
      expect(c, use).toBeLessThanOrEqual(MAX);
      const probe = screen.getByTestId('card-budget-probe');
      // 요약에만 쓰는 2·4단계는 건너뛴다(0·1·3·5·6만)
      expect(['0', '1', '3', '5', '6']).toContain(probe.getAttribute('data-squeeze'));
      cleanup();
    }
  }, 120_000);
});
