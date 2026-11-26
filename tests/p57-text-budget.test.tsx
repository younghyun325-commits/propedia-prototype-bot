/**
 * P57 카드 글자 예산(inspector-complex 200자) 그대로: "주변 사업 조감도"는 "계획대로 되면" 섹션 **안**(접힌 기본 상태에는 그려지지 않음)이라
 * 조감도 기록이 있어도 접힌 카드 글자 수가 기록 없을 때와 같다(P56 기준과 같거나 작음). 가짜 조감도 기록은 이 파일 안에서만(미래 자료 응답 바꿔치기 대신 store에 넣음).
 */
import { createElement } from 'react';
import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashAppCard } from '../src/pages/analyze/S13MapPage';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { ensureProfile } from '../src/lib/conditionProfileStore';
import { classifyAll } from '../src/engine/fit';
import { countDataOf } from './helpers/p31Data';
import { installFetch } from './helpers/smokeHarness';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';
import { TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';
import type { FutureProjectsFile, FutureRenderingOut } from '../src/data/future';

const MAX = TEXT_BUDGET_AREA_MAX['inspector-complex']!;
const EUNMA = 'kapt:A13583507';
const FUTURE = JSON.parse(fs.readFileSync('public/data/gangnam/future-projects.json', 'utf8')) as FutureProjectsFile;
const R: FutureRenderingOut = { id: 'r-test', title: '검사용 조감도 페이지', publisher: '서울특별시', url: 'https://news.seoul.go.kr/test', date: null, rights: 'link_only', image: null, permission_scope: null, caption_note: '초안', added_by: 'claude', confirmed: false };
const WITH = { ...FUTURE, projects: FUTURE.projects.map((p) => (p.id === 'daechi-eunma' ? { ...p, renderings: [R] } : p)) };

let fit: ReturnType<typeof classifyAll>['value'];
beforeAll(() => {
  installFetch();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null, purpose: 'remote_investor' });
  useAnalysisStore.setState((s) => ({ listing: { ...s.listing, use: 'jeonse' }, funding: { ...s.funding, totalAssetsMan: 250000 } }));
  fit = classifyAll(ensureProfile(), countDataOf(useAnalysisStore.getState())).value;
}, 120_000);
afterAll(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const card = () => {
  const r = fit.byId[EUNMA]!;
  const m = fit.meta[EUNMA]!;
  const pt = { complexId: EUNMA, assetType: m.assetType, name: m.name, bjd: m.bjd, lon: 127.0635, lat: 37.4995, coord: 'origin' as const, originId: null, status: r.status, pnu: null };
  return render(
    createElement(
      MemoryRouter,
      null,
      createElement('div', { 'data-text-budget': 'inspector-complex' }, createElement(DashAppCard, { p: pt, row: undefined, gosi: null, mode: 'jeonse', band: '30', edu: undefined, eduFile: null, fit: r, fitTrace: null, households: 4424, dongName: '대치동', estimateAsOf: '2026-10', areaHead: { bands: ['30'], kapt: true } } as never)),
    ),
  );
};
const chars = () => netChars(measureTextBudget(document).find((x) => x.area === 'inspector-complex')!);

describe('P57 카드 글자 예산 그대로', () => {
  it('조감도 기록이 있어도 접힌 카드 글자 수가 같고 200자 안, 펼치면 "주변 사업 조감도"가 섹션 안에', async () => {
    act(() => useMapStore.setState({ selected: null, future: { status: 'ready', file: FUTURE } }));
    card();
    await new Promise((r) => setTimeout(r, 300));
    const before = chars();
    cleanup();
    act(() => useMapStore.setState({ selected: null, future: { status: 'ready', file: WITH as FutureProjectsFile } }));
    card();
    await new Promise((r) => setTimeout(r, 300));
    const after = chars();
    expect(after).toBe(before);
    expect(after).toBeLessThanOrEqual(MAX);
    expect(screen.queryByTestId('nearby-renderings')).toBeNull();
    fireEvent.click(screen.getByTestId('dash-sec-plan-head'));
    await waitFor(() => expect(screen.getByTestId('nearby-renderings')).toBeInTheDocument());
    expect(screen.getByTestId('dash-sec-plan').contains(screen.getByTestId('nearby-renderings'))).toBe(true);
  }, 60_000);
});
