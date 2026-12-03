/**
 * A13-3 `/pay/:requestId` — 토스 결제위젯(테스트 키만, H-73). 주문은 서버가 만든다(금액도 서버) → 위젯 그리기 → 결제 요청(성공·실패 주소로 이동).
 * 공급자가 toss가 아니면 내 확인 요청 화면으로 돌아간다(가짜 결제는 거기서). 클라이언트 키가 `test_`가 아니면 위젯 없이 "결제 준비 중".
 */
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useSession } from '../auth/useSession';
import { callApi } from '../auth/serverApi';
import { AUTH_COPY } from '../auth/authModel';
import { customerKeyOf, isTestClientKey, PAY_RID_KEY, TOSS_COPY as C } from './tossModel';
import { loadToss, type TossWidgets } from './tossSdk';
import type { TestEventName } from '../../shared/testEvents';
/** A13d-3a 기록 조각은 늦게 받는다(정적 import면 첫 화면 묶음의 미리 받기 목록에 이름이 늘어남 — `/` 변화 0) */
const testEvent = (n: TestEventName) => void import('../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});

type Order = { orderId: string; amount: number; orderName: string; provider: string; clientKey?: string };
type St = 'loading' | 'not_ready' | 'ready' | 'failed' | 'busy';

export default function PayPage() {
  const { requestId = '' } = useParams();
  const s = useSession();
  const navigate = useNavigate();
  const [st, setSt] = useState<St>('loading');
  const widgets = useRef<TossWidgets | null>(null);
  const order = useRef<Order | null>(null);
  const token = s.status === 'signed_in' ? s.session.access_token : null;
  const userId = s.status === 'signed_in' ? s.session.user.id : null;

  useEffect(() => testEvent('pay_open'), []);
  useEffect(() => {
    if (!token || !userId) return;
    let alive = true;
    void (async () => {
      const o = await callApi<Order>('/api/pay/create-order', token, { request_id: requestId });
      if (!alive) return;
      if (!o.ok) return setSt('failed');
      if (o.data.provider !== 'toss') return navigate(`/me/requests/${requestId}`, { replace: true });
      if (!isTestClientKey(o.data.clientKey)) return setSt('not_ready');
      order.current = o.data;
      try {
        const tp = await loadToss(o.data.clientKey);
        const w = tp.widgets({ customerKey: await customerKeyOf(userId) });
        await w.setAmount({ currency: 'KRW', value: o.data.amount });
        await Promise.all([w.renderPaymentMethods({ selector: '#pay-methods', variantKey: 'DEFAULT' }), w.renderAgreement({ selector: '#pay-agreement', variantKey: 'AGREEMENT' })]);
        if (!alive) return;
        widgets.current = w;
        setSt('ready');
      } catch {
        if (alive) setSt('failed');
      }
    })();
    return () => {
      alive = false;
    };
  }, [token, userId, requestId, navigate]);

  if (s.status === 'signed_out' || s.status === 'none') return <Navigate to="/login?next=%2Fme" replace />;

  const pay = async () => {
    const w = widgets.current;
    const o = order.current;
    if (!w || !o) return;
    setSt('busy');
    try {
      sessionStorage.setItem(PAY_RID_KEY, requestId);
    } catch {
      /* 저장소 없음 — 실패 화면은 /me로 */
    }
    try {
      await w.requestPayment({ orderId: o.orderId, orderName: o.orderName, successUrl: `${window.location.origin}/pay/success`, failUrl: `${window.location.origin}/pay/fail` });
    } catch {
      setSt('ready');
    }
  };

  return (
    <section className="space-y-3" data-testid="pay-page" data-state={st} data-ready={st === 'loading' ? undefined : `pay-${st}`}>
      <h1 className="text-xl font-bold" data-testid="page-title">
        {C.title}
      </h1>
      <p className="text-sm font-medium" data-testid="pay-page-notice">
        {C.notice}
      </p>
      {st === 'loading' ? <p className="text-sm text-ink-sub">{C.loading}</p> : null}
      {st === 'not_ready' ? (
        <p className="text-sm text-ink-sub" data-testid="pay-page-not-ready">
          {C.notReady}
        </p>
      ) : null}
      {st === 'failed' ? (
        <p className="text-sm text-danger-ink" role="alert" data-testid="pay-page-failed">
          {C.failed}
        </p>
      ) : null}
      <div id="pay-methods" data-testid="pay-methods" />
      <div id="pay-agreement" data-testid="pay-agreement" />
      {st === 'ready' || st === 'busy' ? (
        <button
          type="button"
          onClick={() => void pay()}
          disabled={st === 'busy'}
          className="min-h-11 w-full rounded-control bg-primary px-3 font-semibold text-white disabled:opacity-50"
          data-testid="pay-page-submit"
        >
          {C.pay}
        </button>
      ) : null}
      <Link to={`/me/requests/${requestId}`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline">
        {s.status === 'loading' ? AUTH_COPY.requestsLoading : C.back}
      </Link>
    </section>
  );
}
