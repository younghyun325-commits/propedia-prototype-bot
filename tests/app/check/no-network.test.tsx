/**
 * A09a-2 확인 요청 화면은 **보내는 요청이 하나도 없다**: 단계 1~5를 모두 지나며(스위치 켜기·질문 끄기·동의 체크 포함)
 * fetch·XMLHttpRequest·navigator.sendBeacon·WebSocket 호출 0. 들어올 때 받는 자료는 다른 화면과 같은 같은 출처 정적 파일(`/data/…`)뿐이고
 * 단계를 지나는 동안에는 그것도 0이다.
 * (화면을 그리는 테스트라 .tsx — D205. 지시문의 이름 no-network.test.ts와 같은 검사)
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { openList, seed } from '../listup/listHarness';
import { requested } from '../../helpers/smokeHarness';
import { useAnalysisStore } from '../../../src/store/analysis';

vi.setConfig({ testTimeout: 40_000 });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const AT = '2026-12-01T00:00:00.000Z';

describe('A09a-2 네트워크 0', () => {
  it('단계 1~5를 지나는 동안 fetch·XHR·sendBeacon·WebSocket 0', async () => {
    seed('N2c');
    useAnalysisStore.setState({
      checkCart: [
        { cx_id: 'kapt:A13583507', url_id: 'kapt-A13583507', name: '은마', areas: ['30'], added_at: AT },
        { cx_id: 'kapt:A10027985', url_id: 'kapt-A10027985', name: '강남자곡힐스테이트', areas: ['30'], added_at: AT },
      ],
      checkDraft: null,
    });
    const xhrOpen = vi.fn();
    const beacon = vi.fn(() => true);
    const ws = vi.fn();
    openList('/check/new?step=1', () => {
      vi.stubGlobal('XMLHttpRequest', class { open = xhrOpen; send = xhrOpen; setRequestHeader = xhrOpen; });
      vi.stubGlobal('WebSocket', ws);
      Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true });
    });
    await screen.findByTestId('check-ready', {}, { timeout: 25_000 });
    // 들어올 때 받은 것: 같은 출처 정적 자료만
    expect(requested.every((u) => u.startsWith('/data/'))).toBe(true);
    const before = requested.length;
    const fetchFn = globalThis.fetch as unknown as { mock: { calls: unknown[] } };
    const fetchBefore = fetchFn.mock.calls.length;
    for (let step = 1; step <= 5; step++) {
      if (step === 2) fireEvent.click(screen.getAllByTestId('check-question').find((x) => x.getAttribute('data-q') === 'floor')!.querySelector('input')!);
      if (step === 3) for (const t of screen.getAllByTestId('check-toggle')) if (!t.getAttribute('data-locked')) fireEvent.click(t.querySelector('input')!);
      if (step === 5) for (const c of screen.getAllByTestId('check-consent')) fireEvent.click(c.querySelector('input')!);
      if (step < 5) {
        fireEvent.click(screen.getByTestId('check-next'));
        await screen.findByTestId('check-ready');
      }
    }
    fireEvent.click(screen.getByTestId('check-send')); // 비활성 — 눌러도 아무 일 없음
    await new Promise((r) => setTimeout(r, 200));
    expect(screen.getByTestId('check-page').getAttribute('data-step')).toBe('5');
    expect(requested.length).toBe(before);
    expect(fetchFn.mock.calls.length).toBe(fetchBefore);
    expect(xhrOpen).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
    expect(ws).not.toHaveBeenCalled();
  });
});
