/**
 * P40 E 내 조건 패널: 창 1280 두 칸·900 한 칸, 묶음 채움 수, 항목은 한 번씩(묶음을 모두 돌아도 겹치지 않음, 전체 = conditionForm),
 * [바꾸기] 저장 → 내가 고름, 근거 안내 "'답에서 정함' k개도 다시 정해져요", 답에서 정함 칸을 직접 바꾸면 고정(규칙표가 덮지 않음),
 * 빈 칸 "비어 있어요" + [채우기], [모두 지우기] 확인, 범례·칩 요청 → 그 항목 줄, SourceBadge 출처 설명, 글자 예산 200자.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { closeConditionPanel, openConditionPanel, resetConditionUi } from '../src/lib/conditionUiStore';
import { setCondition } from '../src/lib/conditionProfileStore';
import { requestChipEditor } from '../src/lib/chipEditorRequest';
import { CONDITION_DEFS, CONDITION_GROUPS, EMPTY_TEXT, conditionDef } from '../src/domain/conditionForm';
import { DERIVE_RULES } from '../src/domain/deriveConditions';
import { PANEL_COPY } from '../src/lib/conditionCopy';
import { SOURCE_BADGE_LABEL } from '../src/lib/dashCopy';
import { budgetProblems, measureTextBudget } from '../scripts/review/text-budget';
import { installFetch } from './helpers/smokeHarness';

const setWidth = (w: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
  window.dispatchEvent(new Event('resize'));
};

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  useUiPrefs.getState().setFirstVisitDismissed(true);
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  window.history.replaceState(null, '', '/');
  setWidth(1280);
});
afterEach(() => {
  act(() => resetConditionUi());
  cleanup();
  vi.unstubAllGlobals();
});

async function openPanel(focus: string | null = null) {
  render(
    <MemoryRouter>
      <ConditionOverlays />
    </MemoryRouter>,
  );
  act(() => openConditionPanel(focus));
  return screen.findByTestId('condition-panel', {}, { timeout: 10_000 });
}
const rowKeys = (p: HTMLElement) => [...within(p).getByTestId('panel-items').querySelectorAll<HTMLElement>('[data-testid^="condition-row-"]')].map((e) => e.dataset.testid!.replace('condition-row-', '')).filter((k) => !['label', 'value', 'source', 'edit'].includes(k));

describe('P40 E-1 모양', () => {
  it('1280 두 칸, 900 한 칸(위 묶음 탭)', async () => {
    const p = await openPanel();
    expect(p.dataset.layout).toBe('two');
    act(() => setWidth(900));
    await waitFor(() => expect(screen.getByTestId('condition-panel').dataset.layout).toBe('one'));
    expect(within(screen.getByTestId('condition-panel')).getAllByRole('tab').length).toBe(CONDITION_GROUPS.length);
  });
  it('맨 위 StatTile 4개·[빈 칸 질문으로 채우기]·[모두 지우기], 묶음 채움 수, 글자 예산', async () => {
    const p = await openPanel();
    expect(within(p).getByTestId('panel-stat-filled-value').textContent).toBe(`0/${CONDITION_DEFS.length}`);
    expect(within(p).getByTestId('panel-stat-empty-value').textContent).not.toBe('0');
    expect(within(p).getByTestId('panel-ask-empty').textContent).toBe(PANEL_COPY.askEmpty);
    expect(within(p).getByTestId('panel-clear-all').textContent).toBe(PANEL_COPY.clearAll);
    for (const g of CONDITION_GROUPS) {
      const b = within(p).getByTestId(`panel-group-${g.id}`);
      expect(Number(b.dataset.total)).toBe(CONDITION_DEFS.filter((d) => d.group === g.id).length);
    }
    expect(within(p).getByTestId('panel-group-dot-money')).toBeTruthy();
    expect(budgetProblems(measureTextBudget(document).filter((r) => r.area === 'condition-panel'))).toEqual([]);
  });
  it('항목은 한 번씩: 묶음을 모두 돌면 conditionForm 항목과 같고 겹침 없음', async () => {
    const p = await openPanel();
    const seen: string[] = [];
    for (const g of CONDITION_GROUPS) {
      fireEvent.click(within(p).getByTestId(`panel-group-${g.id}`));
      seen.push(...rowKeys(p));
    }
    expect(new Set(seen).size).toBe(seen.length);
    // P55: 유형 칩 3개는 줄이 아니라 목적 칩 아래 유형 칩(TypeLensSection — 묶음 또는 "더 보기")에서 다룬다
    const lens = ['pref.outside_land_permit', 'pref.in_redevelopment', 'pref.officetel_only'];
    expect([...seen].sort()).toEqual(CONDITION_DEFS.map((d) => d.key).filter((k) => !lens.includes(k)).sort());
    fireEvent.click(within(p).getByTestId('lens-more-toggle'));
    for (const k of lens) expect(within(p).getByTestId(`lens-chip-${k.slice('pref.'.length)}`)).toBeInTheDocument();
  });
});

describe('P40 E-2 바꾸기', () => {
  it('빈 칸은 "비어 있어요" + [채우기], 저장하면 내가 고름', async () => {
    const p = await openPanel('funding.totalAssetsMan');
    const row = within(p).getByTestId('condition-row-funding.totalAssetsMan');
    expect(within(row).getByTestId('condition-row-value').textContent).toBe(EMPTY_TEXT);
    expect(within(row).getByTestId('condition-row-edit').textContent).toBe(PANEL_COPY.fill);
    fireEvent.click(within(row).getByTestId('condition-row-edit'));
    fireEvent.change(within(row).getByRole('textbox'), { target: { value: '70000' } });
    fireEvent.click(within(row).getByTestId('panel-editor-save'));
    await waitFor(() => expect(useAnalysisStore.getState().conditionProfile!.fields['funding.totalAssetsMan']).toMatchObject({ value: 70000, source: 'user' }));
  });
  it('선택지 바꾸기 → 내가 고름 + 출처 배지 설명', async () => {
    const p = await openPanel('listing.use');
    const row = within(p).getByTestId('condition-row-listing.use');
    fireEvent.click(within(row).getByTestId('condition-row-edit'));
    fireEvent.click(within(row).getByRole('button', { name: conditionDef('listing.use')!.valueLabels!.jeonse }));
    fireEvent.click(within(row).getByTestId('panel-editor-save'));
    await waitFor(() => expect(useAnalysisStore.getState().listing.use).toBe('jeonse'));
    const badge = within(screen.getByTestId('condition-row-listing.use')).getByTestId('condition-row-source');
    expect(badge.textContent).toContain(SOURCE_BADGE_LABEL.user);
    fireEvent.click(badge);
    expect(screen.getByTestId('condition-row-source-explain').textContent).toContain('직접');
  });
  // P46 D112 'no-loan' 규칙을 꺼서 근거 안내는 집 종류 규칙(no-officetel)으로 본다
  it("근거 안내: 집 종류(아파트만)가 '답에서 정함' 1칸의 근거, 저장 뒤 다시 정해진 칸을 강조", async () => {
    setCondition('listing.assetTypes', ['apartment'], 'user');
    const p = await openPanel('listing.assetTypes');
    const row = within(p).getByTestId('condition-row-listing.assetTypes');
    fireEvent.click(within(row).getByTestId('condition-row-edit'));
    expect(within(row).getByTestId('panel-derived-hint').textContent).toBe(PANEL_COPY.derivedHint(1));
    fireEvent.click(within(row).getByRole('button', { name: conditionDef('listing.assetTypes')!.valueLabels!.officetel }));
    fireEvent.click(within(row).getByTestId('panel-editor-save'));
    await waitFor(() => expect(within(screen.getByTestId('condition-panel')).getByTestId('condition-row-regions.officetelBand').dataset.highlight).toBe('1'));
  });
  it('답에서 정함 칸을 직접 바꾸면 내가 고름(고정) — 그 뒤 규칙표가 덮지 않는다', async () => {
    setCondition('listing.assetTypes', ['apartment'], 'user');
    const p = await openPanel('regions.officetelBand');
    const row = within(p).getByTestId('condition-row-regions.officetelBand');
    expect(row.dataset.na).toBe('1');
    const badge = within(row).getByTestId('condition-row-source');
    fireEvent.click(badge);
    expect(screen.getByTestId('condition-row-source-explain').textContent).toBe(DERIVE_RULES.find((r) => r.id === 'no-officetel')!.reason);
    fireEvent.click(within(row).getByTestId('condition-row-edit'));
    fireEvent.click(within(row).getByRole('button', { name: conditionDef('regions.officetelBand')!.valueLabels!.O2 }));
    fireEvent.click(within(row).getByTestId('panel-editor-save'));
    await waitFor(() => expect(useAnalysisStore.getState().conditionProfile!.fields['regions.officetelBand']).toMatchObject({ value: ['O2'], source: 'user', locked: true }));
    act(() => {
      setCondition('listing.assetTypes', ['apartment', 'officetel'], 'user');
      setCondition('listing.assetTypes', ['apartment'], 'user');
    });
    expect(useAnalysisStore.getState().conditionProfile!.fields['regions.officetelBand']).toMatchObject({ value: ['O2'], source: 'user' });
  });
  it('[모두 지우기]는 확인 뒤에만', async () => {
    setCondition('listing.use', 'jeonse', 'user');
    const p = await openPanel();
    fireEvent.click(within(p).getByTestId('panel-clear-all'));
    const confirm = screen.getByRole('dialog', { name: PANEL_COPY.clearConfirmTitle });
    expect(useAnalysisStore.getState().listing.use).toBe('jeonse');
    fireEvent.click(within(confirm).getByRole('button', { name: PANEL_COPY.clearConfirmOk }));
    await waitFor(() => expect(useAnalysisStore.getState().listing.use).toBe('live'));
    expect(useAnalysisStore.getState().conditionProfile!.fields['listing.use']!.source).toBe('default');
  });
});

describe('P40 E-3 칩 → 그 항목 줄', () => {
  it('범례 [넣기] 같은 칩 요청 → 패널이 그 묶음·줄로(편집 단추에 포커스)', async () => {
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    act(() => requestChipEditor('funding.totalAssetsMan'));
    const p = await screen.findByTestId('condition-panel', {}, { timeout: 10_000 });
    expect(within(p).getByTestId('panel-items').dataset.group).toBe('money');
    await waitFor(() => expect(document.activeElement).toBe(within(within(p).getByTestId('condition-row-funding.totalAssetsMan')).getByTestId('condition-row-edit')));
    act(() => requestChipEditor('loan'));
    await waitFor(() => expect(within(screen.getByTestId('condition-panel')).getByTestId('panel-items').dataset.group).toBe('loan'));
    act(() => closeConditionPanel());
  });
});
