/** A10-2 결제 영역 화면(가짜 fetch — 네트워크 없음). A13-3: 누르면 먼저 /api/health 공급자 확인 → toss면 /pay/:id, fake면 지금처럼. */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactElement } from 'react';
import PaySection from '../../src/features/auth/PaySection';
import { PAY_COPY, UNIT_PRICE } from '../../src/features/auth/payCopy';
import { forbiddenIn } from '../../src/lib/wording';

afterEach(cleanup);

type Call = { url: string; body: Record<string, unknown> };
function fakeFetch(provider = 'fake', confirmOk = true) {
  const calls: Call[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    if (url === '/api/health') return new Response(JSON.stringify({ ok: true, serverEnabled: true, provider, bundleVersion: 'x' }), { status: 200 });
    const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    calls.push({ url, body });
    if (url === '/api/pay/create-order') return new Response(JSON.stringify({ orderId: 'pb_' + 'a'.repeat(32), amount: 9800, orderName: '확인 요청 2건', provider }), { status: 201 });
    return new Response(JSON.stringify(confirmOk ? { ok: true, status: 'paid' } : { ok: false, code: 'FAKE_DECLINED' }), { status: confirmOk ? 200 : 402 });
  }) as unknown as typeof fetch;
  return { calls, f };
}

const base = { requestId: 'r1', billable: 2, token: 'tok', serverOn: true, onPaid: () => {} };
const show = (el: ReactElement) =>
  render(
    <MemoryRouter initialEntries={['/me/requests/r1']}>
      <Routes>
        <Route path="/me/requests/:id" element={el} />
        <Route path="/pay/:requestId" element={<p data-testid="pay-route">결제 화면</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe('결제 영역', () => {
  it('submitted: 가격 줄은 pricing 값, 임시 가격 표시', () => {
    show(<PaySection {...base} status="submitted" />);
    expect(UNIT_PRICE).toBe(4900);
    expect(screen.getByTestId('pay-price').textContent).toBe('확인 2건 × 4,900원 = 9,800원 (프로토타입 임시 가격)');
  });
  it('fake: 먼저 "실제 돈은 나가지 않아요" 안내 → 진행하면 create-order → fake_ 키로 confirm → onPaid', async () => {
    const { calls, f } = fakeFetch();
    let paid = 0;
    show(<PaySection {...base} status="submitted" fetchImpl={f} onPaid={() => paid++} />);
    fireEvent.click(screen.getByTestId('pay-button'));
    await waitFor(() => expect(screen.getByTestId('pay-confirm').textContent).toContain(PAY_COPY.confirmNotice));
    expect(calls).toHaveLength(0);
    fireEvent.click(screen.getByTestId('pay-confirm-yes'));
    await waitFor(() => expect(paid).toBe(1));
    expect(calls.map((c) => c.url)).toEqual(['/api/pay/create-order', '/api/pay/confirm']);
    expect(calls[0]!.body).toEqual({ request_id: 'r1' });
    expect(String(calls[1]!.body.paymentKey)).toMatch(/^fake_[0-9a-f]{32}$/);
    expect(calls[1]!.body.amount).toBe(9800);
  });
  it('그만두기는 아무것도 부르지 않음', async () => {
    const { calls, f } = fakeFetch();
    show(<PaySection {...base} status="submitted" fetchImpl={f} />);
    fireEvent.click(screen.getByTestId('pay-button'));
    await waitFor(() => expect(screen.getByTestId('pay-confirm-no')).toBeTruthy());
    fireEvent.click(screen.getByTestId('pay-confirm-no'));
    expect(calls).toHaveLength(0);
    expect(screen.getByTestId('pay-button')).toBeTruthy();
  });
  it('실패하면 안내 + 다시 누를 수 있음', async () => {
    const { f } = fakeFetch('fake', false);
    show(<PaySection {...base} status="submitted" fetchImpl={f} />);
    fireEvent.click(screen.getByTestId('pay-button'));
    await waitFor(() => expect(screen.getByTestId('pay-confirm-yes')).toBeTruthy());
    fireEvent.click(screen.getByTestId('pay-confirm-yes'));
    await waitFor(() => expect(screen.getByTestId('pay-failed')).toBeTruthy());
  });
  it('A13-3 공급자가 toss면 결제위젯 화면(/pay/:id)으로(주문·확인 부르지 않음)', async () => {
    const { calls, f } = fakeFetch('toss');
    show(<PaySection {...base} status="submitted" fetchImpl={f} />);
    fireEvent.click(screen.getByTestId('pay-button'));
    await waitFor(() => expect(screen.getByTestId('pay-route')).toBeTruthy());
    expect(calls).toHaveLength(0);
  });
  it('공급자가 blocked면 "결제 화면 준비 중"(결제하지 않음)', async () => {
    const { calls, f } = fakeFetch('blocked');
    show(<PaySection {...base} status="submitted" fetchImpl={f} />);
    fireEvent.click(screen.getByTestId('pay-button'));
    await waitFor(() => expect(screen.getByTestId('pay-toss').textContent).toBe(PAY_COPY.tossNotReady));
    expect(calls).toHaveLength(0);
  });
  it('paid 뒤에는 결제 완료 배지, refunded면 환불 안내, 서버 꺼짐이면 버튼 없음', () => {
    show(<PaySection {...base} status="paid" />);
    expect(screen.getByTestId('pay-paid').textContent).toContain('테스트 결제');
    cleanup();
    show(<PaySection {...base} status="refunded" />);
    expect(screen.getByTestId('pay-refunded')).toBeTruthy();
    cleanup();
    show(<PaySection {...base} status="submitted" serverOn={false} />);
    expect(screen.queryByTestId('pay-button')).toBeNull();
    expect(screen.getByTestId('pay-server-off')).toBeTruthy();
  });
  it('문구에 점수·순위·추천 표현 없음', () => {
    const all = Object.values(PAY_COPY).map((v) => (typeof v === 'function' ? v(2) : v)).join(' ');
    expect(forbiddenIn(all)).toEqual([]);
    expect(all).not.toMatch(/점수|순위|추천/);
  });
});
