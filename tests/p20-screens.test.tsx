/**
 * P20 화면 테스트: B 시나리오 1(조건 안 단지 + 조건 밖 은마) — S13 자곡동(P23 D3) 조건 맞는 단지 1곳 이상·은마 동(대치동)은 0곳,
 * S15 담긴 사무소 2곳. A-2 S10 세후 금리 줄 "확인 전", S13 "조건 맞는" 아래 최대 매입가 규칙 표시.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor } from '@testing-library/react';
import { installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

beforeEach(() => {
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const n = (t: string | null | undefined) => Number(/(\d+)곳/.exec(t ?? '')?.[1] ?? NaN);

describe('P20 B 시나리오 1', () => {
  it('S13 자곡동: 조건 맞는 단지×평형대 1곳 이상, 최대 매입가 규칙 "확인 전"', async () => {
    await renderReady('baseline', 'S13');
    const m = await screen.findByTestId('dong-matches', {}, { timeout: 15000 });
    expect(n(m.textContent)).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('dong-limit-mark').textContent).toContain('확인 전');
  });
  it('S13 대치동(은마): 조건 맞는 단지 0곳 — 은마는 조건 밖 예시', async () => {
    await renderReady('baseline', 'S13', undefined, '?bjd=1168010600');
    const m = await screen.findByTestId('dong-matches', {}, { timeout: 15000 });
    expect(n(m.textContent)).toBe(0);
  });
  it('S15: 연락할 곳 2곳', async () => {
    await renderReady('baseline', 'S15');
    await waitFor(() => expect(screen.getByTestId('s15-count').textContent).toBe('연락할 곳 2곳'), { timeout: 15000 });
  });
});

describe('P20 A-2 S10 세후 금리 줄', () => {
  it('이자소득세율(미검증) 옆에 "확인 전"', async () => {
    await renderReady('baseline', 'S10');
    const line = await screen.findByTestId('after-tax', {}, { timeout: 15000 });
    expect(line.textContent).toMatch(/세후 연 [\d.]+%/);
    expect(screen.getByTestId('after-tax-mark').textContent).toContain('확인 전');
  });
});
