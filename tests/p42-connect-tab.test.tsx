/**
 * P42 D-1 '내 AI로 채우기' 시트 연결 코드 탭: status false면 탭 없음(P41 화면 그대로), true면 [연결 코드](기본)·[링크·붙여넣기],
 * 코드 표시·복사·남은 시간·새 코드, 3초 받기(가짜 시간), 화면 숨김 시 멈춤, ready → [받은 조건 보기] → 미리보기("AI가 연결 코드로 보낸 조건이에요"),
 * 만료, 오류 세 번 뒤 안내, 저장소·주소에 코드·비밀값 없음, 글자 예산 connect-tab 120자. 서버는 메모리 저장소 + 핸들러(포트 없음).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import SettingsPage from '../src/pages/settings/SettingsPage';
import ConnectCodeTab from '../src/components/conditions/ConnectCodeTab';
import { MemoryConnectStore } from '../api/_lib/connectStore';
import { handleConnectRequest } from '../src/mcp/connect';
import { encodeLink, type ParsedLink } from '../src/domain/conditionLink';
import { CONNECT_PATHS } from '../src/lib/connectClient';
import { AI_CONNECT_COPY, CONNECT_COPY, LINK_COPY } from '../src/lib/conditionCopy';
import { openAiSheet, resetConditionUi } from '../src/lib/conditionUiStore';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { budgetProblems, measureTextBudget } from '../scripts/review/text-budget';
import { installFetch } from './helpers/smokeHarness';

let store: MemoryConnectStore;
let takeCalls = 0;
let failTake = false;
/** 앱의 같은 출처 /api/connect* → 핸들러(메모리 저장소) */
const serverFetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const p = String(input);
  if (p === CONNECT_PATHS.take) {
    takeCalls++;
    if (failTake) throw new TypeError('network');
  }
  const route = p === CONNECT_PATHS.issue ? 'issue' : p === CONNECT_PATHS.take ? 'take' : 'status';
  return handleConnectRequest(new Request(`http://localhost:5173${p}`, init), route, { store });
}) as typeof fetch;

beforeEach(() => {
  localStorage.clear();
  store = new MemoryConnectStore();
  takeCalls = 0;
  failTake = false;
  useUiPrefs.getState().reload();
  useUiPrefs.getState().setFirstVisitDismissed(true);
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => undefined) }, configurable: true });
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
});
afterEach(() => {
  act(() => resetConditionUi());
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function stubStatus(enabled: boolean) {
  installFetch();
  const base = globalThis.fetch;
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) =>
    String(input) === CONNECT_PATHS.status ? new Response(JSON.stringify({ enabled }), { status: 200 }) : base(input, init),
  );
}

describe('P42 D-1 시트의 탭', () => {
  it('status false → 탭 없이 P41 화면만', async () => {
    stubStatus(false);
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    act(() => openAiSheet(null));
    const sheet = await screen.findByTestId('ai-fill-sheet', {}, { timeout: 10_000 });
    await act(async () => {});
    expect(sheet.getAttribute('data-connect')).toBe('off');
    expect(screen.queryByTestId('ai-fill-tabs')).toBeNull();
    expect(screen.queryByTestId('connect-tab')).toBeNull();
    expect(screen.getByTestId('ai-fill-step1')).toBeTruthy();
  });
  it('status true → [연결 코드](기본)·[링크·붙여넣기], 탭을 바꾸면 P41 화면', async () => {
    stubStatus(true);
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    act(() => openAiSheet(null));
    await screen.findByTestId('ai-fill-tabs', {}, { timeout: 10_000 });
    const code = screen.getByTestId('ai-fill-tab-code');
    expect(code.getAttribute('aria-selected')).toBe('true');
    expect(code.textContent).toBe(CONNECT_COPY.tabCode);
    expect(await screen.findByTestId('connect-get')).toBeTruthy();
    fireEvent.click(screen.getByTestId('ai-fill-tab-paste'));
    expect(screen.getByTestId('ai-fill-tab-paste').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('ai-fill-step1').closest('[hidden]')).toBeNull();
    // ←/→로도 바꾼다
    fireEvent.keyDown(screen.getByTestId('ai-fill-tabs'), { key: 'ArrowLeft' });
    expect(screen.getByTestId('ai-fill-tab-code').getAttribute('aria-selected')).toBe('true');
  });
});

describe('P42 D-1 연결 코드 탭', () => {
  const mount = (onView = vi.fn(), onGoPaste = vi.fn()) => {
    render(<ConnectCodeTab onView={onView} onGoPaste={onGoPaste} fetchFn={serverFetch} />);
    return { onView, onGoPaste };
  };
  // P42e-fix: 코드 발급은 서버 처리에서 crypto.subtle.digest(SHA-256)를 거쳐, 기기 부하가 있으면 act 두 번 안에 끝나지 않았다(흔들림).
  // 코드가 보일 때까지 실제 이벤트 루프를 한 바퀴씩 돌린다(setImmediate는 가짜 시간 대상이 아님, 최대 200바퀴)
  const waitCode = async () => {
    for (let i = 0; i < 200 && !screen.queryByTestId('connect-code'); i++) {
      await act(async () => {
        await new Promise<void>((r) => setImmediate(r));
      });
    }
    return screen.getByTestId('connect-code').textContent!.replace(/\s/g, '');
  };
  const getCode = async () => {
    await act(async () => {
      fireEvent.click(screen.getByTestId('connect-get'));
    });
    return waitCode();
  };

  it('코드 받기 → "123 456" 큰 글씨·남은 시간 10:00·안내 한 줄·복사·새 코드', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
    mount();
    const code = await getCode();
    expect(code).toMatch(/^\d{6}$/);
    expect(screen.getByTestId('connect-code').textContent).toBe(`${code.slice(0, 3)} ${code.slice(3)}`);
    expect(screen.getByTestId('connect-remain').textContent).toBe(CONNECT_COPY.remain('10:00'));
    expect(screen.getByTestId('connect-say').textContent).toBe(CONNECT_COPY.say(code));
    expect(screen.getByTestId('connect-say').textContent).toContain(`연결 코드 ${code}`);
    await act(async () => {
      fireEvent.click(screen.getByTestId('connect-copy'));
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(code);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(61_000);
    });
    expect(screen.getByTestId('connect-remain').textContent).toBe(CONNECT_COPY.remain('8:59'));
    // P42h D: [새 코드]도 발급과 같은 길(setIssued(null) → SHA-256)이라 act 한 번으로는 30번 중 5번 코드가 아직 없었다 — 같은 기다림
    await act(async () => {
      fireEvent.click(screen.getByTestId('connect-renew'));
    });
    expect(await waitCode()).toMatch(/^\d{6}$/);
  });

  it('3초마다 받기, 화면이 숨으면 멈추고 다시 보이면 이어서, 조건이 오면 [받은 조건 보기] → 미리보기 입력', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
    const { onView } = mount();
    const code = await getCode();
    expect(takeCalls).toBe(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(takeCalls).toBe(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(takeCalls).toBe(2);
    // 숨김 → 멈춤
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(takeCalls).toBe(2);
    // 보임 → 이어서. 그사이 AI가 보냄
    await store.putConditions(code, encodeLink({ 'listing.use': { value: 'jeonse', s: 'said' } }));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(takeCalls).toBe(3);
    expect(screen.getByTestId('connect-arrived').textContent).toContain(CONNECT_COPY.arrived);
    expect(screen.getByTestId('connect-view').textContent).toBe('받은 조건 보기');
    fireEvent.click(screen.getByTestId('connect-view'));
    const link = onView.mock.calls[0]![0] as ParsedLink;
    expect(link.entries['listing.use']).toEqual({ value: 'jeonse', s: 'said' });
    // 받은 뒤에는 더 부르지 않는다
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9_000);
    });
    expect(takeCalls).toBe(3);
  });

  it('10분이 지나면 "코드 시간이 지났어요" + [새 코드], 받기를 멈춘다', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
    mount();
    await getCode();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600_000);
    });
    expect(screen.getByTestId('connect-expired').textContent).toContain(CONNECT_COPY.expired);
    expect(screen.getByTestId('connect-renew')).toBeTruthy();
    const n = takeCalls;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9_000);
    });
    expect(takeCalls).toBe(n);
  });

  it('네트워크 오류는 세 번까지 조용히 다시, 그래도 안 되면 안내 + [링크·붙여넣기로]', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
    const { onGoPaste } = mount();
    await getCode();
    failTake = true;
    for (let i = 0; i < 3; i++)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3_000);
      });
    expect(screen.queryByTestId('connect-error')).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(takeCalls).toBe(4);
    expect(screen.getByTestId('connect-error').textContent).toContain(CONNECT_COPY.error);
    fireEvent.click(screen.getByTestId('connect-to-paste'));
    expect(onGoPaste).toHaveBeenCalled();
  });

  it('코드·비밀값은 localStorage·주소에 남지 않는다', async () => {
    mount();
    const code = await getCode();
    const secret = [...(store as unknown as { m: Map<string, unknown> }).m.keys()].length > 0;
    expect(secret).toBe(true);
    const all = JSON.stringify({ ...localStorage }) + window.location.href + window.location.hash;
    expect(all).not.toContain(code);
  });

  it('글자 예산 connect-tab 120자(코드 받기 전·코드 표시·만료·오류)', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
    mount();
    const check = () => {
      const rows = measureTextBudget(document).filter((r) => r.area === 'connect-tab');
      expect(rows.length).toBe(1);
      expect(budgetProblems(rows)).toEqual([]);
    };
    check();
    await getCode();
    check();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600_000);
    });
    check();
  });
});

describe('P42 D-2 설정 내 AI 연결 줄', () => {
  const renderAi = () =>
    render(
      <MemoryRouter initialEntries={['/settings/ai']}>
        <Routes>
          <Route path="/settings/:menu" element={<SettingsPage />} />
        </Routes>
      </MemoryRouter>,
    );
  it('켜져 있으면 한 줄 더, 꺼져 있으면 줄 없음', async () => {
    stubStatus(true);
    renderAi();
    expect((await screen.findByTestId('settings-ai-connect-line', {}, { timeout: 10_000 })).textContent).toBe(AI_CONNECT_COPY.connectLine);
    cleanup();
    stubStatus(false);
    renderAi();
    await screen.findByTestId('settings-ai', {}, { timeout: 10_000 });
    await act(async () => {});
    expect(screen.queryByTestId('settings-ai-connect-line')).toBeNull();
  });
});

describe('P42 D-1 미리보기 머리', () => {
  it('연결 코드로 받은 조건 미리보기 머리 문구', () => {
    expect(LINK_COPY.connectTitle).toBe('AI가 연결 코드로 보낸 조건이에요');
  });
});
