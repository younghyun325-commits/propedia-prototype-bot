/**
 * P55 3-4 목적을 바꿔도 켜 둔 칩은 꺼지지 않는다. 묶음에서 빠진 켜진 칩은 "더 보기" 안에 켜진 채로 남고, 접힘 제목 옆 "켜진 조건 n개".
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { installFetch } from './helpers/smokeHarness';
import { groupChipIds, lensOn, moreChipIds, renderLens, resetWithPurpose } from './helpers/p55Lens';
import { TYPE_LENS_COPY as C } from '../src/lib/typeLensCopy';
import { setPurposeWithPreselect } from '../src/lib/purposeStore';

beforeEach(() => {
  localStorage.clear();
  installFetch();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P55 켜진 칩 유지', () => {
  it('원정 투자자에서 오피스텔을 켜고 무주택으로 바꾸면 더 보기 안에서 켜진 채, "켜진 조건 1개"', () => {
    resetWithPurpose('remote_investor');
    renderLens();
    fireEvent.click(screen.getByTestId('lens-chip-officetel_only'));
    expect(lensOn('officetel_only')).toBe(true);
    expect(screen.getByTestId('lens-chip-officetel_only')).toHaveAttribute('aria-pressed', 'true');
    act(() => void setPurposeWithPreselect('first_home'));
    expect(lensOn('officetel_only')).toBe(true);
    expect(groupChipIds()).toEqual([]);
    expect(screen.getByTestId('lens-more-on').textContent).toContain(C.onCount(1));
    fireEvent.click(screen.getByTestId('lens-more-toggle'));
    expect(moreChipIds()).toContain('officetel_only');
    expect(screen.getByTestId('lens-chip-officetel_only')).toHaveAttribute('aria-pressed', 'true');
  });
  it('켜진 칩이 묶음 안에 있으면 "켜진 조건" 표시 없음, 다시 누르면 꺼짐', () => {
    resetWithPurpose('move_up');
    renderLens();
    fireEvent.click(screen.getByTestId('lens-chip-in_redevelopment'));
    expect(lensOn('in_redevelopment')).toBe(true);
    expect(screen.queryByTestId('lens-more-on')).toBeNull();
    fireEvent.click(screen.getByTestId('lens-chip-in_redevelopment'));
    expect(lensOn('in_redevelopment')).toBe(false);
  });
  it('두 개가 더 보기에 숨으면 "켜진 조건 2개"', () => {
    resetWithPurpose('remote_investor');
    renderLens();
    fireEvent.click(screen.getByTestId('lens-chip-officetel_only'));
    fireEvent.click(screen.getByTestId('lens-chip-outside_land_permit'));
    act(() => void setPurposeWithPreselect('unset'));
    expect(screen.getByTestId('lens-more-on').textContent).toContain(C.onCount(2));
  });
});
