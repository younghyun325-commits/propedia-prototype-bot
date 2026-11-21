/**
 * P42d D 화면: 미리보기 StatTile 4칸('AI가 추론 n', 창 1000px 미만 2×2)·맨 위 한 줄·배지·why 줄(말줄임 → 누르면 전체),
 * 내 조건 패널 'AI가 추론' 배지 → why(없으면 기본 문장), 'AI가 추론' 이름이 모든 곳에서 같음, 추론 항목은 팝업이 묻지 않음,
 * 내가 고른 값은 덮지 않음, 끝 안내 숫자.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LinkPreview from '../src/components/conditions/LinkPreview';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { openConditionPanel, resetConditionUi, useConditionUi } from '../src/lib/conditionUiStore';
import { applyConditionChanges, ensureProfile, setCondition } from '../src/lib/conditionProfileStore';
import { LINK_COPY, PANEL_COPY } from '../src/lib/conditionCopy';
import { SOURCE_BADGE_LABEL, SOURCE_EXPLAIN } from '../src/lib/dashCopy';
import { changesFor, previewRows } from '../src/lib/linkApply';
import { pickQuestions } from '../src/domain/pickQuestions';
import type { ParsedLink } from '../src/domain/conditionLink';
import { installFetch } from './helpers/smokeHarness';
import { budgetProblems, measureTextBudget } from '../scripts/review/text-budget';

const WHY_LONG = '아이가 곧 초등학교에 들어간다고 해서 학교 가까운 곳에서 실제로 살 집을 찾는 것으로 봤어요';
const LINK: ParsedLink = {
  version: 2,
  entries: {
    'listing.use': { value: 'live', s: 'llm', why: WHY_LONG.slice(0, 59) + '…' },
    'listing.assetTypes': { value: ['apartment'], s: 'llm', why: '오피스텔 이야기는 없었어요' },
    'regions.band': { value: ['30'], s: 'llm', why: '네 식구라고 해서요' },
    'conditions.moveIn': { value: 'within_1y', s: 'llm' },
    'conditions.dongs': { value: ['1168010100'], s: 'said' },
  },
  dropped: [],
};

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  useUiPrefs.getState().setFirstVisitDismissed(true);
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  act(() => resetConditionUi());
  cleanup();
  vi.unstubAllGlobals();
});

describe('P42d 미리보기', () => {
  it('맨 위 한 줄 + StatTile 4칸(AI가 추론 4) + 추론 줄의 배지·why, 누르면 전체', () => {
    render(<LinkPreview link={LINK} variant="paste" onDone={() => undefined} embedded />);
    expect(screen.getByTestId('link-preview-inferred-head').textContent).toBe(LINK_COPY.inferredHead(4));
    expect(screen.getByTestId('link-stat-inferred').textContent).toContain(LINK_COPY.statInferred);
    expect(screen.getByTestId('link-stat-inferred').textContent).toContain('4');
    // 4칸: 좁은 창(1000px 미만 — 900 포함)은 2×2, 넓으면 한 줄
    const grid = screen.getByTestId('link-stats');
    expect(grid.children).toHaveLength(4);
    expect(grid.className).toContain('grid-cols-2');
    expect(grid.className).toContain('min-[1000px]:grid-cols-4');
    const row = screen.getAllByTestId('link-preview-row').find((r) => r.dataset.key === 'listing.use')!;
    expect(within(row).getByTestId('link-preview-source').textContent).toBe(SOURCE_BADGE_LABEL.llm);
    const why = within(row).getByTestId('link-preview-why');
    expect(why.className).toContain('truncate');
    expect(why.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(why);
    expect(why.getAttribute('aria-expanded')).toBe('true');
    expect(why.className).not.toContain('truncate');
    // why가 없는 추론 줄·내가 말함 줄에는 why 줄 없음
    for (const k of ['conditions.moveIn', 'conditions.dongs'])
      expect(within(screen.getAllByTestId('link-preview-row').find((r) => r.dataset.key === k)!).queryByTestId('link-preview-why')).toBeNull();
    // why는 데이터(글자 예산에서 뺌), 머리 줄·StatTile 이름은 한도 안
    expect(why.querySelector('[data-role="name"]')?.textContent).toBe(LINK.entries['listing.use']!.why);
    expect(budgetProblems(measureTextBudget(document).filter((r) => r.area === 'link-preview'))).toEqual([]);
  });
  it('추론이 0개면 맨 위 한 줄 없음, AI가 추론 0', () => {
    render(<LinkPreview link={{ version: 2, entries: { 'listing.use': { value: 'live', s: 'said' } }, dropped: [] }} variant="link" onDone={() => undefined} embedded />);
    expect(screen.queryByTestId('link-preview-inferred-head')).toBeNull();
    expect(screen.getByTestId('link-stat-inferred').textContent).toContain('0');
  });
  it('[빈 칸만 채우기]: 추론 값과 why가 들어가고, 끝 안내 "AI가 n개를 채웠어요(추론 m개)"', () => {
    render(
      <MemoryRouter>
        <ConditionOverlays />
        <LinkPreview link={LINK} variant="paste" onDone={() => undefined} embedded />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId('link-fill'));
    const p = ensureProfile();
    expect(p.fields['listing.use']).toMatchObject({ value: 'live', source: 'llm', why: LINK.entries['listing.use']!.why });
    expect(p.fields['regions.band']).toMatchObject({ source: 'llm', why: '네 식구라고 해서요' });
    expect(p.fields['conditions.dongs']).toMatchObject({ source: 'said' });
    expect(useConditionUi.getState().undo?.text ?? '').toMatch(/^AI가 5개를 채웠어요\(추론 4개\)/);
  });
  it('내가 고른 값은 AI 추론 값이 덮지 않는다(빈 칸만 채우기 = 그대로 둠)', () => {
    setCondition('listing.use', 'wolse', 'user');
    const p = ensureProfile();
    const rows = previewRows(LINK, p);
    expect(rows.find((r) => r.key === 'listing.use')).toMatchObject({ outcome: 'kept', locked: true });
    expect(changesFor(LINK, p, 'fill').map((c) => c.key)).not.toContain('listing.use');
    // 링크 조건으로 바꾸기에서 덮을 수 없는 칸은 '내가 고름'으로 들어가고 why는 붙지 않는다
    const rep = changesFor(LINK, p, 'replace').find((c) => c.key === 'listing.use')!;
    expect(rep).toMatchObject({ source: 'user' });
    expect(rep.why).toBeUndefined();
  });
});

describe('P42d 내 조건 패널', () => {
  async function openPanel(focus: string) {
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    act(() => openConditionPanel(focus));
    return screen.findByTestId('condition-panel', {}, { timeout: 10_000 });
  }
  it("'AI가 추론' 배지를 누르거나 포커스하면 why, why가 없으면 기본 문장, StatTile 이름 'AI가 추론'", async () => {
    act(() => {
      applyConditionChanges(
        [
          { key: 'listing.use', value: 'jeonse', source: 'llm', why: '세를 놓을 집을 본다고 해서요' },
          { key: 'conditions.moveIn', value: 'within_6m', source: 'llm' },
        ],
        'ai',
      );
    });
    const panel = await openPanel('listing.use');
    expect(within(panel).getByTestId('panel-stat-llm').textContent).toContain(PANEL_COPY.llm);
    const row = await screen.findByTestId('condition-row-listing.use');
    const badge = within(row).getByTestId('condition-row-source');
    expect(badge.textContent).toBe(SOURCE_BADGE_LABEL.llm);
    act(() => badge.focus());
    const tip = await within(row).findByTestId('condition-row-source-explain');
    expect(tip.textContent).toBe(`${PANEL_COPY.whyLabel}: 세를 놓을 집을 본다고 해서요`);
    expect(tip.dataset.role).toBe('name');
    act(() => openConditionPanel('conditions.moveIn'));
    const row2 = await screen.findByTestId('condition-row-conditions.moveIn');
    fireEvent.click(within(row2).getByTestId('condition-row-source'));
    await waitFor(() => expect(within(row2).getByTestId('condition-row-source-explain').textContent).toBe(PANEL_COPY.whyFallback));
  });
});

describe("P42d 'AI가 추론' 이름 한 곳", () => {
  it('배지·패널·미리보기 이름이 같고, 옛 이름이 화면 문구에 없다', () => {
    expect(SOURCE_BADGE_LABEL.llm).toBe('AI가 추론');
    expect(PANEL_COPY.llm).toBe(SOURCE_BADGE_LABEL.llm);
    expect(LINK_COPY.statInferred).toBe(SOURCE_BADGE_LABEL.llm);
    expect(SOURCE_EXPLAIN.llm).toBe(PANEL_COPY.whyFallback);
    // 화면 코드(주석 줄 제외)에 옛 이름 'AI가 채움' 없음
    const walk = (d: string): string[] =>
      fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [path.join(d, e.name)] : []));
    const hits = walk(path.join(process.cwd(), 'src')).flatMap((f) =>
      fs
        .readFileSync(f, 'utf8')
        .split('\n')
        .filter((l) => l.includes('AI가 채움') && !/^\s*(\*|\/\/|\/\*)/.test(l))
        .map((l) => `${f}: ${l.trim()}`),
    );
    expect(hits).toEqual([]);
  });
});

describe('P42d 빈 칸 팝업은 추론으로 채운 항목을 묻지 않는다', () => {
  it('첫 방문에 묻는 활용 방식도 AI가 추론으로 채웠으면 묻지 않는다', () => {
    const before = pickQuestions(ensureProfile(), 3, { firstVisit: true }).map((d) => d.key);
    expect(before).toContain('listing.use');
    act(() => {
      applyConditionChanges([{ key: 'listing.use', value: 'live', source: 'llm', why: '실거주 이야기' }], 'ai');
    });
    expect(pickQuestions(ensureProfile(), 3, { firstVisit: true }).map((d) => d.key)).not.toContain('listing.use');
  });
});
