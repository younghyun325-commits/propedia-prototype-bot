/**
 * A08-2 `/auth/callback` — 카카오·이메일 링크에서 돌아오는 자리. SDK가 주소의 code로 세션을 확정하면(detectSessionInUrl) `?next=`(허용 경로만)로, 없으면 `/me`.
 * 주소의 code·오류 글은 화면·로그에 보이지 않는다.
 */
import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { AUTH_COPY as C, safeNext } from './authModel';
import { useSession } from './useSession';

const WAIT_MS = 8000;

export default function AuthCallbackPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const hasError = params.has('error') || params.has('error_description');
  const s = useSession();
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setTimedOut(true), WAIT_MS);
    return () => window.clearTimeout(t);
  }, []);

  if (s.status === 'signed_in') return <Navigate to={next} replace />;
  const failed = hasError || s.status === 'none' || (s.status === 'signed_out' && timedOut);
  return (
    <section className="space-y-3" data-testid="auth-callback" data-state={failed ? 'failed' : 'working'}>
      <h1 className="text-xl font-bold" data-testid="page-title">
        {C.loginTitle}
      </h1>
      <p className="text-sm text-ink-sub" role="status">
        {failed ? C.callbackFailed : C.callbackWorking}
      </p>
      {failed ? (
        <Link to={`/login?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline">
          {C.meLoginLink}
        </Link>
      ) : null}
    </section>
  );
}
