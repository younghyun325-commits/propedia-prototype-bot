/**
 * A08-3 `/me/requests/:id` — 내 확인 요청 하나: 상태, 단지별 상태(대기·통화 중·끝…), 확인 수준(L0~L3)이 있으면 배지(글자 + 기호).
 * 공개 키 + RLS로 자기 행만 읽는다(다른 사람 요청은 0행 → "찾을 수 없어요"). 결과 리포트 연결은 A12b.
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PAY_COPY } from './payCopy';

// A10-2: 결제 영역은 지연 묶음(자기 몫 크기 유지)
const PaySection = lazy(() => import('./PaySection'));
const serverOn = serverFlagOn;
import { AUTH_COPY as C } from './authModel';
import { useSession } from './useSession';
import { serverFlagOn } from '../../lib/reviewSession';
import { ITEM_STATUS_LABEL, REQUEST_STATUS_LABEL } from './requestCopy';
import { masterLoader } from '../../app/listup/loadListupData';
import { REPORT_COPY } from '../../app/report/reportCopy';
import { bandName } from '../../engine/shared/bandNames';
import type { VerifyLevel } from '../../engine/verification/level';

interface ItemRow {
  id: string;
  complex_id: string;
  area_band: string | null;
  status: string;
  level: VerifyLevel | null;
  /** 사용자 공개용 결과(A10-2: 환불되면 refunded true) */
  result: { refunded?: boolean } | null;
}
interface ReqRow {
  id: string;
  status: string;
  created_at: string;
  check_items: ItemRow[];
}

export default function MeRequestPage() {
  const { id = '' } = useParams();
  const s = useSession();
  const [row, setRow] = useState<ReqRow | null | 'missing'>(null);
  const [reload, setReload] = useState(0);
  const master = masterLoader.useData(true);
  useEffect(() => {
    if (s.status !== 'signed_in') return;
    let alive = true;
    void s.client
      .from('check_requests')
      .select('id,status,created_at,check_items(id,complex_id,area_band,status,level,result)')
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error }) => alive && setRow(error || !data ? 'missing' : (data as unknown as ReqRow)));
    return () => {
      alive = false;
    };
  }, [s, id, reload]);

  const nameOf = (cx: string) => master.data?.complexes.find((r) => r.cx_id === cx)?.name ?? cx;
  if (s.status === 'loading' || (s.status === 'signed_in' && row === null)) return <p className="text-sm text-ink-sub">{C.requestsLoading}</p>;
  if (s.status !== 'signed_in') {
    return (
      <section className="space-y-3" data-testid="me-request-page" data-session={s.status}>
        <h1 className="text-xl font-bold" data-testid="page-title">
          {C.requestsTitle}
        </h1>
        <p className="text-sm text-ink-sub">{s.status === 'none' ? C.notReady : C.meSignedOut}</p>
        {s.status === 'signed_out' ? (
          <Link to="/login?next=%2Fme" className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline">
            {C.meLoginLink}
          </Link>
        ) : null}
      </section>
    );
  }
  if (row === 'missing' || row === null) {
    return (
      <section className="space-y-3" data-testid="me-request-page" data-state="missing">
        <h1 className="text-xl font-bold" data-testid="page-title">
          {C.requestsTitle}
        </h1>
        <p className="text-sm text-ink-sub">찾을 수 없어요.</p>
        <Link to="/me" className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline">
          {C.meTitle}
        </Link>
      </section>
    );
  }
  return (
    <section className="space-y-4" data-testid="me-request-page" data-state="ok" data-ready={`me-request-${row.status}`}>
      <h1 className="text-xl font-bold" data-testid="page-title">
        {C.requestsTitle}
      </h1>
      <p className="text-sm text-ink-sub" data-testid="me-request-status">
        {row.created_at.slice(0, 10)} · {REQUEST_STATUS_LABEL[row.status] ?? row.status} · 테스트 요청
      </p>
      <ul className="space-y-2" data-testid="me-request-items">
        {row.check_items.map((it) => (
          <li key={it.id} className="rounded-card border border-border p-3 text-sm" data-testid="me-request-item" data-status={it.status}>
            <p className="font-semibold" data-role="name">
              {nameOf(it.complex_id)}
              {it.area_band ? ` · ${bandName(it.area_band)}` : ''}
            </p>
            <p className="text-ink-sub">
              {ITEM_STATUS_LABEL[it.status] ?? it.status}
              {it.level ? (
                <span className="ml-2 rounded-control border border-border px-1" data-testid="me-request-level">
                  {REPORT_COPY.levelIcon[it.level]} {it.level} {REPORT_COPY.levelText[it.level]}
                </span>
              ) : null}
            </p>
            {it.result?.refunded ? (
              <p className="text-ink-sub" data-testid="me-request-item-refunded">
                {PAY_COPY.refundedItem}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      <Suspense fallback={null}>
        <PaySection
          requestId={row.id}
          status={row.status}
          billable={row.check_items.filter((i) => i.status !== 'skipped').length}
          token={s.session.access_token}
          serverOn={serverOn()}
          onPaid={() => setReload((n) => n + 1)}
        />
      </Suspense>
      {/* A12b: 결제 뒤 + 끝난 항목이 1개 이상일 때만 */}
      {['paid', 'in_progress', 'done', 'refunded'].includes(row.status) && row.check_items.some((i) => i.status === 'done' || i.status === 'unreachable') ? (
        <Link
          to={`/me/requests/${encodeURIComponent(row.id)}/report`}
          className="inline-flex min-h-11 items-center rounded-control border border-border px-3 text-sm font-medium"
          data-testid="me-request-report-link"
        >
          {PAY_COPY.reportLink}
        </Link>
      ) : null}
      <Link to="/me" className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline">
        {C.meTitle}
      </Link>
    </section>
  );
}
