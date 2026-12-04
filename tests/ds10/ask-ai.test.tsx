/**
 * DS10 S10(D539) 담기 시트 "담은 단지 AI에게 비교 물어보기": 2곳 이상일 때만, 누르면 compare_complexes 글(이름·id·목적·조건 이름) 복사 — 돈 값 없음.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CartSheetV2 from '../../src/app/v2/list/CartSheetV2';
import { plainDetail as D } from '../../src/copy/plainDetail';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const cart = [
  { cx_id: 'kapt:A13583507', url_id: 'kapt-A13583507', name: '은마', areas: [] as string[], added_at: '2026-12-04T00:00:00Z' },
  { cx_id: 'kapt:A13519003', url_id: 'kapt-A13519003', name: '세곡 단지', areas: [] as string[], added_at: '2026-12-04T00:00:00Z' },
];
const renderSheet = (items: typeof cart) =>
  render(
    <MemoryRouter>
      <div data-ui="v2">
        <CartSheetV2 cart={items} items={[]} excluded={[]} desktop removed={null} onRemove={() => {}} onUndo={() => {}} onDetail={() => {}} onClose={() => {}} purpose="move_up" askConds={['역 거리', '세대 수']} />
      </div>
    </MemoryRouter>,
  );

describe('담은 단지 AI에게 비교 물어보기', () => {
  it('1곳이면 없음', () => {
    renderSheet(cart.slice(0, 1));
    expect(screen.queryByTestId('v2c-ai-link')).toBeNull();
  });
  it('2곳이면 단추 → 비교 글 복사(compare_complexes · 이름·id · 목적 · 조건 이름, 돈 값 없음)', async () => {
    const writes: string[] = [];
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: async (s: string) => void writes.push(s) } });
    renderSheet(cart);
    const b = screen.getByTestId('v2c-ai-link');
    expect(b.textContent).toBe(D.cart.aiCompare);
    fireEvent.click(b);
    expect((await screen.findByTestId('v2c-ai-status')).textContent).toBe(D.ai.copied);
    const t = writes[0]!;
    expect(t).toContain('compare_complexes');
    expect(t).toContain('kapt:A13583507');
    expect(t).toContain('kapt:A13519003');
    expect(t).toContain('move_up');
    expect(t).toContain('역 거리 · 세대 수');
    expect(t).not.toMatch(/억|만 ?원|예산|소득|대출|현금|가진 돈/);
  });
  it('복사가 안 되면 글 상자로 직접 복사', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined });
    renderSheet(cart);
    fireEvent.click(screen.getByTestId('v2c-ai-link'));
    expect((await screen.findByTestId('v2c-ai-status')).textContent).toBe(D.ai.failed);
    expect((screen.getByTestId('v2c-ai-text') as HTMLTextAreaElement).value).toContain('compare_complexes');
  });
});
