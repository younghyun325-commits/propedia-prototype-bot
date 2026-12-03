/**
 * P53 2-4 원정 투자자인데 지금 경로에서 파랑 판정이 불가능하면(실거주 아파트가 아님) "대출 더해 보기"에 안내 한 줄.
 * 기존 안내(notLive)와 같은 뜻이라 두 줄이 나오지 않는다(이 경우 목적 문구 한 줄만). 판정은 그대로.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import LoanWhatIf from '../src/components/conditions/LoanWhatIf';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { PURPOSE_BLUE_NOTE } from '../src/lib/purposeCopy';
import { LOAN_WHATIF_COPY } from '../src/lib/fitLegendCopy';

beforeEach(() => {
  localStorage.clear();
  useAnalysisStore.getState().reset();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
});
afterEach(() => cleanup());

describe('P53 파랑 안내', () => {
  it('원정 투자자 + 전세 놓기 → 목적 문구 한 줄(같은 뜻의 기존 문구는 없음)', () => {
    act(() => {
      useAnalysisStore.getState().setPurpose('remote_investor');
      useAnalysisStore.setState({ listing: { assetTypes: ['apartment'], use: 'jeonse' } });
    });
    render(<LoanWhatIf />);
    const off = screen.getByTestId('loan-whatif-off');
    expect(off.textContent).toBe(PURPOSE_BLUE_NOTE);
    expect(document.body.textContent).not.toContain(LOAN_WHATIF_COPY.notLive);
    expect(document.body.textContent!.split('파랑').length - 1).toBe(1);
  });
  it('원정 투자자여도 실거주 아파트면 안내 없이 대출 더해 보기 칸(판정 경로 그대로)', () => {
    act(() => useAnalysisStore.getState().setPurpose('remote_investor'));
    render(<LoanWhatIf />);
    expect(screen.queryByTestId('loan-whatif-off')).toBeNull();
    expect(screen.getByTestId('loan-whatif')).toBeTruthy();
  });
  it('다른 목적·unset + 전세 놓기 → 기존 안내 그대로', () => {
    for (const p of ['unset', 'first_home', 'move_up'] as const) {
      act(() => {
        useAnalysisStore.getState().setPurpose(p);
        useAnalysisStore.setState({ listing: { assetTypes: ['apartment'], use: 'wolse' } });
      });
      const { unmount } = render(<LoanWhatIf />);
      expect(screen.getByTestId('loan-whatif-off').textContent).toBe(LOAN_WHATIF_COPY.notLive);
      unmount();
    }
  });
  it('문구 = 지시 그대로', () => {
    expect(PURPOSE_BLUE_NOTE).toBe("투자 목적 경로에서는 '대출을 더하면 맞아요'(파랑) 판정을 하지 않아요. 대출 규칙이 실거주를 기준으로 되어 있어서예요.");
  });
});
