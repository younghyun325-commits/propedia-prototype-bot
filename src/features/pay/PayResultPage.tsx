/**
 * A13-3 `/pay/success` · `/pay/fail` — 토스 결제창에서 돌아오는 자리.
 * 성공: 쿼리(paymentKey·orderId·amount)를 메모리로 읽고 **바로 주소에서 지운다**(history.replaceState) → 서버 확인(POST /api/pay/confirm, 금액은 서버가 대조)
 *   → 성공하면 내 확인 요청 화면으로. 결제 키는 화면·저장소·로그에 남기지 않는다.
 * 실패: 코드(영대문자만)·짧은 메시지를 보이고 내 확인 요청으로(요청 id는 결제 직전 sessionStorage에 둔 id).
 */
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useSession } from '../auth/useSession';
import { callApi } from '../auth/serverApi';
import { failParams, PAY_RID_KEY, successParams, TOSS_COPY as C } from './tossModel';
import type { TestEventName } from '../../shared/testEvents';
/** A13d-3a 기록 조각은 늦게 받는다(정적 import면 첫 화면 묶음의 미리 받기 목록에 이름이 늘어남 — `/` 변화 0) */
const testEvent = (n: TestEventName) => void import('../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});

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

export function PaySuccessPage() {
  const s = useSession();
  const navigate = useNavigate();
  // 처음 그릴 때 한 번 읽고(메모리) 바로 주소에서 지움
  const [params] = useState(() => successParams(window.location.search));
  const [err, setErr] = useState(false);
  useEffect(() => clearQuery(), []);
  const token = s.status === 'signed_in' ? s.session.access_token : null;
  useEffect(() => {
    if (!token || !params) return;
    let alive = true;
    void callApi<{ ok: boolean; request_id?: string }>('/api/pay/confirm', token, params).then((r) => {
      if (!alive) return;
      const rid = r.ok && r.data.ok ? (r.data.request_id ?? savedRid()) : null;
      if (rid) testEvent('pay_done');
      if (rid) navigate(`/me/requests/${rid}`, { replace: true });
      else setErr(true);
    });
    return () => {
      alive = false;
    };
  }, [token, params, navigate]);
  if (s.status === 'signed_out' || s.status === 'none') return <Navigate to="/me" replace />;
  const failed = err || !params;
  return (
    <section className="space-y-3" data-testid="pay-success" data-state={failed ? 'failed' : 'working'}>
      <h1 className="text-xl font-bold" data-testid="page-title">
        {C.title}
      </h1>
      <p className="text-sm" role="status">
        {failed ? C.confirmFailed : C.confirming}
      </p>
      {failed ? (
        <Link to={savedRid() ? `/me/requests/${savedRid()}` : '/me'} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline">
          {C.back}
        </Link>
      ) : null}
    </section>
  );
}

export function PayFailPage() {
  const [p] = useState(() => failParams(window.location.search));
  useEffect(() => clearQuery(), []);
  const rid = savedRid();
  return (
    <section className="space-y-3" data-testid="pay-fail">
      <h1 className="text-xl font-bold" data-testid="page-title">
        {C.failTitle}
      </h1>
      {p.message ? <p className="text-sm">{p.message}</p> : null}
      <p className="text-xs text-ink-sub" data-testid="pay-fail-code">
        {p.code}
      </p>
      <Link to={rid ? `/me/requests/${rid}` : '/me'} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline" data-testid="pay-fail-back">
        {C.back}
      </Link>
    </section>
  );
}
