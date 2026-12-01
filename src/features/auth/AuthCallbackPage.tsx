/**
 * A08-2 `/auth/callback` — 카카오·이메일 링크에서 돌아오는 자리. SDK가 주소의 code로 세션을 확정하면(detectSessionInUrl) `?next=`(허용 경로만)로, 없으면 `/me`.
 * P00-3(A13): 실패는 분류 코드(LINK_EXPIRED · OTHER_BROWSER · PROVIDER_ERROR · NO_SESSION)로만 보이고, 실패하면 주소의 쿼리·해시를 바로 지운다.
 * 주소의 code·오류 글·토큰은 화면·로그에 보이지 않는다.
 */
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AUTH_COPY as C, nextAllowed, safeNext } from './authModel';
import { CALLBACK_FAIL_TEXT, classifyCallback, paramsOf, type CallbackOutcome } from './authErrors';
import { getSupabase } from '../../lib/supabase/client';

const WAIT_MS = 8000;

export default function AuthCallbackPage() {
  const loc = useLocation();
  const [outcome, setOutcome] = useState<CallbackOutcome | null>(null);
  const [rawNext] = useState(() => new URLSearchParams(loc.search).get('next'));
  const next = safeNext(rawNext);

  useEffect(() => {
    let alive = true;
    const params = paramsOf(loc.search, loc.hash);
    const base = { params, nextAllowed: nextAllowed(rawNext), next };
    const timer = window.setTimeout(() => alive && setOutcome((o) => o ?? classifyCallback({ ...base, initError: null, hasSession: false })), WAIT_MS);
    void (async () => {
      const client = await getSupabase();
      if (!alive) return;
      if (!client) {
        setOutcome(classifyCallback({ ...base, initError: null, hasSession: false }));
        return;
      }
      // initialize()는 SDK가 주소에서 세션을 확정한 결과(오류 포함)를 돌려준다(이미 끝났으면 같은 결과).
      const init = typeof client.auth.initialize === 'function' ? await client.auth.initialize() : { error: null };
      const { data } = await client.auth.getSession();
      if (!alive) return;
      setOutcome(classifyCallback({ ...base, initError: init?.error ?? null, hasSession: Boolean(data.session) }));
    })();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // 들어올 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (outcome?.kind === 'fail' && (window.location.search || window.location.hash)) window.history.replaceState(window.history.state, '', window.location.pathname);
  }, [outcome]);

  if (outcome && outcome.kind !== 'fail') return <Navigate to={outcome.next} replace />;
  const reason = outcome?.kind === 'fail' ? outcome.reason : null;
  return (
    <section className="space-y-3" data-testid="auth-callback" data-state={reason ? 'failed' : 'working'} data-reason={reason ?? ''}>
      <h1 className="text-xl font-bold" data-testid="page-title">
        {C.loginTitle}
      </h1>
      <p className="text-sm text-ink-sub" role="status" data-testid="auth-callback-msg">
        {reason ? CALLBACK_FAIL_TEXT[reason] : C.callbackWorking}
      </p>
      {reason ? (
        <>
          <p className="text-xs text-ink-sub" data-testid="auth-callback-code">
            {reason}
          </p>
          <Link to={`/login?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline">
            {C.meLoginLink}
          </Link>
        </>
      ) : null}
    </section>
  );
}
