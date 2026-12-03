/**
 * P55 D187 0곳 칩: 숨기지 않고 흐린 모양(data-zero·aria-disabled), 누르면 켜지지 않고 사실 한 줄 "지금 데이터의 강남구 단지 중에는 이 유형이 없어요.".
 * 지금 실제 자료에는 0곳 칩이 없어(p55-lens-counts) 오피스텔 목록을 빈 목록으로 바꿔 시험한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { installFetch, overrideBody } from './helpers/smokeHarness';
import { lensOn, renderLens, resetWithPurpose } from './helpers/p55Lens';
import { TYPE_LENS_COPY as C } from '../src/lib/typeLensCopy';
import { gangnamLoaders } from '../src/data/loadGangnam';

const OFF = path.join(__dirname, '..', 'public', 'data', 'gangnam', 'officetels-complexes.json');

beforeEach(() => {
  localStorage.clear();
  installFetch();
  gangnamLoaders.officetelComplexes.reset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  gangnamLoaders.officetelComplexes.reset();
});

describe('P55 0곳 칩', () => {
  it('오피스텔 0곳: 흐리게 보이고 숨지 않음, 누르면 켜지지 않고 사실 한 줄', async () => {
    const empty = { ...(JSON.parse(fs.readFileSync(OFF, 'utf8')) as Record<string, unknown>), complexes: [] };
    overrideBody.set('/data/gangnam/officetels-complexes.json', JSON.stringify(empty));
    resetWithPurpose('remote_investor');
    renderLens();
    await waitFor(() => expect(screen.getByTestId('lens-count-officetel_only').textContent).toBe(C.count(0)), { timeout: 15_000 });
    const chip = screen.getByTestId('lens-chip-officetel_only');
    expect(chip).toHaveAttribute('data-zero', '1');
    expect(chip).toHaveAttribute('aria-disabled', 'true');
    expect(chip.className).toContain('opacity-60');
    fireEvent.click(chip);
    expect(lensOn('officetel_only')).toBe(false);
    expect(screen.getByTestId('lens-zero-msg').textContent).toBe(C.zero);
    expect(C.zero).toBe('지금 데이터의 강남구 단지 중에는 이 유형이 없어요.');
    // 0이 아닌 칩은 그대로 켜진다
    expect(screen.getByTestId('lens-chip-in_redevelopment')).toHaveAttribute('data-zero', '0');
  });
});
