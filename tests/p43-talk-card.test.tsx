/**
 * P43 D-3 대화 준비 카드.
 * - 물어볼 것 = lib/callScript defaultQuestions(P18 규칙) 그대로, 체크(물어봤음)는 store interestAsked에 저장
 * - 내 조건 요약 이름 = domain/conditionForm conditionLabel 그대로(활용 방식·집 종류·평형대/오피스텔 면적·관심 동 + 꼭 원하는 선호)
 * - 돈 정보는 기본 끔(요약·대본·전체 복사 어디에도 없음). 켜면 보유 자산(합계)을 구간(lib/quickStart ASSET_RANGES)으로만, 정확한 금액 없음
 * - 통화 대본은 접힘, [전체 복사] = 물어볼 것 + 내 조건 요약 + 대본, 대화 기록은 P18 callLogs 그대로(날짜·사무소·메모·다음 연락)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { talkModel, TALK_SUMMARY_KEYS } from '../src/features/interest/talkModel';
import { defaultQuestions } from '../src/lib/callScript';
import { conditionLabel } from '../src/domain/conditionForm';
import { profileFromSections } from '../src/engine/conditions/profile';
import { PRESETS, applyPresetState, presetById, type PresetId } from '../src/dev/presets';
import { listingUse, useAnalysisStore } from '../src/store/analysis';
import { TALK_COPY, assetRangeText } from '../src/lib/interestCopy';
import { ASSET_RANGES, assetRangeLabel } from '../src/lib/quickStart';
import { buildRoutes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useUiPrefs } from '../src/store/uiPrefs';
import type { CallLog } from '../src/store/contacts';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const NOW = '2026-11-23T00:00:00.000Z';
function modelFor(presetId: PresetId, moneyOn: boolean) {
  const st = presetById(presetId).build();
  const s = st.sections;
  const profile = profileFromSections(s, { now: NOW, batchId: 'p43' });
  const types = s.listing.assetTypes ?? ['apartment'];
  return {
    st,
    m: talkModel({
      placeName: '표본단지',
      bandLabel: '30평대',
      assetType: types.includes('apartment') ? 'apartment' : 'officetel',
      use: listingUse(s),
      hasProject: false,
      profile,
      moneyOn,
      loanPlanned: s.funding.loanChoice === 'use',
    }),
    profile,
  };
}
const exactMoney = (n: number) => [String(n), n.toLocaleString('ko-KR')];

describe('P43 D-3 대화 준비(순수, 시나리오 1·3)', () => {
  for (const id of ['baseline', 'officetel_wolse'] as const)
    it(`${id}: 물어볼 것 = P18 규칙, 요약 이름 = conditionForm, 돈 정보 기본 끔`, () => {
      const { st, m, profile } = modelFor(id, false);
      const s = st.sections;
      const types = s.listing.assetTypes ?? ['apartment'];
      expect(m.questions).toEqual(defaultQuestions({ use: listingUse(s), hasProject: false, assetType: types.includes('apartment') ? 'apartment' : 'officetel' }));
      const labels = m.summary.map((x) => x.label);
      for (const k of TALK_SUMMARY_KEYS) {
        const shown = !(k === 'regions.band' && !types.includes('apartment')) && !(k === 'regions.officetelBand' && !types.includes('officetel'));
        expect(labels.includes(conditionLabel(k))).toBe(shown);
      }
      expect(labels).toContain(TALK_COPY.mustLabel);
      expect(labels).not.toContain(TALK_COPY.moneyLabel);
      const assets = profile.fields['funding.totalAssetsMan']?.value as number | null;
      const all = m.copyAll;
      if (assets) for (const t of exactMoney(assets)) expect(all).not.toContain(t);
      expect(all).not.toMatch(/예산|보유 자산|연소득|억/);
      expect(m.script.join('\n')).not.toMatch(/예산|대출을 함께/);
      expect(all).toContain(`[${TALK_COPY.questions}]`);
      expect(all).toContain(`1. ${m.questions[0]!.text}`);
      expect(all).toContain(`[${TALK_COPY.mine}]`);
      expect(all).toContain(`[${TALK_COPY.script}]`);
    });
  it('켜면 보유 자산(합계)을 구간으로만(정확한 금액 없음), 대출은 "함께 쓸 계획" 한 줄만', () => {
    const { m, profile } = modelFor('baseline', true);
    const assets = profile.fields['funding.totalAssetsMan']?.value as number;
    const range = assetRangeText(assets)!;
    expect(ASSET_RANGES.map(assetRangeLabel)).toContain(range);
    expect(m.summary.find((x) => x.label === TALK_COPY.moneyLabel)!.value).toBe(range);
    for (const t of exactMoney(assets)) expect(m.copyAll).not.toContain(t);
    expect(m.script.join('\n')).toContain('예산은');
  });
  it('구간 경계(config 값): 아래 포함·위 미포함, 가장 아래보다 적으면 없음', () => {
    expect(assetRangeText(ASSET_RANGES[0]!.lowMan)).toBe(assetRangeLabel(ASSET_RANGES[0]!));
    expect(assetRangeText(ASSET_RANGES[1]!.lowMan)).toBe(assetRangeLabel(ASSET_RANGES[1]!));
    expect(assetRangeText(ASSET_RANGES[0]!.lowMan - 1)).toBeNull();
    expect(assetRangeText(null)).toBeNull();
  });
  it('네 시나리오 모두 대본이 만들어지고 사무소 이름 없이 "안녕하세요."로 시작', () => {
    for (const p of PRESETS) {
      const { m } = modelFor(p.id, false);
      expect(m.script[0]).toBe('안녕하세요.');
    }
  });
});

describe('P43 D-3 대화 준비 카드(실제 화면)', () => {
  beforeEach(() => {
    resetAllDataCaches();
    localStorage.clear();
    installFetch();
    useUiPrefs.getState().reload();
    useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [], interestOnly: false, brokerDots: [] });
    useMapStore.setState({ selected: null });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => undefined) }, configurable: true });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  it('체크 저장 · 7개 + 더 보기 · 대본 접힘 · 돈 켬/끔 · 전체 복사 · 대화 기록', async () => {
    const st = presetById('baseline').build();
    const fav = st.favorites.find((x) => x.kind === 'complex')!;
    const log: CallLog = {
      id: 'L1', brokerId: 'NOPE', complexKey: fav.key, callDate: '2026-11-20', listing: null, askingMan: null, unitDong: '', unitFloor: '', unitFacing: '',
      areaM2: null, moveIn: '', maintenanceMan: null, tenant: null, tenantDepositMan: null, tenantRentMan: null, tenantEnd: '', lien: null,
      memo: '주말에 다시 연락', nextContactDate: '2026-11-25', createdAt: NOW,
    };
    applyPresetState({ ...st, callLogs: [log] });
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/?sel=${encodeURIComponent(`cx:${fav.id}`)}`] });
    render(<RouterProvider router={r} />);
    await screen.findByTestId('interest-flow', {}, { timeout: 20_000 });
    fireEvent.click(screen.getByTestId('flow-card-3-toggle'));
    const body = await screen.findByTestId('talk-body', {}, { timeout: 20_000 });
    const qs = within(body).getAllByTestId('talk-question');
    expect(qs).toHaveLength(7);
    fireEvent.click(within(body).getByTestId('talk-more'));
    const all = within(body).getAllByTestId('talk-question');
    expect(all.length).toBeGreaterThan(7);
    fireEvent.click(within(all[1]!).getByTestId('talk-asked'));
    expect(useAnalysisStore.getState().interestAsked[fav.key]).toEqual([all[1]!.dataset.id]);
    expect(JSON.parse(localStorage.getItem('propedia-analysis-v1')!).state.interestAsked[fav.key]).toEqual([all[1]!.dataset.id]);
    expect(screen.getByTestId('flow-card-3-count').textContent).toBe(TALK_COPY.askedShort(1));
    // 대본은 접힘
    expect(within(body).getByTestId('talk-script').dataset.open).toBe('0');
    // 돈 정보 기본 끔
    expect(within(body).getByTestId('talk-money').getAttribute('aria-checked')).toBe('false');
    expect(within(body).queryAllByTestId('talk-summary-line').map((x) => x.dataset.label)).not.toContain(TALK_COPY.moneyLabel);
    fireEvent.click(within(body).getByTestId('talk-copy-all'));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalled());
    const copied = (navigator.clipboard.writeText as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0] as string;
    expect(copied).toContain(`[${TALK_COPY.questions}]`);
    expect(copied).not.toMatch(/예산|보유 자산/);
    fireEvent.click(within(body).getByTestId('talk-money'));
    expect(within(body).getAllByTestId('talk-summary-line').map((x) => x.dataset.label)).toContain(TALK_COPY.moneyLabel);
    // 대화 기록(P18 형식 그대로)
    const logEl = within(body).getByTestId('talk-log');
    expect(logEl.textContent).toContain('2026-11-20');
    expect(logEl.textContent).toContain('주말에 다시 연락');
    expect(logEl.textContent).toContain(TALK_COPY.nextContact('11-25'));
    expect(within(body).getByTestId('talk-log-add').getAttribute('href')).toBe('/pro/analyze/call-log');
  });
});
