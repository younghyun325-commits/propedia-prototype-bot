/**
 * DS7-3 새 내 결과 `/me`(새 셸 full — 아래 탭 '내 정보'). 위에 내 확인 요청 카드(단지 수 · 상태 배지 · 요청 날짜), 아래 계정(로그인 방식·로그아웃)·의견 보내기·약관.
 * 요청은 공개 키 + RLS로 자기 행만 읽는다(옛 `/me`와 같은 select에 단지 수만 더함). 테스터가 아니면 초대 코드 입력(옛 부품 InviteRedeem 그대로).
 * 개인 값(이메일)은 보이지 않고 로그인 방식만. 상태 이름은 reqModel statusText(접수했어요·확인하고 있어요·결과가 나왔어요·환불했어요).
 */
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { plainCheck as P } from '../../../copy/plainCheck';
import Button from '../../../ui/Button';
import GlassCard from '../../../ui/GlassCard';
import StatusBadge from '../../../ui/StatusBadge';
import { LinkButton } from '../parts';
import { useSession } from '../../../features/auth/useSession';
import { fetchMe, type MeInfo } from '../../../features/auth/serverApi';
import { dayText, statusKind, statusText } from './reqModel';
import './req.css';

const InviteRedeem = lazy(() => import('../../../features/auth/InviteRedeem'));
// DS10 S12-4(D568) 설정·말 풀이·목록 파일(맨 아래 접힌 묶음 — 이 화면 묶음 밖)
const MeTools = lazy(() => import('./MeTools'));
const tools = (rows: readonly MeRequestCard[] | null) => (
  <Suspense fallback={null}>
    <MeTools rows={rows} />
  </Suspense>
);
const M = P.me;

export interface MeRequestCard {
  id: string;
  status: string;
  created_at: string;
  count: number;
}

export interface MeV2ViewProps {
  session: 'loading' | 'signed_in' | 'signed_out' | 'none';
  via: 'kakao' | 'email' | 'other';
  rows: readonly MeRequestCard[] | null;
  tester: boolean | null;
  operator: boolean;
  onLogout: () => void;
  /** 테스터가 아니면 초대 코드 자리 */
  invite?: ReactNode;
}

export function MeV2View({ session, via, rows, tester, operator, onLogout, invite }: MeV2ViewProps) {
  if (session !== 'signed_in')
    return (
      <div className="v2r v2m" data-testid="v2m-page" data-session={session}>
        <h1 className="v2r-title">{M.title}</h1>
        {session === 'loading' ? (
          <p className="v2r-desc" data-copy="desc" aria-busy="true">
            {M.loading}
          </p>
        ) : (
          <GlassCard pad="md" className="v2r-empty">
            <p data-copy="card-line">{session === 'none' ? M.notReady : M.signedOut}</p>
            {session === 'signed_out' && (
              <LinkButton to="/login?next=%2Fme" testId="v2m-login">
                {M.login}
              </LinkButton>
            )}
          </GlassCard>
        )}
        {session !== 'loading' && tools(null)}
      </div>
    );
  return (
    <div className="v2r v2m" data-testid="v2m-page" data-session="signed_in" data-ready={rows === null ? undefined : 'me'}>
      <h1 className="v2r-title">{M.title}</h1>
      <h2 className="v2r-h2" data-copy="card-line">
        {M.requests}
      </h2>
      {rows === null ? (
        <p className="v2r-note" data-copy="card-line" aria-busy="true">
          {M.loading}
        </p>
      ) : rows.length === 0 ? (
        <GlassCard pad="md" className="v2r-empty" data-testid="v2m-empty">
          <p data-copy="card-line">{M.empty}</p>
          <LinkButton to="/list" testId="v2m-to-map">
            {M.toMap}
          </LinkButton>
        </GlassCard>
      ) : (
        <ul className="v2r-list" data-testid="v2m-requests">
          {rows.map((r) => (
            <li key={r.id}>
              <Link to={`/me/requests/${encodeURIComponent(r.id)}`} className="v2m-card" data-testid="v2m-request" data-status={r.status}>
                <span className="v2m-card__main">
                  <span className="v2m-card__count" data-copy="card-line">
                    {M.count(r.count)}
                  </span>
                  <span className="v2m-card__date" data-copy="card-line">
                    <span data-role="name">{dayText(r.created_at)}</span>
                    {/* DS10 S11(D540) "확인 요청"은 목록 제목과 같은 말이라 읽기 프로그램에만 */}
                    <span className="pb-sr"> {M.requested}</span>
                  </span>
                </span>
                <StatusBadge kind={statusKind(r.status)} withMark>
                  {statusText(r.status)}
                </StatusBadge>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {/* DS10 S11(D540) 계정·의견·약관은 접힌 "계정" 안(처음 보이는 글은 내 확인 요청 결과만) */}
      <details className="v2m-more" data-testid="v2m-more">
        <summary className="v2r-h2" data-copy="card-line">
          {M.account}
        </summary>
        <GlassCard pad="sm" radius="small" className="v2m-account" data-testid="v2m-account">
          <span className="v2m-account__via" data-copy="card-line">
            {M.via[via]}
            {tester ? ` · ${M.tester}` : ''}
          </span>
          <Button variant="glass" size="sm" onClick={onLogout} data-testid="v2m-logout">
            {M.logout}
          </Button>
        </GlassCard>
        <ul className="v2m-misc">
          <li data-copy="card-line">
            {M.feedback} · {M.feedbackNote}
          </li>
          <li data-copy="card-line">{M.terms}</li>
        </ul>
      </details>
      {tester === false && (
        <>
          <p className="v2r-note" data-copy="card-line" data-testid="v2m-not-tester">
            {M.notTester}
          </p>
          {invite}
        </>
      )}
      {operator && (
        <Link to="/ops" className="v2-link v2m-link" data-testid="v2m-ops">
          {M.ops}
        </Link>
      )}
      {tools(rows)}
    </div>
  );
}

type Raw = { id: string; status: string; created_at: string; check_items?: { id: string }[] };

export default function MeV2() {
  const s = useSession();
  const [me, setMe] = useState<MeInfo | null>(null);
  const [rows, setRows] = useState<MeRequestCard[] | null>(null);
  const [rev, setRev] = useState(0);
  const token = s.status === 'signed_in' ? s.session.access_token : null;
  useEffect(() => {
    if (!token) return;
    let alive = true;
    void fetchMe(token).then((r) => alive && setMe(r.ok ? r.data : null));
    return () => {
      alive = false;
    };
  }, [token, rev]);
  useEffect(() => {
    if (s.status !== 'signed_in') return;
    let alive = true;
    void s.client
      .from('check_requests')
      .select('id,status,created_at,check_items(id)')
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (!alive) return;
        const list = error ? [] : ((data ?? []) as Raw[]);
        setRows(list.map((r) => ({ id: r.id, status: r.status, created_at: r.created_at, count: r.check_items?.length ?? 0 })));
      });
    return () => {
      alive = false;
    };
  }, [s]);
  const provider = s.status === 'signed_in' ? (s.session.user.app_metadata as { provider?: string } | undefined)?.provider : undefined;
  return (
    <MeV2View
      session={s.status}
      via={provider === 'kakao' ? 'kakao' : provider === 'email' ? 'email' : 'other'}
      rows={rows}
      tester={me ? me.isTester : null}
      operator={!!me?.isOperator}
      onLogout={() => s.status === 'signed_in' && void s.client.auth.signOut()}
      invite={
        token && me && !me.isTester ? (
          <Suspense fallback={null}>
            <InviteRedeem token={token} onDone={() => setRev((n) => n + 1)} />
          </Suspense>
        ) : null
      }
    />
  );
}
