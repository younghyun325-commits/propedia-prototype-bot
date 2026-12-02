/**
 * DS7-2 새 결제 화면 `/pay/:requestId` · `/pay/success` · `/pay/fail`(새 셸 flow). 가짜(fake)·토스 테스트 둘 다 같은 화면.
 * 주문·금액·확인은 옛 흐름과 같은 서버 API(`/api/pay/create-order`·`/api/pay/confirm`)를 그대로 — 화면은 금액을 계산하지 않고 서버가 준 값만 보인다.
 * 맨 위에 늘 "테스트 결제예요 · 실제로 돈이 나가지 않아요". 진행 중엔 나가기 경고(beforeunload), 끝나면 요청 상세로, 실패·취소는 이유 한 줄(reqModel payFailText) + 다시 시도 / 담기로 돌아가기.
 * 토스 콜백 쿼리(paymentKey·orderId·amount·code·message)는 처음 그릴 때 메모리로 읽고 바로 주소에서 지운다(replaceState). 주소에 금액·개인 값을 넣지 않는다.
 * `live_` 키 막기·PAYMENT_PROVIDER 기본값은 서버 그대로(이 화면은 손대지 않음 — 클라이언트 키가 test_가 아니면 위젯도 띄우지 않음).
 */
import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { plainCheck as P } from '../../../copy/plainCheck';
import Button from '../../../ui/Button';
import GlassCard from '../../../ui/GlassCard';
import { LinkButton } from '../parts';
import { useSession } from '../../../features/auth/useSession';
import { callApi } from '../../../features/auth/serverApi';
import { serverFlagOn } from '../../../lib/reviewSession';
import { customerKeyOf, failParams, isTestClientKey, PAY_RID_KEY, successParams } from '../../../features/pay/tossModel';
import { loadToss, type TossWidgets } from '../../../features/pay/tossSdk';
import { payFailText } from './reqModel';
import './req.css';

const Y = P.pay;
type Order = { orderId: string; amount: number; orderName: string; provider: string; clientKey?: string };
export type PayState = 'loading' | 'ready' | 'busy' | 'done' | 'fail' | 'not_ready' | 'server_off';

const testEvent = (n: 'pay_open' | 'pay_done') => void import('../../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});
const clearQuery = () => {
  if (window.location.search || window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname);
};
const savedRid = (): string | null => {
  try {
    const v = sessionStorage.getItem(PAY_RID_KEY);
    return v && /^[A-Za-z0-9-]{1,64}$/.test(v) ? v : null;
  } catch {
    return null;
  }
};
const saveRid = (rid: string) => {
  try {
    sessionStorage.setItem(PAY_RID_KEY, rid);
  } catch {
    /* 저장소 없음 */
  }
};
const fakeKey = () => `fake_${Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('')}`;
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

export interface PayV2ViewProps {
  state: PayState;
  /** 서버가 준 금액(원) — 화면은 계산하지 않음 */
  amount: number | null;
  count: number | null;
  reason: string | null;
  requestId: string | null;
  /** 토스 위젯 자리(토스일 때만) */
  toss: boolean;
  onPay: () => void;
  onRetry: () => void;
}

export function PayV2View({ state, amount, count, reason, requestId, toss, onPay, onRetry }: PayV2ViewProps) {
  return (
    <div className="v2r v2p" data-testid="v2p-page" data-state={state} data-ready={state === 'loading' ? undefined : `pay-${state}`}>
      <p className="v2p-badge" data-copy="card-line" data-testid="v2p-test-badge">
        {Y.badge}
      </p>
      {state === 'done' ? (
        <GlassCard pad="md" className="v2p-card" data-testid="v2p-done">
          <h1 className="v2r-title" tabIndex={-1}>
            {Y.doneTitle}
          </h1>
          <p className="v2r-desc" data-copy="desc">
            {Y.doneNote}
          </p>
          {requestId && (
            <LinkButton to={`/me/requests/${encodeURIComponent(requestId)}`} full testId="v2p-to-request">
              {Y.toRequest}
            </LinkButton>
          )}
        </GlassCard>
      ) : state === 'fail' ? (
        <GlassCard pad="md" className="v2p-card" data-testid="v2p-fail">
          <h1 className="v2r-title" tabIndex={-1}>
            {Y.failTitle}
          </h1>
          <p className="v2r-desc" data-copy="desc" role="alert" data-testid="v2p-reason">
            {reason ?? Y.reason.UNKNOWN}
          </p>
          <div className="v2p-btns">
            {requestId && (
              <Button variant="primary" full onClick={onRetry} data-testid="v2p-retry">
                {Y.retry}
              </Button>
            )}
            <LinkButton to="/list" variant="glass" full testId="v2p-to-cart">
              {Y.toCart}
            </LinkButton>
          </div>
        </GlassCard>
      ) : (
        <GlassCard pad="md" className="v2p-card" data-testid="v2p-main">
          <h1 className="v2r-title" tabIndex={-1}>
            {Y.title}
          </h1>
          {state === 'loading' && (
            <p className="v2r-desc" data-copy="desc" aria-busy="true">
              {Y.loading}
            </p>
          )}
          {state === 'server_off' && (
            <p className="v2r-desc" data-copy="desc" data-testid="v2p-server-off">
              {Y.serverOff}
            </p>
          )}
          {state === 'not_ready' && (
            <p className="v2r-desc" data-copy="desc" data-testid="v2p-not-ready">
              {Y.notReady}
            </p>
          )}
          {(state === 'ready' || state === 'busy') && amount !== null && (
            <dl className="v2p-amount" data-testid="v2p-amount">
              <dt data-copy="card-line">{Y.amount}</dt>
              <dd data-copy="card-line">
                <strong data-role="name">{won(amount)}</strong>
                {count !== null && <span> · {Y.count(count)}</span>}
              </dd>
            </dl>
          )}
          {toss && (
            <>
              <div id="pay-methods" data-testid="pay-methods" data-copy-ignore="" />
              <div id="pay-agreement" data-testid="pay-agreement" data-copy-ignore="" />
            </>
          )}
          {state === 'busy' ? (
            <div className="v2p-busy" role="status" data-testid="v2p-busy">
              <span className="v2p-spin" aria-hidden="true" />
              <p data-copy="card-line">{Y.busy}</p>
              <p data-copy="card-line">{Y.busyNote}</p>
            </div>
          ) : state === 'ready' ? (
            <Button variant="primary" full onClick={onPay} data-testid="v2p-pay">
              {Y.payBtn}
            </Button>
          ) : null}
        </GlassCard>
      )}
    </div>
  );
}

export default function PayV2() {
  const loc = useLocation();
  const kind = loc.pathname.replace(/\/+$/, '') === '/pay/success' ? 'success' : loc.pathname.replace(/\/+$/, '') === '/pay/fail' ? 'fail' : 'pay';
  if (kind === 'success') return <PaySuccessV2 />;
  if (kind === 'fail') return <PayFailV2 />;
  return <PayOrderV2 />;
}

/** 진행 중이면 나가기 경고 */
function useLeaveWarn(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = Y.leaveWarn;
      return Y.leaveWarn;
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [on]);
}

function PayOrderV2() {
  const { requestId = '' } = useParams();
  const s = useSession();
  const navigate = useNavigate();
  const [state, setState] = useState<PayState>('loading');
  const [reason, setReason] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [rev, setRev] = useState(0);
  const widgets = useRef<TossWidgets | null>(null);
  const token = s.status === 'signed_in' ? s.session.access_token : null;
  const userId = s.status === 'signed_in' ? s.session.user.id : null;
  const serverOn = serverFlagOn();
  useLeaveWarn(state === 'busy');
  useEffect(() => testEvent('pay_open'), []);

  useEffect(() => {
    if (!token || !userId || !serverOn) return;
    let alive = true;
    void (async () => {
      const o = await callApi<Order>('/api/pay/create-order', token, { request_id: requestId });
      if (!alive) return;
      if (!o.ok) {
        setReason(payFailText(o.code));
        return setState('fail');
      }
      setOrder(o.data);
      if (o.data.provider === 'fake') return setState('ready');
      if (o.data.provider !== 'toss' || !isTestClientKey(o.data.clientKey)) return setState('not_ready');
      try {
        const tp = await loadToss(o.data.clientKey);
        const w = tp.widgets({ customerKey: await customerKeyOf(userId) });
        await w.setAmount({ currency: 'KRW', value: o.data.amount });
        await Promise.all([w.renderPaymentMethods({ selector: '#pay-methods', variantKey: 'DEFAULT' }), w.renderAgreement({ selector: '#pay-agreement', variantKey: 'AGREEMENT' })]);
        if (!alive) return;
        widgets.current = w;
        setState('ready');
      } catch {
        if (!alive) return;
        setReason(payFailText('UNKNOWN'));
        setState('fail');
      }
    })();
    return () => {
      alive = false;
    };
  }, [token, userId, requestId, rev, serverOn]);

  if (s.status === 'signed_out' || s.status === 'none') return <Navigate to="/login?next=%2Fme" replace />;

  const pay = async () => {
    if (!order || !token) return;
    setState('busy');
    saveRid(requestId);
    if (order.provider === 'fake') {
      const c = await callApi<{ ok: boolean }>('/api/pay/confirm', token, { orderId: order.orderId, paymentKey: fakeKey(), amount: order.amount });
      if (!c.ok || !c.data.ok) {
        setReason(payFailText(c.ok ? 'CONFIRM_FAILED' : c.code));
        return setState('fail');
      }
      testEvent('pay_done');
      return setState('done');
    }
    const w = widgets.current;
    if (!w) return setState('ready');
    try {
      await w.requestPayment({ orderId: order.orderId, orderName: order.orderName, successUrl: `${window.location.origin}/pay/success`, failUrl: `${window.location.origin}/pay/fail` });
    } catch {
      setState('ready');
    }
  };

  return (
    <PayV2View
      state={s.status === 'loading' ? 'loading' : !serverOn ? 'server_off' : state}
      amount={order?.amount ?? null}
      count={null}
      reason={reason}
      requestId={requestId}
      toss={order?.provider === 'toss' && state !== 'not_ready'}
      onPay={() => void pay()}
      onRetry={() => {
        setReason(null);
        setOrder(null);
        setState('loading');
        setRev((n) => n + 1);
        navigate(`/pay/${encodeURIComponent(requestId)}`, { replace: true });
      }}
    />
  );
}

function PaySuccessV2() {
  const s = useSession();
  const navigate = useNavigate();
  // 처음 그릴 때 한 번 읽고(메모리) 바로 주소에서 지움
  const [params] = useState(() => successParams(window.location.search));
  useEffect(() => clearQuery(), []);
  const [state, setState] = useState<PayState>(params ? 'busy' : 'fail');
  const [rid, setRid] = useState<string | null>(() => savedRid());
  const token = s.status === 'signed_in' ? s.session.access_token : null;
  useLeaveWarn(state === 'busy');
  useEffect(() => {
    if (!token || !params) return;
    let alive = true;
    void callApi<{ ok: boolean; request_id?: string }>('/api/pay/confirm', token, params).then((r) => {
      if (!alive) return;
      if (r.ok && r.data.ok) {
        setRid(r.data.request_id ?? savedRid());
        testEvent('pay_done');
        setState('done');
      } else setState('fail');
    });
    return () => {
      alive = false;
    };
  }, [token, params]);
  if (s.status === 'signed_out' || s.status === 'none') return <Navigate to="/me" replace />;
  return (
    <PayV2View
      state={state}
      amount={null}
      count={null}
      reason={payFailText('CONFIRM_FAILED')}
      requestId={rid}
      toss={false}
      onPay={() => {}}
      onRetry={() => rid && navigate(`/pay/${encodeURIComponent(rid)}`)}
    />
  );
}

function PayFailV2() {
  const navigate = useNavigate();
  const [p] = useState(() => failParams(window.location.search));
  useEffect(() => clearQuery(), []);
  const rid = savedRid();
  return <PayV2View state="fail" amount={null} count={null} reason={payFailText(p.code)} requestId={rid} toss={false} onPay={() => {}} onRetry={() => rid && navigate(`/pay/${encodeURIComponent(rid)}`)} />;
}
