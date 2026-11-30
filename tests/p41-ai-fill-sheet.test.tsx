/**
 * P41 E(D69) '내 AI로 채우기' 시트: 입구 3곳(S01 시작 카드·내 조건 패널·'동별' 탭 조건 없음 안내), 주소 ai=1(열 때 push·뒤로 가기로 닫힘·새로 고침하면 닫힌 채),
 * 안내문에 지금 조건 값 없음, 읽기(코드 묶음 · 앞뒤 글 섞임 · JSON만 · 조건 링크 · 깨진 JSON), 못 읽음 안내·버린 목록, said 없으면 AI가 채움,
 * 적용 = runPasteFlow(내 말함·AI가 채움) → 빈 칸 팝업, 닫으면 글 상자 비움, 네트워크 요청 0, 글자 예산 ai-fill 180자.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { emptySections, freshConditionProfile, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { openAiSheet, openConditionPanel, resetConditionUi, urlHasAiSheet } from '../src/lib/conditionUiStore';
import { ensureProfile, setCondition } from '../src/lib/conditionProfileStore';
import { AI_FILL_COPY } from '../src/lib/conditionCopy';
import { DONG_COPY } from '../src/lib/dongCopy';
import { AI_ANSWER_FORMAT, buildAiGuide } from '../src/lib/aiFillGuide';
import { AI_ANSWER_FAIL_TEXT, parseAiAnswer } from '../src/domain/aiAnswer';
import { conditionLinkUrl } from '../src/domain/conditionLink';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { DongTab } from '../src/features/map/panel/DongTab';
import { DashModeContext } from '../src/lib/dashMode';
import { legacyRoutes } from '../src/router';
import { getScreen } from '../src/screens';
import { budgetProblems, measureTextBudget } from '../scripts/review/text-budget';
import { installFetch } from './helpers/smokeHarness';
import { seedP39 } from './helpers/p39Fixture';

const DONGS = [
  { bjd_code: '1168010100', name: '역삼동' },
  { bjd_code: '1168010600', name: '대치동' },
];
const FENCE = (json: string) => '```propedia\n' + json + '\n```';
const ANSWER = '{"v":1,"fields":{"listing.use":{"value":"jeonse","said":true},"regions.band":{"value":["20"]},"conditions.dongs":{"value":["역삼동"],"said":true}}}';

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(() => {
  localStorage.clear();
  installFetch();
  fetchSpy = vi.fn(globalThis.fetch);
  vi.stubGlobal('fetch', fetchSpy);
  useUiPrefs.getState().reload();
  useUiPrefs.getState().setFirstVisitDismissed(true);
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  useAppLayer.setState({ dongs: DONGS });
  window.history.replaceState(null, '', '/');
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => undefined) }, configurable: true });
});
afterEach(() => {
  act(() => resetConditionUi());
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const renderOverlays = () =>
  render(
    <MemoryRouter>
      <ConditionOverlays />
    </MemoryRouter>,
  );
const sheet = () => screen.findByTestId('ai-fill-sheet', {}, { timeout: 10_000 });
async function openAndPaste(text: string) {
  renderOverlays();
  act(() => openAiSheet(null));
  await sheet();
  fireEvent.change(screen.getByTestId('ai-fill-text'), { target: { value: text } });
  fireEvent.click(screen.getByTestId('ai-fill-read'));
}

describe('P41 E-2 읽기(순수)', () => {
  const code = (x: string) => DONGS.find((d) => d.name === x || d.name.replace(/동$/, '') === x)?.bjd_code ?? null;
  it('코드 묶음 / 앞뒤 글 섞임 / JSON만 / 조건 링크 / 깨진 JSON', () => {
    const fence = parseAiAnswer(FENCE(ANSWER), { dongCode: code });
    expect(fence.ok && fence.from).toBe('fence');
    const mixed = parseAiAnswer(`네, 정리했어요.\n\n${FENCE(ANSWER)}\n\n궁금한 점이 있으면 말해 주세요.`, { dongCode: code });
    expect(mixed.ok && mixed.from).toBe('fence');
    const json = parseAiAnswer(`이렇게요: ${ANSWER} 끝`, { dongCode: code });
    expect(json.ok && json.from).toBe('json');
    const link = parseAiAnswer(`링크예요 ${conditionLinkUrl('https://x.example', { 'listing.use': { value: 'wolse', s: 'llm' } })}`);
    expect(link.ok && link.from).toBe('link');
    expect(parseAiAnswer('```propedia\n{"v":1,"fields":{"listing.use":\n```')).toEqual({ ok: false, reason: 'bad_json' });
    expect(parseAiAnswer('조건이 없어요')).toEqual({ ok: false, reason: 'not_found' });
    expect(parseAiAnswer('#c=2.@@@')).toEqual({ ok: false, reason: 'bad_link' });
    if (fence.ok) {
      expect(fence.link.entries['listing.use']).toEqual({ value: 'jeonse', s: 'said' });
      // said가 없으면 AI가 추론(P42d 이름)
      expect(fence.link.entries['regions.band']).toEqual({ value: ['20'], s: 'llm' });
      expect(fence.link.entries['conditions.dongs']).toEqual({ value: ['1168010100'], s: 'said' });
    }
  });
});

describe('P41 E-2 안내문', () => {
  it('지금 조건 값을 넣지 않는다(형식만), 지켜야 할 것과 답 형식이 있다', () => {
    setCondition('listing.use', 'wolse', 'user');
    setCondition('conditions.moveIn', 'after_1y', 'user');
    useAnalysisStore.setState({ funding: { ...useAnalysisStore.getState().funding, totalAssetsMan: 987654 } });
    const g = buildAiGuide();
    expect(g).not.toContain('987654');
    expect(g).not.toMatch(/"value":\s*"(wolse|after_1y)"/);
    // P42d(D81): 직접 말한 값 → 추론(basis inferred + why) → 근거 없으면 비움. "짐작해서 채우지"는 없앴다
    for (const w of ['비워 두세요', '"basis": "said"', '"basis": "inferred"', '"why"', '```propedia', AI_ANSWER_FORMAT]) expect(g).toContain(w);
    expect(g).not.toContain('짐작');
    for (const k of ['funding.totalAssetsMan', 'funding.loanChoice', 'loanCommon.annualIncomeMan']) expect(g).not.toContain(k);
  });
});

describe('P41 E-1 입구·주소', () => {
  it('내 조건 패널 맨 위 단추 줄에서 연다', async () => {
    renderOverlays();
    act(() => openConditionPanel());
    fireEvent.click(await screen.findByTestId('panel-ai-fill', {}, { timeout: 10_000 }));
    expect((await sheet()).getAttribute('role')).toBe('dialog');
    expect(screen.getByTestId('panel-ai-fill').textContent).toBe(AI_FILL_COPY.entry);
  });
  it("'동별' 탭 조건 없음 안내에 [질문으로 채우기] 옆 [내 AI로 채우기]", () => {
    const open = vi.fn();
    seedP39({ filled: false });
    useAppLayer.setState({ openQuestions: vi.fn(), openAiFill: open });
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <DashModeContext.Provider value={true}>
            <DongTab />
          </DashModeContext.Provider>
        </QueryClientProvider>
      </MemoryRouter>,
    );
    const b = screen.getByTestId('dong-nocond-ai');
    expect(b.textContent).toBe(DONG_COPY.aiFill);
    expect(DONG_COPY.aiFill).toBe(AI_FILL_COPY.entry);
    fireEvent.click(b);
    expect(open).toHaveBeenCalledTimes(1);
  });
  it('S01 시작 카드(옛 흐름)에서 연다', async () => {
    useAnalysisStore.setState({ ...emptySections(), conditionProfile: freshConditionProfile() });
    const router = createMemoryRouter(legacyRoutes, { initialEntries: [getScreen('S01').path] });
    render(<RouterProvider router={router} />);
    const b = await screen.findByTestId('start-ai', {}, { timeout: 15_000 });
    expect(b.hasAttribute('disabled')).toBe(false);
    fireEvent.click(b);
    await sheet();
  });
  it('ai=1 push → 뒤로 가기로 닫힘, 새로 고침하면 닫힌 채 시작(주소에서 지움)', async () => {
    renderOverlays();
    const len = window.history.length;
    act(() => openAiSheet(null));
    await sheet();
    expect(urlHasAiSheet()).toBe(true);
    expect(window.history.length).toBe(len + 1);
    window.history.replaceState(null, '', '/');
    act(() => window.dispatchEvent(new PopStateEvent('popstate')));
    await waitFor(() => expect(screen.queryByTestId('ai-fill-sheet')).toBeNull());
    cleanup();
    window.history.replaceState(null, '', '/?ai=1');
    renderOverlays();
    await act(async () => {});
    expect(urlHasAiSheet()).toBe(false);
    expect(screen.queryByTestId('ai-fill-sheet')).toBeNull();
  });
});

describe('P41 E-2 시트 흐름', () => {
  it('1단계 안내문 복사(클립보드만) · MCP 한 줄과 [내 AI 연결] · 글자 예산 180자', async () => {
    renderOverlays();
    act(() => openAiSheet(null));
    await sheet();
    fireEvent.click(screen.getByTestId('ai-fill-copy'));
    await waitFor(() => expect(screen.getByTestId('ai-fill-copy-status').textContent).toBe(AI_FILL_COPY.copied));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(buildAiGuide());
    expect(screen.getByTestId('ai-fill-mcp-line').textContent).toContain(AI_FILL_COPY.mcpLine);
    // A01 D268: 설정은 `/pro/settings/*`
    expect(screen.getByTestId('ai-fill-to-settings').getAttribute('href')).toBe('/pro/settings/ai');
    const m = measureTextBudget(document).filter((r) => r.area === 'ai-fill');
    expect(m).toHaveLength(1);
    expect(budgetProblems(m)).toEqual([]);
    expect(m[0]!.chars - m[0]!.nameChars).toBeLessThanOrEqual(180);
  });
  it('읽기 → 미리보기 "AI 답에서 읽은 조건이에요" → [빈 칸만 채우기] = 내가 말함·AI가 채움, 빈 칸 팝업, 시트 닫힘', async () => {
    await openAndPaste(`앞 글\n${FENCE(ANSWER)}\n뒤 글`);
    expect((await screen.findByTestId('link-preview', {}, { timeout: 10_000 })).dataset.variant).toBe('paste');
    expect(screen.getByTestId('link-preview-title').textContent).toBe('AI 답에서 읽은 조건이에요');
    fireEvent.click(screen.getByTestId('link-fill'));
    const p = ensureProfile();
    expect(p.fields['listing.use']).toMatchObject({ value: 'jeonse', source: 'said' });
    expect(p.fields['regions.band']).toMatchObject({ value: ['20'], source: 'llm' });
    expect(p.fields['conditions.dongs']).toMatchObject({ value: ['1168010100'], source: 'said' });
    await waitFor(() => expect(screen.queryByTestId('ai-fill-sheet')).toBeNull());
    expect((await screen.findByTestId('question-popup', {}, { timeout: 10_000 })).dataset.reason).toBe('paste');
    expect(screen.getByTestId('link-undo-notice').textContent).toContain('AI가 3개를 채웠어요');
  });
  it('조건 링크를 붙여 넣어도 받는다', async () => {
    await openAndPaste(conditionLinkUrl('http://localhost:3000', { 'regions.officetelBand': { value: ['O2'], s: 'llm' } }));
    await screen.findByTestId('link-preview', {}, { timeout: 10_000 });
    expect(screen.getAllByTestId('link-preview-row').map((r) => r.dataset.key)).toEqual(['regions.officetelBand']);
  });
  it('못 읽으면 까닭 한 줄, 받을 항목이 없으면 버린 목록도', async () => {
    await openAndPaste('```propedia\n{"v":1,"fields":{"listing.use":\n```');
    expect((await screen.findByTestId('ai-fill-error')).textContent).toContain(AI_ANSWER_FAIL_TEXT.bad_json);
    fireEvent.change(screen.getByTestId('ai-fill-text'), { target: { value: FENCE('{"v":1,"fields":{"funding.totalAssetsMan":{"value":50000,"said":true},"nope":{"value":1}}}') } });
    fireEvent.click(screen.getByTestId('ai-fill-read'));
    const err = await screen.findByTestId('ai-fill-error');
    expect(err.textContent).toContain('조건 묶음을 찾지 못했어요. AI에게 안내문을 다시 주고 답을 통째로 붙여 넣어 주세요.');
    expect(screen.getByTestId('ai-fill-dropped').textContent).toContain('돈·대출 정보는 링크로 받지 않아요');
    expect(ensureProfile().fields['funding.totalAssetsMan']?.value ?? null).toBeNull();
  });
  it('닫으면 글 상자를 비운다(다시 열면 빈 칸), 글자 상한 20,000자', async () => {
    renderOverlays();
    act(() => openAiSheet(null));
    await sheet();
    expect(screen.getByTestId('ai-fill-text').getAttribute('maxLength')).toBe('20000');
    fireEvent.change(screen.getByTestId('ai-fill-text'), { target: { value: '비밀 대화 내용' } });
    fireEvent.click(screen.getByTestId('ai-fill-close'));
    await waitFor(() => expect(screen.queryByTestId('ai-fill-sheet')).toBeNull());
    act(() => openAiSheet(null));
    await sheet();
    expect((screen.getByTestId('ai-fill-text') as HTMLTextAreaElement).value).toBe('');
    expect(localStorage.getItem('propedia-analysis-v1') ?? '').not.toContain('비밀 대화 내용');
  });
  it('붙여 넣고 읽고 적용해도 네트워크 요청 0(글을 어디로도 보내지 않음)', async () => {
    await openAndPaste(FENCE(ANSWER));
    await screen.findByTestId('link-preview', {}, { timeout: 10_000 });
    const before = fetchSpy.mock.calls.length;
    fireEvent.click(screen.getByTestId('link-fill'));
    await act(async () => {});
    const sent = fetchSpy.mock.calls.slice(before).map((c) => String(c[0]));
    expect(sent.filter((u) => !u.startsWith('/data/') && !u.includes('/assets/'))).toEqual([]);
    for (const c of fetchSpy.mock.calls) expect(JSON.stringify(c[1] ?? {})).not.toContain('jeonse');
    // P42 D-1: 시트를 열 때 연결 코드가 켜져 있는지(GET /api/connect/status, 본문 없음)만 묻는다 — 그 밖의 /api/ 요청은 없다
    const api = fetchSpy.mock.calls.filter((c) => String(c[0]).includes('/api/'));
    expect(api.every((c) => String(c[0]) === '/api/connect/status' && !(c[1] as RequestInit | undefined)?.body)).toBe(true);
  });
});
