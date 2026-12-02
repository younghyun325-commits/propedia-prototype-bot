/**
 * A08-2 `/me` — 로그인한 계정 표시명(이메일은 가운데를 가림), 테스터·운영자 표시, 로그아웃, 내 확인 요청 목록(A08-3 — 공개 키 + RLS로 자기 행만 읽음).
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AUTH_COPY as C, displayName, testerCode } from './authModel';
import { fetchMe, type MeInfo } from './serverApi';
import { useSession } from './useSession';
import InviteRedeem from './InviteRedeem';
import { REQUEST_STATUS_LABEL, type RequestRow } from './requestCopy';

export default function MePage() {
  const s = useSession();
  const [me, setMe] = useState<MeInfo | null>(null);
  const [rows, setRows] = useState<RequestRow[] | null>(null);

  const token = s.status === 'signed_in' ? s.session.access_token : null;
  const [meRev, setMeRev] = useState(0);
  useEffect(() => {
    if (!token) return;
    let alive = true;
    void fetchMe(token).then((r) => alive && setMe(r.ok ? r.data : null));
    return () => {
      alive = false;
    };
  }, [token, meRev]);
  useEffect(() => {
    if (s.status !== 'signed_in') return;
    let alive = true;
    void s.client
      .from('check_requests')
      .select('id,status,created_at')
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data, error }) => alive && setRows(error ? [] : ((data ?? []) as RequestRow[])));
    return () => {
      alive = false;
    };
  }, [s]);

  if (s.status === 'loading') return <p className="text-sm text-ink-sub">{C.requestsLoading}</p>;
  if (s.status !== 'signed_in') {
    return (
      <section className="space-y-3" data-testid="me-page" data-session={s.status}>
        <h1 className="text-xl font-bold" data-testid="page-title">
          {C.meTitle}
        </h1>
        <p className="text-sm text-ink-sub">{s.status === 'none' ? C.notReady : C.meSignedOut}</p>
        {s.status === 'signed_out' ? (
          <Link to="/login?next=%2Fme" className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline" data-testid="me-login">
            {C.meLoginLink}
          </Link>
        ) : null}
      </section>
    );
  }
  const user = s.session.user;
  return (
    <section className="space-y-4" data-testid="me-page" data-session="signed_in" data-ready={rows === null ? undefined : 'me'}>
      <h1 className="text-xl font-bold" data-testid="page-title">
        {C.meTitle}
      </h1>
      <div className="flex items-center justify-between gap-2 rounded-card border border-border p-3">
        <div className="min-w-0">
          <p className="truncate font-semibold" data-testid="me-name" data-role="name">
            {displayName(user)}
          </p>
          <p className="text-xs text-ink-sub" data-testid="me-roles">
            {[me?.isTester ? C.roleTester : null, me?.isOperator ? C.roleOperator : null].filter(Boolean).join(' · ') || ' '}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void s.client.auth.signOut()}
          className="min-h-11 shrink-0 rounded-control border border-border px-3 text-sm"
          data-testid="me-logout"
        >
          {C.logout}
        </button>
      </div>
      {me && !me.isTester ? <p className="text-sm text-warn-text">{C.testerNote}</p> : null}
      {me && !me.isTester && token ? <InviteRedeem token={token} onDone={() => setMeRev((n) => n + 1)} /> : null}
      <p className="text-xs text-ink-sub" data-testid="me-tester-code">
        {C.testerCodeLabel}: <span className="font-mono" data-role="name">{testerCode(user.id)}</span>
      </p>
      {me?.isOperator ? (
        <Link to="/ops" className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline" data-testid="me-ops-link">
          운영 콘솔
        </Link>
      ) : null}
      <h2 className="text-base font-semibold">{C.requestsTitle}</h2>
      {rows === null ? (
        <p className="text-sm text-ink-sub">{C.requestsLoading}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink-sub" data-testid="me-requests-empty">
          {C.requestsEmpty}
        </p>
      ) : (
        <ul className="space-y-2" data-testid="me-requests">
          {rows.map((r) => (
            <li key={r.id}>
              <Link to={`/me/requests/${r.id}`} className="flex min-h-11 items-center justify-between rounded-card border border-border px-3 text-sm">
                <span>{r.created_at.slice(0, 10)}</span>
                <span className="text-ink-sub">{REQUEST_STATUS_LABEL[r.status] ?? r.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
