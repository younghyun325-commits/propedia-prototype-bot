/**
 * P53 2-2 목적 칩(내 조건 패널 맨 위): 글("목적 정하기 ✎" / "내 목적: 원정 투자자 ✎"), 누르면 팝오버(카드 4개), 고르면 바로 적용·닫힘,
 * 목적이 바뀌면 3초 알림(문구 그대로, P54에서 "(준비 중)"을 지움), 같은 목적을 다시 고르면 알림 없음, Esc로 닫고 칩으로 포커스.
 * 활용 방식을 미리 골랐으면 활용 방식 줄 강조.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import PurposeChip from '../src/components/conditions/PurposeChip';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { openConditionPanel, resetConditionUi, useConditionUi } from '../src/lib/conditionUiStore';
import { PURPOSE_CHANGED_TOAST, PURPOSE_TOAST_MS, purposeChipText } from '../src/lib/purposeCopy';

beforeEach(() => {
  localStorage.clear();
  resetConditionUi();
  useAnalysisStore.getState().reset();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
});
afterEach(() => {
  act(() => resetConditionUi());
  cleanup();
  vi.useRealTimers();
});

const renderChip = () =>
  render(
    <MemoryRouter>
      <PurposeChip />
      <ConditionOverlays />
    </MemoryRouter>,
  );

describe('P53 목적 칩', () => {
  it('칩 글: unset은 "목적 정하기 ✎", 고른 뒤 "내 목적: … ✎"', () => {
    renderChip();
    expect(screen.getByTestId('purpose-chip').textContent).toBe('목적 정하기 ✎');
    expect(purposeChipText('unset')).toBe('목적 정하기 ✎');
    act(() => useAnalysisStore.getState().setPurpose('remote_investor'));
    expect(screen.getByTestId('purpose-chip').textContent).toBe('내 목적: 원정 투자자 ✎');
    expect(purposeChipText('remote_investor')).toBe('내 목적: 원정 투자자 ✎');
  });
  it('누르면 팝오버(카드 4개, 지금 목적 골라져 있음), 고르면 적용·닫힘·알림 3초, 칩으로 포커스', async () => {
    renderChip();
    const chip = screen.getByTestId('purpose-chip');
    expect(chip.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(chip);
    const pop = screen.getByTestId('purpose-chip-popover');
    expect(pop.getAttribute('role')).toBe('dialog');
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(screen.getByTestId('purpose-card-unset').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByTestId('purpose-card-move_up'));
    expect(screen.queryByTestId('purpose-chip-popover')).toBeNull();
    expect(useAnalysisStore.getState().purpose).toBe('move_up');
    const toast = await screen.findByTestId('purpose-toast');
    expect(toast.textContent).toBe(PURPOSE_CHANGED_TOAST);
    // P54 4-4 "(준비 중)"을 지웠다
    expect(PURPOSE_CHANGED_TOAST).toBe('목적을 바꿨어요. 단지를 누르면 이 목적에 맞춘 설명이 나와요.');
    expect(PURPOSE_TOAST_MS).toBe(3000);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('purpose-chip')));
    await waitFor(() => expect(screen.queryByTestId('purpose-toast')).toBeNull(), { timeout: PURPOSE_TOAST_MS + 2000 });
  });
  it('같은 목적을 다시 고르면 알림이 없다, Esc로 닫는다', () => {
    act(() => useAnalysisStore.getState().setPurpose('first_home'));
    renderChip();
    fireEvent.click(screen.getByTestId('purpose-chip'));
    fireEvent.click(screen.getByTestId('purpose-card-first_home'));
    expect(useConditionUi.getState().purposeToast).toBeNull();
    fireEvent.click(screen.getByTestId('purpose-chip'));
    fireEvent.keyDown(screen.getByTestId('purpose-chip-popover'), { key: 'Escape' });
    expect(screen.queryByTestId('purpose-chip-popover')).toBeNull();
  });
  it('내 조건 패널 맨 위에 칩이 있고, 목적이 활용 방식을 미리 고르면 활용 방식 줄을 강조한다', async () => {
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    act(() => openConditionPanel(null, 'use'));
    const panel = await screen.findByTestId('condition-panel', {}, { timeout: 10_000 });
    const chip = screen.getByTestId('purpose-chip');
    // 칩이 통계 칸보다 앞(맨 위)
    expect(chip.compareDocumentPosition(screen.getByTestId('panel-stats')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(chip);
    fireEvent.click(screen.getByTestId('purpose-card-remote_investor'));
    await waitFor(() => expect(panel.querySelector('[data-testid="condition-row-listing.use"]')?.getAttribute('data-highlight')).toBe('1'));
    expect(useAnalysisStore.getState().listing.use).toBe('jeonse');
  });
  it('P54 4-4: 알림 상수의 "P54에서 제거" 표시와 "(준비 중)"을 지웠다', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'purposeCopy.ts'), 'utf8');
    expect(src).not.toMatch(/P54에서 제거/);
    expect(src).not.toContain('(준비 중)');
  });
});
