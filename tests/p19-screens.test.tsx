/**
 * P19 화면 테스트(실제 public/data): A-2 S15 한계 안내·링크·전화 메모, A-1 목록 이름 원문 그대로(S15·S16),
 * A-3 학원 구성 보기·제외 스위치(S13 판정·카드, S16 참고 정보), B /dev/preset 4개 시나리오 → 시작 화면.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { applyPresetState, presetById, PRESETS } from '../src/dev/presets';
import { useAnalysisStore } from '../src/store/analysis';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { S15_SANCTION_LINK_TEXT } from '../src/pages/analyze/S15BrokersPage';
import { PHONE_MEMO_NOTE } from '../src/data/brokers';
import { getScreen } from '../src/screens';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderAt = (at: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [at] });
  render(<RouterProvider router={router} />);
  return router;
};
const T = { timeout: 15000 };

describe('P19 A-2 S15 중개사무소 한계 표기', () => {
  it('행정처분 안내·서울부동산정보광장 링크(쿼리 없음)·전화 메모 안내, 사무소 이름은 원문', async () => {
    applyPresetState(presetById('baseline').build());
    renderAt('/analyze/agents');
    const note = await screen.findByTestId('s15-sanction-note', {}, T);
    expect(note.textContent).toBe(
      '행정처분 이력은 이 자료에 없어서 반영하지 못했어요. 영업정지 상태인 곳만 뺐어요. 처분 이력은 서울부동산정보광장에서 확인해 주세요.',
    );
    const link = within(note).getByRole('link', { name: S15_SANCTION_LINK_TEXT });
    expect(link.getAttribute('href')).not.toMatch(/[?#]/);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toMatch(/noreferrer/);
    await waitFor(() => expect(screen.getAllByTestId('broker-row').length).toBeGreaterThan(0), T);
    // 은마 단지 안 사무소 중 "557-7677(15.06.22.변경)" 같은 원문 전화(10곳 더 보기 전 목록에 없을 수 있어 메모 줄 개수만 본다)
    const memos = screen.queryAllByTestId('broker-phone-memo');
    for (const m of memos) expect(m.textContent).toBe(PHONE_MEMO_NOTE);
    const names = screen.getAllByTestId('broker-name').map((n) => n.textContent);
    expect(names).toContain('금마로공인중개사사무소');
  });
  it('전화 칸에 번호가 여럿인 사무소(한양7 시나리오)에 메모 안내가 붙고 이름은 원문 그대로', async () => {
    applyPresetState(presetById('hanyang7_jeonse').build());
    renderAt('/analyze/agents');
    await waitFor(() => expect(screen.getAllByTestId('broker-row').length).toBeGreaterThan(0), T);
    const row = screen.getAllByTestId('broker-row').find((r) => r.getAttribute('data-id') === '11680-2022-00280')!;
    expect(row).toBeDefined();
    expect(within(row).getByTestId('broker-name').textContent).toBe('골드리얼티부동산중개법인주식회사');
    expect(within(row).getByTestId('broker-phone-memo').textContent).toBe(PHONE_MEMO_NOTE);
  });
});

describe('P19 A-1 S16 목록은 원문, 대본은 줄인 이름', () => {
  it('탭에는 원래 이름, 대본 인사에는 법인 형태를 뗀 이름', async () => {
    applyPresetState(presetById('hanyang7_jeonse').build());
    renderAt('/analyze/call-prep');
    const tabs = await screen.findByTestId('s16-tabs', {}, T);
    expect(tabs.textContent).toContain('골드리얼티부동산중개법인주식회사');
    const lines = await screen.findByTestId('script-lines', {}, T);
    const items = within(lines).getAllByRole('listitem').map((l) => l.textContent ?? '');
    expect(items[0]).toBe('안녕하세요, 골드리얼티부동산 맞으시죠?');
    for (const t of items) {
      expect(t).not.toMatch(/[+~/→㎡()]/);
      expect((t.match(/\?/g) ?? []).length).toBeLessThanOrEqual(1);
    }
  });
  it('S16 참고 정보에 학원 구성 보기(접힘·분야별)', async () => {
    applyPresetState(presetById('baseline').build());
    renderAt('/analyze/call-prep');
    // P20: 시나리오 1 첫 탭은 조건 안 단지라 은마 탭을 고른다
    await screen.findByTestId('s16-tabs', {}, T);
    fireEvent.click(screen.getAllByTestId('s16-tab').find((t) => t.textContent?.includes('은마'))!);
    const b = await screen.findByTestId('s16-academy-breakdown', {}, T);
    await waitFor(() => expect(within(b).getByTestId('s16-academy-breakdown-summary').textContent).toMatch(/^학원·교습소 1,195곳/), T);
    expect(within(b).getByTestId('s16-academy-breakdown-summary').textContent).toMatch(/^학원·교습소 1,195곳/);
    const fields = within(b).getByTestId('s16-academy-breakdown-fields');
    expect(fields.textContent).toMatch(/독서실 40곳/);
    expect(fields.textContent).toMatch(/직업기술 3곳/);
  });
});

describe('P19 A-3 S13 학원 제외 스위치', () => {
  it('기본 꺼짐(P18 숫자), 켜면 교육 조건 판정(이 동 만족 단지 수)이 바뀐다', async () => {
    const st = presetById('baseline').build();
    st.sections.preferences = { education: [{ key: 'academy', threshold: 200 }] };
    st.sections.map = { bjd: '1168010500' };
    applyPresetState(st);
    renderAt('/analyze/map?bjd=1168010500');
    const pass = await screen.findByTestId('dong-edu-pass-apartment', {}, T);
    const before = pass.textContent;
    const sw = screen.getByTestId('dong-academy-exclude-switch') as HTMLInputElement;
    expect(sw.checked).toBe(false);
    fireEvent.click(sw);
    expect(useAnalysisStore.getState().preferences.academyExclude).toBe(true);
    await waitFor(() => expect(screen.getByTestId('dong-edu-pass-apartment').textContent).not.toBe(before), T);
    const n = (t: string | null) => Number(/(\d+)곳/.exec(t ?? '')![1]);
    expect(n(screen.getByTestId('dong-edu-pass-apartment').textContent)).toBeLessThan(n(before));
  });
});

describe('P19 B /dev/preset', () => {
  for (const p of PRESETS) {
    it(`${p.name} → ${p.start} 화면`, async () => {
      const router = renderAt('/dev/preset');
      fireEvent.click(await screen.findByTestId(`preset-apply-${p.id}`, {}, T));
      await waitFor(() => expect(router.state.location.pathname).toBe(getScreen(p.start).path), T);
      await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(getScreen(p.start).title), T);
      const s = useAnalysisStore.getState();
      expect(s.favorites).toHaveLength(p.build().favorites.length);
      expect(s.callLogs).toHaveLength(p.build().callLogs.length);
    });
  }
  it('처음 상태로 지우기', async () => {
    applyPresetState(presetById('baseline').build());
    renderAt('/dev/preset');
    fireEvent.click(await screen.findByTestId('preset-clear', {}, T));
    const s = useAnalysisStore.getState();
    expect([s.favorites.length, s.contactPlan.length, s.callLogs.length, Object.keys(s.callPrep).length]).toEqual([0, 0, 0, 0]);
    expect(s.funding).toEqual({});
  });
});
