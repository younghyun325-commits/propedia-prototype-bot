/**
 * DS3-4 새 가져오기 `/import`: 탭(#paste·#connect), 옛 엔진 그대로(parseAiAnswer·importIntoProfile — 추론 포함), 원문 비저장·비전송,
 * 전화번호·이메일 모양은 읽기 전에 지움, 결과 ✓·?·추측·✎, "맞아요, 단지 보기"(확인됨 → /list), 못 찾은 것 고르기,
 * 바로 연결: MCP 주소(lib/mcpUrl)·복사(2초 "복사됨 ✓")·연결 상태 줄 없음(D409), 받은 조건 보기, 네트워크 요청 0.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';
import { setUiForce } from '../../src/ui/uiV2';
import { plainImport } from '../../src/copy/plainImport';
import { currentIntakeView, nowIso, saveIntake } from '../../src/lib/intakeStore';
import { setIntakeField } from '../../src/domain/intakeProfile';
import { mcpUrl } from '../../src/lib/mcpUrl';

const I = plainImport;
const BLOCK = ['아래가 답이에요.', '```propedia-profile', 'use: live', 'cash_eok: 4-5', 'loan: yes', 'income_eok: 1-1.2', 'homes: none', 'workplace: 강남역', 'max_commute_min: 40', 'household: couple_kids', 'kids: 1', '```'].join('\n');

let fetchSpy: ReturnType<typeof vi.fn>;
let writeText: ReturnType<typeof vi.fn>;
function openAt(entry: string) {
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [entry] });
  render(<RouterProvider router={r} />);
  return r;
}
const where = (r: ReturnType<typeof openAt>) => `${r.state.location.pathname}${r.state.location.search}${r.state.location.hash}`;

beforeEach(() => {
  setUiForce(null);
  clearAllState();
  useAnalysisStore.setState({ profile: null, profileHistory: [] });
  fetchSpy = vi.fn(() => new Promise<never>(() => {}));
  vi.stubGlobal('fetch', fetchSpy);
  vi.stubGlobal('XMLHttpRequest', vi.fn());
  writeText = vi.fn(() => Promise.resolve());
  Object.assign(navigator, { clipboard: { writeText, readText: vi.fn(() => Promise.reject(new Error('denied'))) } });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  setUiForce('v1');
});

describe('DS3-4 붙여 넣기', () => {
  it('새 셸(흐름)·제목·탭 두 개(붙여 넣기가 기본, #connect면 바로 연결)', () => {
    openAt('/import');
    expect(screen.getByTestId('v2-shell').getAttribute('data-chrome')).toBe('flow');
    expect(screen.getByTestId('page-title').textContent).toBe(I.title.join(''));
    expect(screen.getByRole('tab', { name: I.tabPaste })).toHaveAttribute('aria-selected', 'true');
    cleanup();
    openAt('/import#connect');
    expect(screen.getByRole('tab', { name: I.tabConnect })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('import-connect-pane')).toBeInTheDocument();
  });
  it('조건 뽑아내기: 옛 엔진대로 칸이 들어오고(AI 기억·추론은 추측) 글은 비움 → 결과 화면(모바일)', () => {
    const r = openAt('/import');
    fireEvent.change(screen.getByTestId('import-paste'), { target: { value: BLOCK } });
    fireEvent.click(screen.getByTestId('import-read'));
    expect(where(r)).toBe('/import?view=understood#paste');
    const f = currentIntakeView();
    expect(f.use?.value).toBe('live');
    expect(f.cash_band?.value).toBeTruthy();
    expect(screen.getByTestId('import-understood')).toBeInTheDocument();
    expect(screen.getByTestId('und-row-use').getAttribute('data-found')).toBe('1');
    expect(screen.getByTestId('und-row-moveIn').getAttribute('data-found')).toBe('0');
    // AI 답에서 온 값(AI 기억)은 '추측'이 아님 — 추론 규칙이 채운 값만(D410)
    expect(screen.queryByTestId('und-guess-use')).toBeNull();
    expect(screen.getByTestId('und-edit-moveIn').getAttribute('href')).toBe('/start?step=7&from=import');
    expect(screen.getByTestId('und-pick-missing').getAttribute('href')).toBe('/start?step=7&from=import');
  });
  it('원문은 저장하지 않음(저장소 어디에도 없음) · 전화번호·이메일 모양은 읽기 전에 지움 · 네트워크 요청 0', () => {
    openAt('/import');
    const secret = `${BLOCK}\n연락처 010-1234-5678 me@example.com 홍길동`;
    fireEvent.change(screen.getByTestId('import-paste'), { target: { value: secret } });
    fireEvent.click(screen.getByTestId('import-read'));
    const stored = JSON.stringify(useAnalysisStore.getState()) + JSON.stringify({ ...localStorage });
    for (const s of ['010-1234-5678', 'me@example.com', '홍길동', '아래가 답이에요']) expect(stored.includes(s), s).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it('추론 규칙이 채운 값(출처 derived — 예: 아이 있는 부부 → 평수 INF-01)만 회색 "추측", 고치기는 직접 고르기의 그 줄', () => {
    openAt('/import');
    fireEvent.change(screen.getByTestId('import-paste'), { target: { value: BLOCK } });
    fireEvent.click(screen.getByTestId('import-read'));
    expect(currentIntakeView().area_m2?.source).toBe('derived');
    expect(screen.getByTestId('und-guess-area_m2').textContent).toBe(I.guess);
    expect(screen.getByTestId('und-edit-area_m2').getAttribute('href')).toBe('/profile?open=area_m2');
    expect(screen.queryByTestId('und-guess-use')).toBeNull();
  });
  it('형식이 아닌 글 → 쉬운 말 실패 안내(저장 없음)', () => {
    openAt('/import');
    fireEvent.change(screen.getByTestId('import-paste'), { target: { value: '강남에서 30평대 찾아요' } });
    fireEvent.click(screen.getByTestId('import-read'));
    expect(screen.getByTestId('import-error').textContent).toBe(I.fail.not_found);
    expect(currentIntakeView().use).toBeUndefined();
  });
  it('"맞아요, 단지 보기" → 보이는 확인 전 값을 확인됨으로 바꾸고 /list', () => {
    const r = openAt('/import');
    fireEvent.change(screen.getByTestId('import-paste'), { target: { value: BLOCK } });
    fireEvent.click(screen.getByTestId('import-read'));
    expect(currentIntakeView().use?.confirmed).toBe(false);
    fireEvent.click(screen.getByTestId('und-go-list'));
    expect(r.state.location.pathname).toBe('/list');
    expect(currentIntakeView().use?.confirmed).toBe(true);
  });
  it('질문 복사 → 2초 "복사됨 ✓" · 붙여 넣기 권한 거부는 조용히 무시', async () => {
    vi.useFakeTimers();
    openAt('/import');
    await act(async () => {
      fireEvent.click(screen.getByTestId('import-copy-ask'));
    });
    expect(writeText).toHaveBeenCalledOnce();
    expect(screen.getByTestId('import-copy-ask').textContent).toBe(I.copied);
    await act(async () => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.getByTestId('import-copy-ask').textContent).toBe(I.copyAsk);
    await act(async () => {
      fireEvent.click(screen.getByTestId('import-paste-btn'));
    });
    expect(screen.queryByTestId('import-error')).toBeNull();
  });
  it('개발 모드 ?ui=v1 → 옛 가져오기 화면', () => {
    openAt('/import?ui=v1');
    expect(screen.getByTestId('import-page')).toBeInTheDocument();
  });
});

describe('DS3-4 바로 연결(MCP)', () => {
  // DS10 S11(D541) MCP 탭: 주소 복사 · Claude·ChatGPT별 단계(접힌 줄) · 연결 확인(누를 때만 같은 출처 /api/health) · 질문 예시 · 자주 막히는 곳
  it('주소 = lib/mcpUrl(하드코딩 없음) · 복사 2초 · 앱별 단계·예시·막히는 곳 · 열 때 네트워크 0', async () => {
    vi.useFakeTimers();
    openAt('/import#connect');
    const pane = screen.getByTestId('import-connect-pane');
    for (const t of [I.apps.claude.title, I.apps.chatgpt.title, I.examples.title, I.stuck.title]) expect(pane.textContent).toContain(t);
    expect(screen.getByTestId('import-mcp-check').textContent).toBe(I.check);
    expect(screen.queryByTestId('import-mcp-check-result')).toBeNull();
    expect(screen.getByTestId('import-mcp-url').textContent).toContain(mcpUrl());
    expect(mcpUrl()).toMatch(/\/api\/mcp$/);
    await act(async () => {
      fireEvent.click(screen.getByTestId('import-mcp-copy'));
    });
    expect(writeText).toHaveBeenCalledWith(mcpUrl());
    expect(screen.getByTestId('import-mcp-copy').textContent).toBe(I.copied);
    await act(async () => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.getByTestId('import-mcp-copy').textContent).toBe(I.copy);
    expect(screen.getByTestId('import-connect-pane').textContent).not.toMatch(/연결됨/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it('연결 확인: 누를 때만 /api/health 한 번 · 정상이면 "답하고 있어요" · 아니면 다시 눌러 달라는 줄(서버 정상 여부만)', async () => {
    fetchSpy.mockImplementationOnce(() => Promise.resolve(new Response('{"ok":true}', { status: 200 })));
    openAt('/import#connect');
    await act(async () => {
      fireEvent.click(screen.getByTestId('import-mcp-check'));
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0]![0])).toBe('/api/health');
    expect(screen.getByTestId('import-mcp-check-result').textContent).toBe(I.checkOk);
    fetchSpy.mockImplementationOnce(() => Promise.resolve(new Response('', { status: 503 })));
    await act(async () => {
      fireEvent.click(screen.getByTestId('import-mcp-check'));
    });
    expect(screen.getByTestId('import-mcp-check-result').textContent).toBe(I.checkFail);
    expect(screen.getByTestId('import-mcp-check-result').getAttribute('data-state')).toBe('fail');
  });
  it('AI가 보낸 값이 있으면 "받은 조건 보기" → 같은 결과 화면, 없으면 단추 없음', () => {
    openAt('/import#connect');
    expect(screen.queryByTestId('import-received')).toBeNull();
    cleanup();
    saveIntake((p) => setIntakeField(p, 'use', 'live', 'llm', { at: nowIso() }));
    const r = openAt('/import#connect');
    fireEvent.click(screen.getByTestId('import-received'));
    expect(where(r)).toBe('/import?view=understood#paste');
    expect(screen.getByTestId('import-understood')).toBeInTheDocument();
  });
  it('복사가 막히면 주소를 직접 고르라는 안내', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn(() => Promise.reject(new Error('no'))) } });
    openAt('/import#connect');
    await act(async () => {
      fireEvent.click(screen.getByTestId('import-mcp-copy'));
    });
    expect(screen.getByTestId('import-mcp-copy-fail').textContent).toBe(I.copyFailed);
  });
});
