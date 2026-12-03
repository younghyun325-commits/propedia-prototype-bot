/**
 * P55 D188 경매 안내 카드: 접힘, 제목 "경매로 사는 경우"·확인 전, 본문 지시 문장 그대로, 버튼 하나(주소 https://www.courtauction.go.kr — 매개변수·해시 없음),
 * 새 탭·rel noopener noreferrer, 누르거나 펼쳐도 조건·판정 입력이 바뀌지 않음.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { installFetch } from './helpers/smokeHarness';
import { renderLens, resetWithPurpose } from './helpers/p55Lens';
import { TYPE_LENS_COPY as C } from '../src/lib/typeLensCopy';
import { useAnalysisStore } from '../src/store/analysis';

const BODY =
  '토지거래허가구역 안이라도 경매로 사는 경우에는 허가가 필요 없는 예외가 있다고 알려져 있어요. 다만 예외에도 조건이 있고, 경매는 일반 매매와 절차·위험이 달라요. 원문과 전문가 확인이 필요해요.';

beforeEach(() => {
  localStorage.clear();
  installFetch();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P55 경매 안내 카드', () => {
  it('접힘 → 펼치면 문장 그대로·링크 하나(주소만·새 탭·rel)', async () => {
    resetWithPurpose('remote_investor');
    renderLens();
    const card = screen.getByTestId('auction-card');
    const t = within(card).getByTestId('auction-card-toggle');
    expect(t).toHaveAttribute('aria-expanded', 'false');
    expect(t.textContent).toContain(C.auctionTitle);
    expect(t.textContent).toContain('확인 전');
    expect(within(card).queryByTestId('auction-card-body')).toBeNull();
    fireEvent.click(t);
    await waitFor(() => expect(within(card).getByTestId('auction-card-text').textContent).toBe(BODY));
    const links = within(card).getAllByRole('link');
    expect(links).toHaveLength(1);
    const a = links[0]!;
    expect(a.getAttribute('href')).toBe('https://www.courtauction.go.kr');
    expect(new URL(a.getAttribute('href')!).search).toBe('');
    expect(new URL(a.getAttribute('href')!).hash).toBe('');
    expect(a).toHaveAttribute('target', '_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a.textContent).toBe(C.auctionButton);
  });
  it('지도·판정에 영향 없음: 펼치고 링크를 눌러도 조건 프로필·섹션이 그대로', async () => {
    resetWithPurpose('move_up');
    renderLens();
    const before = JSON.stringify({ p: useAnalysisStore.getState().conditionProfile?.fields, c: useAnalysisStore.getState().conditions });
    fireEvent.click(screen.getByTestId('auction-card-toggle'));
    const a = await screen.findByTestId('auction-card-link');
    a.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(a);
    expect(JSON.stringify({ p: useAnalysisStore.getState().conditionProfile?.fields, c: useAnalysisStore.getState().conditions })).toBe(before);
  });
});
