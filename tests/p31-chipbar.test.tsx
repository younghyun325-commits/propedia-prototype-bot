/**
 * P31 C 조건 칩 바: S12·S13·S14 맨 위(S13은 지도 위 줄), 출처 아이콘 + 글자, 점선/실선, 자물쇠 "고정",
 * 키보드(←/→·Home·End, Enter·클릭으로 편집 창, Esc로 닫으면 칩으로 포커스), 요약 버튼 접힘, 편집 창 role=dialog, axe 위반 0.
 * 다른 분석 화면은 요약 패널의 작은 칩 목록.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useAnalysisStore } from '../src/store/analysis';
import { SOURCE_LABEL } from '../src/lib/conditionChips';

/** tests/a11y.test.tsx와 같은 이유로 끄는 규칙(jsdom 색 대비·랜드마크) */
const EXCLUDED_RULES = { 'color-contrast': 1, 'color-contrast-enhanced': 1, region: 1 };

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

const bar = async () => {
  await waitFor(() => expect(document.querySelector('[data-testid="condition-chip-row"] [data-testid^="condition-chip-"]')).not.toBeNull(), { timeout: 15000 });
  return document.querySelector<HTMLElement>('[data-testid="condition-chip-bar"]')!;
};

describe('P31 조건 칩 바', () => {
  for (const id of ['S12', 'S13', 'S14'] as const)
    it(`${id}: 맨 위 칩 바 + 출처 표시 + 점선/실선 + 고정`, async () => {
      await renderReady('baseline', id);
      const b = await bar();
      if (id === 'S13') expect(b.closest('[data-testid="map-condition-bar"]')).not.toBeNull();
      else expect(b.closest('[data-testid="condition-chip-bar-slot"]')).not.toBeNull();
      const row = within(b).getByTestId('condition-chip-row');
      const keys = [...row.querySelectorAll<HTMLElement>('[data-testid^="condition-chip-"]')].map((e) => e.dataset.testid!.replace('condition-chip-', ''));
      expect(keys).toEqual(['listing.use', 'listing.assetTypes', 'band', 'conditions.dongs', 'prefs', 'funding.totalAssetsMan', 'loan', 'price.limit']);
      for (const chip of row.querySelectorAll<HTMLElement>('[data-testid^="condition-chip-"]')) {
        expect(chip.getAttribute('aria-haspopup')).toBe('dialog');
        const src = within(chip).getByTestId('chip-source');
        // 아이콘 + 글자(색만으로 나누지 않음) — P39 A-4 둘 다 SourceBadge 하나 안
        expect(src.closest('[data-testid="chip-source-badge"]')!.querySelector('svg')).not.toBeNull();
        expect(Object.values(SOURCE_LABEL)).toContain(src.textContent);
      }
      // 활용 방식 = 실거주(기본값) → 점선, 평형대 30평대(직접 넣은 값) → 실선 + 고정
      const use = within(row).getByTestId('condition-chip-listing.use');
      expect(use.dataset.dashed).toBe('true');
      expect(use.dataset.source).toBe('default');
      const band = within(row).getByTestId('condition-chip-band');
      expect(band.dataset.dashed).toBe('false');
      expect(within(band).getByTestId('chip-locked').textContent).toContain('고정');
      // 보유 자산(합계)은 세부의 합 → 답에서 정함(P40)
      expect(within(row).getByTestId('condition-chip-funding.totalAssetsMan').dataset.source).toBe('derived');
      // 요약 버튼(좁을 때)
      expect(within(b).getByTestId('condition-chip-summary').textContent).toMatch(/^조건 8개 · 고정 \d+개/);
    }, 60_000);

  it('키보드: ←/→ 이동, Enter로 편집 창(dialog), Esc로 닫으면 칩으로 포커스', async () => {
    await renderReady('baseline', 'S12');
    const b = await bar();
    const row = within(b).getByTestId('condition-chip-row');
    const chips = [...row.querySelectorAll<HTMLButtonElement>('[data-testid^="condition-chip-"]')];
    expect(chips.filter((c) => c.tabIndex === 0)).toHaveLength(1);
    chips[0]!.focus();
    fireEvent.keyDown(chips[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(chips[1]);
    fireEvent.keyDown(chips[1]!, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(chips[0]);
    fireEvent.keyDown(chips[0]!, { key: 'End' });
    expect(document.activeElement).toBe(chips[chips.length - 1]);
    fireEvent.keyDown(chips[chips.length - 1]!, { key: 'Home' });
    expect(document.activeElement).toBe(chips[0]);
    // 편집 창
    fireEvent.click(chips[0]!);
    const dlg = await waitFor(() => {
      const d = document.querySelector<HTMLElement>('[data-testid="condition-editor"]');
      expect(d).not.toBeNull();
      return d!;
    });
    expect(dlg.getAttribute('role')).toBe('dialog');
    expect(dlg.contains(document.activeElement)).toBe(true);
    // 칩을 열면 확인한 것으로(점선 → 실선)
    await waitFor(() => expect(useAnalysisStore.getState().conditionProfile?.fields['listing.use']?.confirmed).toBe(true));
    const res = await axe(document.body, { rules: Object.fromEntries(Object.keys(EXCLUDED_RULES).map((k) => [k, { enabled: false }])) });
    expect(res.violations.map((v) => v.id)).toEqual([]);
    // 포커스 가두기(Tab이 창 밖으로 나가지 않음)
    for (let i = 0; i < 12; i++) {
      fireEvent.keyDown(dlg, { key: 'Tab' });
      expect(dlg.contains(document.activeElement)).toBe(true);
    }
    fireEvent.keyDown(dlg, { key: 'Escape' });
    await waitFor(() => expect(document.querySelector('[data-testid="condition-editor"]')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(chips[0]));
  }, 60_000);

  it('편집 창에서 값을 바꾸면 내가 고름 + 고정, 바뀐 기록에 남고 axe 0(칩 바 전체)', async () => {
    await renderReady('baseline', 'S12');
    const b = await bar();
    fireEvent.click(within(b).getByTestId('condition-chip-listing.use').closest('button')!);
    const dlg = await waitFor(() => document.querySelector<HTMLElement>('[data-testid="condition-editor"]')!);
    // P39 A-4 활용 방식 이름은 USE_MODE_LABEL("매수 후 …") 하나
    fireEvent.click(within(dlg).getByRole('button', { name: '매수 후 전세 놓기' }));
    expect(useAnalysisStore.getState().listing.use).toBe('jeonse');
    const f = useAnalysisStore.getState().conditionProfile!.fields['listing.use']!;
    expect(f).toMatchObject({ source: 'user', locked: true });
    fireEvent.keyDown(dlg, { key: 'Escape' });
    await waitFor(() => expect(within(b).getByTestId('condition-chip-listing.use').dataset.locked).toBe('true'));
    fireEvent.click(within(b).getByTestId('condition-history-open'));
    const hist = await waitFor(() => document.querySelector<HTMLElement>('[data-testid="condition-history"]')!);
    expect(hist.textContent).toContain('활용 방식: 매수 후 실거주 → 매수 후 전세 놓기');
    expect(hist.textContent).toContain('칩');
    const res = await axe(document.body, { rules: Object.fromEntries(Object.keys(EXCLUDED_RULES).map((k) => [k, { enabled: false }])) });
    expect(res.violations.map((v) => v.id)).toEqual([]);
  }, 60_000);

  it('다른 분석 화면(S03)은 요약 패널의 작은 칩 목록', async () => {
    await renderReady('baseline', 'S03');
    await waitFor(() => expect(document.querySelector('[data-testid="condition-chip-list"]')).not.toBeNull(), { timeout: 15000 });
    expect(document.querySelector('[data-testid="condition-chip-bar"]')).toBeNull();
    const list = document.querySelector<HTMLElement>('[data-testid="condition-chip-list"]')!;
    expect(list.querySelectorAll('[aria-haspopup="dialog"]').length).toBe(8);
  }, 60_000);

  it('알림: 바꾸면 300ms 뒤 "조건이 바뀌었어요 · 초록 +n · 빨강 −m [되돌리기]"(P32, aria-live), 되돌리면 값이 돌아간다', async () => {
    await renderReady('baseline', 'S12');
    const b = await bar();
    await waitFor(() => expect(within(b).getByTestId('condition-count').dataset.count).toBeDefined(), { timeout: 15000 });
    const before = Number(within(b).getByTestId('condition-count').dataset.count);
    const live = within(b).getByTestId('condition-notice');
    expect(live.getAttribute('aria-live')).toBe('polite');
    fireEvent.click(within(b).getByTestId('condition-chip-band'));
    const dlg = await waitFor(() => document.querySelector<HTMLElement>('[data-testid="condition-editor"]')!);
    fireEvent.click(within(dlg).getByRole('button', { name: /20평대/ }));
    fireEvent.keyDown(dlg, { key: 'Escape' });
    await waitFor(() => expect(live.textContent).toMatch(/^조건이 바뀌었어요 · ((초록|파랑|노랑|빨강|회색) [+−]\d+( · )?)+되돌리기$|^조건이 바뀌었어요 · (단지 색은 그대로예요|초록 \d+곳)되돌리기$/), { timeout: 15000 });
    expect(before).toBeGreaterThanOrEqual(0);
    expect(useAnalysisStore.getState().regions.bands).toEqual(['20', '30']);
    fireEvent.click(within(live).getByTestId('condition-notice-undo'));
    expect(useAnalysisStore.getState().regions.bands).toBeUndefined();
    expect(useAnalysisStore.getState().regions.band).toBe('30');
  }, 60_000);
});
