/**
 * P53 2-1 접근성: 카드 묶음 role="radiogroup"·카드 role="radio"·aria-checked, 방향키(↓→↑←)·Home·End로 옮겨 가며 고름,
 * 스페이스·엔터로 고름, 고른 카드는 테두리 2px + 체크 표시(색만으로 구분하지 않음), 팝업이 열리면 첫 카드에 포커스.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import PurposeCards from '../src/components/conditions/PurposeCards';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { openQuestionPopup, resetConditionUi } from '../src/lib/conditionUiStore';
import { PURPOSES, type Purpose } from '../src/domain/purpose';
import { useState } from 'react';

beforeEach(() => {
  localStorage.clear();
  resetConditionUi();
  useAnalysisStore.getState().reset();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
});
afterEach(() => {
  act(() => resetConditionUi());
  cleanup();
});

function Harness({ onCommit }: { onCommit?: (p: Purpose) => void }) {
  const [v, setV] = useState<Purpose | null>(null);
  return <PurposeCards value={v} onChange={setV} onCommit={onCommit} autoFocus />;
}

describe('P53 목적 카드 접근성', () => {
  it('radiogroup·radio·aria-checked, 고른 카드는 테두리 2px + 체크 표시', () => {
    render(<Harness />);
    expect(screen.getByRole('radiogroup')).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(PURPOSES.length);
    for (const r of radios) expect(r.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(radios[2]!);
    expect(radios[2]!.getAttribute('aria-checked')).toBe('true');
    expect(radios[2]!.className).toMatch(/border-2/);
    expect(radios[2]!.querySelector('svg')).not.toBeNull();
    expect(radios[0]!.querySelector('svg')).toBeNull();
  });
  it('처음 포커스는 첫 카드, 방향키·Home·End로 옮겨 가며 고르고 Tab으로 닿는 카드는 하나(roving)', () => {
    render(<Harness />);
    const radios = () => screen.getAllByRole('radio');
    expect(document.activeElement).toBe(radios()[0]);
    fireEvent.keyDown(radios()[0]!, { key: 'ArrowDown' });
    expect(radios()[1]!.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(radios()[1]);
    fireEvent.keyDown(radios()[1]!, { key: 'ArrowRight' });
    expect(radios()[2]!.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(radios()[2]!, { key: 'ArrowUp' });
    expect(radios()[1]!.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(radios()[1]!, { key: 'End' });
    expect(radios()[3]!.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(radios()[3]!, { key: 'ArrowDown' });
    expect(radios()[0]!.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(radios()[0]!, { key: 'ArrowLeft' });
    expect(radios()[3]!.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(radios()[3]!, { key: 'Home' });
    expect(radios()[0]!.getAttribute('aria-checked')).toBe('true');
    expect(radios().filter((r) => r.tabIndex === 0)).toHaveLength(1);
  });
  it('스페이스·엔터로 고른다', () => {
    const got: Purpose[] = [];
    render(<Harness onCommit={(p) => got.push(p)} />);
    const radios = screen.getAllByRole('radio');
    fireEvent.keyDown(radios[1]!, { key: ' ' });
    fireEvent.keyDown(radios[3]!, { key: 'Enter' });
    expect(got).toEqual(['move_up', 'unset']);
  });
  it('첫 방문 팝업이 열리면 첫 카드에 포커스, 카드 묶음 이름 = 질문 제목', async () => {
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    act(() => openQuestionPopup('first', null));
    await screen.findByTestId('purpose-step', {}, { timeout: 10_000 });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('purpose-card-first_home')));
    const group = screen.getByRole('radiogroup');
    expect(document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent).toBe('어떤 목적으로 보세요?');
  });
});
