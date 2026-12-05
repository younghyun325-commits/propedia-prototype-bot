/**
 * DS13-F F4(D613) 조건 없이 확인 요청: 조건 없음 + 단지 → 1단계가 열리고 막히지 않음(안내 한 줄 · 사는 방식·언제쯤 선택),
 * 조건 있음 → 기존 흐름 그대로(안내·선택 없음), 요청 보낼 값에 개인 돈 값 없음.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CheckNewV2, { CheckNewV2View } from '../../src/app/v2/req/CheckNewV2';
import { REQ_FIXTURE } from '../../src/app/v2/req/reqFixture';
import { NOCOND_KEY, readNoCond, requestProfile, writeNoCond } from '../../src/app/v2/req/reqModel';
import { plainCheck as P } from '../../src/copy/plainCheck';
import { payloadFields } from '../../src/app/check/buildPayload';
import { buildQuestions } from '../../src/engine/check/questions';
import { defaultToggles } from '../../src/engine/check/toggles';
import { PAYLOAD_KEYS } from '../../src/engine/check/payloadSchema';
import { moveInFromChoice } from '../../src/domain/intakeProfile';
import { useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';

const listup = vi.hoisted(() => ({ fields: {} as Record<string, unknown> }));
vi.mock('../../src/app/listup/useListup', async (orig) => {
  const real = await orig<typeof import('../../src/app/listup/useListup')>();
  const row = { cx_id: 'kapt:A1', url_id: 'kapt-A1', name: '은마', type: 'apt', summary: { est: { '30': {} } } };
  return {
    ...real,
    useListupView: () => ({ fields: listup.fields, load: { status: 'ready', data: { master: { complexes: [row] } } }, money: null, retry: () => {} }),
    useListupResult: () => null,
  };
});
vi.mock('../../src/app/v2/req/reqEngine', async (orig) => {
  const real = await orig<typeof import('../../src/app/v2/req/reqEngine')>();
  return { ...real, loadPicks: async (cart: { cx_id: string }[]) => new Map(cart.map((c) => [c.cx_id, 4])) };
});

const today = '2026-12-05';
beforeEach(() => {
  clearAllState();
  sessionStorage.clear();
  listup.fields = {};
});
afterEach(cleanup);

describe('요청 프로필(순수)', () => {
  it('조건 없음: 고른 사는 방식·언제쯤만 · 조건 있음: 확인된 조건 그대로', () => {
    expect(requestProfile(true, { use: null, when: null }, { cash_band: 'c4' }, (w) => moveInFromChoice(w, today))).toEqual({});
    expect(requestProfile(true, { use: 'live', when: '6m' }, { cash_band: 'c4' }, (w) => moveInFromChoice(w, today))).toEqual({ use: 'live', move_in_by: moveInFromChoice('6m', today) });
    const confirmed = { use: 'later', cash_band: 'c4' };
    expect(requestProfile(false, { use: 'live', when: 'any' }, confirmed, (w) => w)).toBe(confirmed);
  });
  it('세션 값만(모양이 틀리면 버림)', () => {
    writeNoCond({ use: 'rent', when: '1y' });
    expect(readNoCond()).toEqual({ use: 'rent', when: '1y' });
    sessionStorage.setItem(NOCOND_KEY, JSON.stringify({ use: 'cash', when: 99 }));
    expect(readNoCond()).toEqual({ use: null, when: null });
  });
  it('보낼 값에 개인 돈 값이 없음(예산·현금·소득·대출·자기자본)', () => {
    const profile = requestProfile(true, { use: 'live', when: '3m' }, {}, (w) => moveInFromChoice(w, today));
    const f = payloadFields({ items: [{ cxId: 'kapt:A1', area: '30' }], profile, budgetMan: null, toggles: defaultToggles(), questions: buildQuestions(profile, today), scriptVersion: 'v1' });
    expect(f.budget_band).toBeNull();
    expect(f.homes_band).toBeNull();
    expect(Object.keys(f).every((k) => (PAYLOAD_KEYS as readonly string[]).includes(k))).toBe(true);
    // 말하기 스위치(toggles)는 켬/끔 글자뿐이라 빼고, 나머지 값에 돈 칸·금액이 없음
    const { toggles, ...rest } = f;
    expect(Object.values(toggles).every((v) => typeof v === 'boolean')).toBe(true);
    expect(toggles.budget).toBe(false);
    expect(JSON.stringify(rest)).not.toMatch(/cash|income|loan|equity|budget_man|자기자본|억|만 원/);
  });
});

describe('화면', () => {
  it('조건 없음 + 담은 단지: 1단계가 열림(막지 않음) · 안내 한 줄 + 조건 넣기 · 사는 방식·언제쯤', async () => {
    useAnalysisStore.getState().setCheckCart([{ cx_id: 'kapt:A1', url_id: 'kapt-A1', name: '은마', areas: [], added_at: '2026-12-05T00:00:00.000Z' }]);
    render(
      <MemoryRouter initialEntries={['/check/new?step=1']}>
        <div data-ui="v2">
          <CheckNewV2 />
        </div>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByTestId('v2r-page').getAttribute('data-state')).toBe('ready'));
    expect(screen.queryByTestId('v2r-no-cond')).toBeNull();
    expect(screen.getByTestId('v2r-nocond-note').textContent).toContain(P.req.noCondNote);
    expect(screen.getByRole('link', { name: P.req.noCondGo }).getAttribute('href')).toBe('/profile');
    expect(screen.getAllByTestId('v2r-row')).toHaveLength(1);
    expect(screen.getByTestId('v2r-row').textContent).not.toMatch(/\d+\/\d+/);
    expect((screen.getByTestId('v2r-next') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByTestId('v2r-nocond-use').querySelector('button')!);
    expect(readNoCond().use).toBe('live');
  });
  it('조건 있음: 기존 흐름(안내·선택 없음)', () => {
    render(
      <MemoryRouter>
        <div data-ui="v2">
          <CheckNewV2View {...REQ_FIXTURE} />
        </div>
      </MemoryRouter>,
    );
    expect(screen.queryByTestId('v2r-nocond-note')).toBeNull();
    expect(screen.queryByTestId('v2r-nocond')).toBeNull();
    expect(screen.getAllByTestId('v2r-row')[0]!.textContent).toContain('맞는 조건 3/4');
  });
});
