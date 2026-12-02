/**
 * A10-2 `/me/requests/:id` 결제 영역(지연 묶음). 상태 submitted면 가격 줄 + "테스트 결제하기" → 안내("실제 돈은 나가지 않아요") → create-order → 가짜 결제 키 → confirm → onPaid.
 * 금액은 서버가 정한다(화면 줄은 pricing.json으로 보여 주기만). 공급자가 toss면 "결제 화면 준비 중"(H-73). 결제 키는 화면·저장소에 남기지 않는다.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { callApi } from './serverApi';
import { PAY_COPY as C } from './payCopy';
import type { TestEventName } from '../../shared/testEvents';
/** A13d-3a 기록 조각은 늦게 받는다(정적 import면 첫 화면 묶음의 미리 받기 목록에 이름이 늘어남 — `/` 변화 0) */
const testEvent = (n: TestEventName) => void import('../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});

export interface PaySectionProps {
  requestId: string;
  status: string;
  billable: number;
  token: string;
  serverOn: boolean;
  onPaid: () => void;
  fetchImpl?: typeof fetch;
}

const fakeKey = () => {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return `fake_${Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')}`;
};

export default function PaySection({ requestId, status, billable, token, serverOn, onPaid, fetchImpl }: PaySectionProps) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy' | 'failed' | 'toss'>('idle');
  const navigate = useNavigate();
  const paid = status === 'paid' || status === 'in_progress' || status === 'done';

  // A13-3: 공급자가 toss면 결제위젯 화면(/pay/:id)으로, fake면 지금처럼 가짜 결제(묻기 → 진행). blocked·확인 실패면 결제하지 않음
  const start = async () => {
    testEvent('pay_open');
    try {
      const r = await (fetchImpl ?? fetch)('/api/health');
      const h = (await r.json()) as { provider?: string };
      if (h.provider === 'toss') return navigate(`/pay/${requestId}`);
      if (h.provider === 'fake') return setStep('confirm');
      setStep('toss');
    } catch {
      setStep('failed');
    }
  };

  const run = async () => {
    setStep('busy');
    const o = await callApi<{ orderId: string; amount: number; provider: string }>('/api/pay/create-order', token, { request_id: requestId }, fetchImpl);
    if (!o.ok) return setStep('failed');
    if (o.data.provider !== 'fake') return setStep('toss');
    const c = await callApi<{ ok: boolean }>('/api/pay/confirm', token, { orderId: o.data.orderId, paymentKey: fakeKey(), amount: o.data.amount }, fetchImpl);
    if (!c.ok || !c.data.ok) return setStep('failed');
    setStep('idle');
    testEvent('pay_done');
    onPaid();
  };

  return (
    <section className="space-y-2 rounded-card border border-border p-3 text-sm" data-testid="pay-section" data-status={status}>
      <h2 className="font-semibold">{C.title}</h2>
      {status === 'refunded' ? (
        <p data-testid="pay-refunded">{C.refundedRequest}</p>
      ) : paid ? (
        <p className="inline-flex items-center rounded-control border border-border px-2 py-1" data-testid="pay-paid">
          ✓ {C.paidBadge}
        </p>
      ) : status === 'submitted' ? (
        <>
          <p data-testid="pay-price">{billable > 0 ? C.priceLine(billable) : C.noItems}</p>
          {!serverOn ? (
            <p className="text-ink-sub" data-testid="pay-server-off">
              {C.serverOff}
            </p>
          ) : step === 'confirm' ? (
            <div className="space-y-2" role="alertdialog" aria-labelledby="pay-notice" data-testid="pay-confirm">
              <p id="pay-notice" className="font-medium">
                {C.confirmNotice}
              </p>
              <div className="flex gap-2">
                <button type="button" className="min-h-11 rounded-control bg-primary px-3 font-semibold text-white" onClick={() => void run()} data-testid="pay-confirm-yes">
                  {C.confirmYes}
                </button>
                <button type="button" className="min-h-11 rounded-control border border-border px-3" onClick={() => setStep('idle')} data-testid="pay-confirm-no">
                  {C.confirmNo}
                </button>
              </div>
            </div>
          ) : step === 'busy' ? (
            <p aria-live="polite">{C.busy}</p>
          ) : step === 'toss' ? (
            <p data-testid="pay-toss">{C.tossNotReady}</p>
          ) : (
            <>
              {step === 'failed' ? (
                <p className="text-danger-ink" role="alert" data-testid="pay-failed">
                  {C.failed}
                </p>
              ) : null}
              <button
                type="button"
                className="min-h-11 rounded-control bg-primary px-3 font-semibold text-white disabled:opacity-50"
                disabled={billable < 1}
                onClick={() => void start()}
                data-testid="pay-button"
              >
                {C.payButton}
              </button>
            </>
          )}
        </>
      ) : null}
    </section>
  );
}
