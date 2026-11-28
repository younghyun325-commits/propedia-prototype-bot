/**
 * P49 C-2 단지 카드 "계획대로 되면" 섹션: 관련 사업이 있을 때만, 자리(좋은 점·아쉬운 점 바로 아래), 머리 요약, 사업마다 5줄 이하,
 * 3D 단추(가능할 때 = 계획 보기 + 3D, 아니면 계획 보기 2D), 사업 카드 보기, 고정 문구, 자료 대기 한 줄, 글자 예산 plan-outlook 120자.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashAppCard } from '../src/pages/analyze/S13MapPage';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { setCondition } from '../src/lib/conditionProfileStore';
import { PLAN_OUTLOOK_COPY as C } from '../src/lib/prosConsCopy';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';
import { TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';
import { installFetch } from './helpers/smokeHarness';
import type { FitResult } from '../src/engine/fit';
import type { FutureProjectsFile } from '../src/data/future';
import { loadComplexPoints } from '../scripts/lib/complexPoints';

const ROOT = path.resolve(__dirname, '..');
const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/future-projects.json'), 'utf8')) as FutureProjectsFile;
const pts = loadComplexPoints(ROOT).points;
const ptOf = (id: string): AppPoint => ({ ...pts.find((p) => p.complexId === id)!, pnu: null });
const EUNMA = ptOf('kapt:A13583507');
// P61-2: 래미안 레벤투스(kapt:A10019854)는 도곡개포한신 구역이 그려지며 1km 안에 사업이 생겨 세곡동 단지로 바꿈
const NONE = ptOf('kapt:A13519001'); // 강남신동아파밀리에1단지(1km 안 사업 없음)
const fit: FitResult = { status: 'red', band: '30', items: [{ key: 'band', verdict: 'pass', severity: 'none', fact: '' }], priceBasis: 'maxPrice', priceLimitMan: 1, perBand: [] };
const card = (p: AppPoint) =>
  render(
    <MemoryRouter>
      <div data-text-budget="inspector-complex">
        <DashAppCard p={p} row={undefined} gosi={null} mode="live" band="30" edu={undefined} eduFile={null} fit={fit} fitTrace={null} households={4424} dongName="대치동" />
      </div>
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  setCondition('funding.totalAssetsMan', 120000, 'user');
  useMapStore.setState({ selected: null, future: { status: 'ready', file }, futureView: 'now', view: null, projectZones: {}, buildings: { status: 'none' } as never, webgl2: false });
  useAppLayer.setState({ bjd: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P49 계획대로 되면 섹션', () => {
  it('관련 사업이 없으면 섹션 없음', () => {
    card(NONE);
    expect(screen.queryByTestId('dash-sec-plan')).toBeNull();
  });
  it('미래 자료가 아직 없으면 섹션 없음', () => {
    useMapStore.setState({ future: { status: 'checking', file: null } });
    card(EUNMA);
    expect(screen.queryByTestId('dash-sec-plan')).toBeNull();
  });
  it('은마: 좋은 점·아쉬운 점 바로 아래, 기본 접힘, 머리 "은마아파트 재건축 · 3/9단계"', () => {
    card(EUNMA);
    const secs = [...screen.getByTestId('dash-card-sections').querySelectorAll(':scope > section')].map((s) => s.getAttribute('data-testid'));
    // P54 D172 "나에게 중요한 것"이 맨 위(좋은 점·아쉬운 점 바로 위)
    expect(secs.slice(0, 4)).toEqual(['dash-sec-purpose', 'dash-sec-proscons', 'dash-sec-plan', 'dash-sec-fit']);
    expect(screen.getByTestId('dash-sec-plan')).toHaveAttribute('data-open', '0');
    expect(screen.getByTestId('dash-sec-plan-summary').textContent).toBe('은마아파트 재건축 · 3/9단계');
  });
  it('펼치면 사업마다 5줄 이하(어떤 사업·지금·계획 숫자·구역 안/거리·단추), 고정 문구', () => {
    card(EUNMA);
    fireEvent.click(screen.getByTestId('dash-sec-plan-head'));
    const item = screen.getAllByTestId('plan-item')[0]!;
    expect(item.querySelectorAll(':scope > p, :scope > div').length).toBeLessThanOrEqual(5);
    expect(within(item).getByTestId('plan-what').textContent).toBe('어떤 사업: 재건축(은마아파트 재건축)');
    expect(within(item).getByTestId('plan-stage').textContent).toBe(`${C.now(3, 9, '정비구역 지정·정비계획 결정')} · ${C.left(6)}`);
    expect(within(item).getAllByTestId('plan-number').map((n) => n.dataset.key)).toEqual(['max_floors', 'households', 'far_percent', 'area_m2']);
    expect(within(item).getByTestId('plan-inside').textContent).toBe(C.inside);
    expect(screen.getByTestId('plan-footer').textContent).toBe(C.footer);
  });
  it('3D를 켤 수 없으면 [계획대로 지어지면 지도에서 보기] → 계획 보기만', () => {
    card(EUNMA);
    fireEvent.click(screen.getByTestId('dash-sec-plan-head'));
    fireEvent.click(screen.getByTestId('plan-2d'));
    expect(useMapStore.getState().futureView).toBe('plan');
    expect(useMapStore.getState().view).toBeNull();
  });
  it('3D를 켤 수 있으면 [계획대로 지어지면 3D로 보기] → 계획 보기 + 3D', () => {
    useMapStore.setState({ buildings: { status: 'ready', dongs: ['1168010600'] } as never, webgl2: true });
    useAppLayer.setState({ bjd: '1168010600' });
    card(EUNMA);
    fireEvent.click(screen.getByTestId('dash-sec-plan-head'));
    fireEvent.click(screen.getByTestId('plan-3d'));
    expect(useMapStore.getState().futureView).toBe('plan');
    expect(useMapStore.getState().view).toBe('3d');
  });
  it('[사업 카드 보기] → 그 사업 카드(sel=future:…)', () => {
    card(EUNMA);
    fireEvent.click(screen.getByTestId('dash-sec-plan-head'));
    fireEvent.click(screen.getByTestId('plan-card'));
    expect(useMapStore.getState().selected).toEqual({ kind: 'future', id: 'daechi-eunma' });
  });
  it('자료 대기 사업(지금 지도 사업 도형을 앎) → "계획 숫자가 아직 정리되지 않았어요" 한 줄', () => {
    const zone = file.projects.find((p) => p.id === 'daechi-eunma')!.zone;
    useMapStore.setState({ future: { status: 'ready', file: { ...file, projects: [] } }, projectZones: { 'ilwon-daecheong-north-moatown': zone } });
    card(EUNMA);
    fireEvent.click(screen.getByTestId('dash-sec-plan-head'));
    expect(screen.getByTestId('plan-pending').textContent).toBe(C.pending);
    expect(screen.queryByTestId('plan-numbers')).toBeNull();
  });
  it('글자 예산: 펼친 plan-outlook ≤ 120자, 접힌 카드 inspector-complex ≤ 200자', () => {
    card(EUNMA);
    expect(netChars(measureTextBudget(document).find((m) => m.area === 'inspector-complex')!)).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['inspector-complex']!);
    fireEvent.click(screen.getByTestId('dash-sec-plan-head'));
    expect(netChars(measureTextBudget(document).find((m) => m.area === 'plan-outlook')!)).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['plan-outlook']!);
  });
});
