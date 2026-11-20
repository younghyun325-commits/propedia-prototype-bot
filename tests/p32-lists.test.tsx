/**
 * P32 E 목록 화면 상태 칸: S12 표 위 "○○평대 기준" + 칩 개수 안내, 동 행 색별 개수, 동 펼침 단지 상태(아이콘 + 글자),
 * S14 즐겨찾기 카드 상태 + "왜 이 색이에요?" 펼치기. 정렬은 바꾸지 않는다(상태로 정렬하지 않음).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useFitStore } from '../src/lib/fitStore';
import { FIT_TEXT } from '../src/lib/fitView';
import { forbiddenIn } from '../src/lib/wording';

vi.mock('../src/features/map/map/MapView', () => ({
  default: () => <div data-testid="map-mock" />,
}));

beforeEach(() => {
  installFetch();
  useFitStore.setState({ fit: null });
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [], conditionBar: null });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P32 S12 상태 칸', () => {
  it('평형대 기준 문구 · 동 행 색별 개수 · 단지 상태(아이콘 + 글자)', async () => {
    await renderReady('baseline', 'S12');
    const basis = await waitFor(
      () => document.querySelector<HTMLElement>('[data-testid="s12-fit-basis"]')!,
      { timeout: 15000 },
    );
    expect(basis.textContent).toContain('30평대 기준');
    expect(basis.textContent).toContain('칩의 개수는 고른 평형대를 모두 센 숫자예요');
    await waitFor(
      () => expect(document.querySelector('[data-testid="dong-fit-counts"]')).not.toBeNull(),
      { timeout: 20000 },
    );
    const rows = [...document.querySelectorAll<HTMLElement>('[data-testid="region-row"]')];
    const order = rows.map((r) => r.dataset.bjd);
    // 첫 동 행을 펼쳐 단지 상태 칸
    const first = rows[0]!;
    fireEvent.click(first.querySelector<HTMLElement>('td[data-col="dong"] button[aria-expanded]')!);
    const list = await waitFor(
      () => document.querySelector<HTMLElement>('[data-testid="dong-complexes"]')!,
      { timeout: 15000 },
    );
    const cells = list.querySelectorAll<HTMLElement>('[data-testid="complex-fit"]');
    expect(cells.length).toBeGreaterThan(0);
    for (const c of cells) {
      expect(Object.values(FIT_TEXT)).toContain(c.textContent!.replace(/^[✓!✕?]/, ''));
      expect(c.querySelector('[data-testid="fit-dot"]')!.textContent).toMatch(/^[✓!✕?]$/);
    }
    // 정렬은 그대로(상태와 무관)
    expect(
      [...document.querySelectorAll<HTMLElement>('[data-testid="region-row"]')].map(
        (r) => r.dataset.bjd,
      ),
    ).toEqual(order);
    expect(forbiddenIn(basis.textContent ?? '')).toEqual([]);
  }, 120_000);
});

describe('P32 S14 상태 칸', () => {
  it('즐겨찾기 카드마다 상태 + "왜 이 색이에요?" 펼치기', async () => {
    await renderReady('baseline', 'S14');
    await waitFor(
      () => expect(document.querySelectorAll('[data-testid="fav-fit"]').length).toBeGreaterThan(0),
      { timeout: 20000 },
    );
    const cards = [...document.querySelectorAll<HTMLElement>('[data-testid="fav-card"]')].filter(
      (c) => !c.dataset.key!.startsWith('parcel:'),
    );
    for (const c of cards) {
      const fit = within(c).getByTestId('fav-fit');
      const badge = within(fit).getByTestId('fav-fit-why-badge');
      expect(Object.values(FIT_TEXT).some((t) => badge.textContent!.includes(t))).toBe(true);
      expect(badge.textContent).toMatch(/평대(\+)? 기준|㎡.* 기준/);
      const fold = within(fit).getByTestId('fav-fit-why-fold');
      expect(fold.tagName).toBe('DETAILS');
      expect(within(fold).getByText('왜 이 색이에요?')).toBeTruthy();
      expect(within(fold).getAllByTestId('fit-item').length).toBeGreaterThan(0);
    }
  }, 120_000);
});
