/**
 * P0-2(D331) 동의 문구 server_store에 "예산 구간은 말하지 않아도 리포트 비교용으로 저장" 한 줄 · text_version draft-2026-12b(여전히 draft) ·
 * 3단계 예산 스위치 아래 같은 뜻 한 줄(켜도 꺼도 보임).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { openList, seed } from '../listup/listHarness';
import { useAnalysisStore } from '../../../src/store/analysis';
import { CHECK_COPY as C } from '../../../src/app/check/checkCopy';
import { CHECK_TEXTS } from '../../../src/engine/check/questions';

vi.setConfig({ testTimeout: 40_000 });
afterEach(() => cleanup());

describe('P0-2 예산 구간 저장 명시', () => {
  it('동의 문구 버전·상태·한 줄', () => {
    expect(CHECK_TEXTS.consent.text_version).toBe('draft-2026-12b');
    expect(CHECK_TEXTS.consent.status).toBe('draft');
    const store = CHECK_TEXTS.consent.items.find((i) => i.id === 'server_store')!;
    expect(store.body).toContain('예산 구간(1억 단위)은 중개사무소에 말하지 않아도, 리포트에서 호가와 비교하려고 저장해요.');
  });

  it('3단계 예산 스위치 아래 안내는 켜도 꺼도 보인다', async () => {
    seed('N2c');
    useAnalysisStore.setState({ checkCart: [{ cx_id: 'kapt:A13583507', url_id: 'kapt-A13583507', name: '은마', areas: ['30'], added_at: '2026-12-01T00:00:00.000Z' }], checkDraft: null });
    openList('/check/new?step=3');
    await screen.findByTestId('check-ready', {}, { timeout: 25_000 });
    const row = () => screen.getAllByTestId('check-toggle').find((li) => li.getAttribute('data-t') === 'budget')!;
    expect(row().querySelector('[data-testid="check-budget-stored"]')!.textContent).toBe(C.budgetStoredNote);
    fireEvent.click(row().querySelector('input')!);
    expect(row().querySelector('[data-testid="check-budget-stored"]')!.textContent).toBe(C.budgetStoredNote);
    expect(screen.getAllByTestId('check-budget-stored')).toHaveLength(1);
  });
});
