/**
 * A12b `/me/requests/:id/report` — 서버 자료로 만든 확인 리포트. 공개 키 + 로그인 토큰(RLS)으로 내 요청만 읽는다(남의 요청은 0행 → "찾을 수 없어요").
 * 결제 전(submitted·cancelled)이면 "결제 후에 볼 수 있어요"만 — 항목 자료는 읽지 않는다. 항목 결과는 serverModel의 허용 칸만.
 * 화면은 A12a ReportView 그대로(인쇄 CSS·문구 규칙 같음).
 */
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSession } from '../auth/useSession';
import { AUTH_COPY } from '../auth/authModel';
import ReportView from '../../app/report/ReportView';
import { REPORT_COPY as C } from '../../app/report/reportCopy';
import { PAGE_TITLES } from '../../app/copy';
import { masterLoader } from '../../app/listup/loadListupData';
import { reportViewable, toReportModel, type ServerItemRow, type ServerRequestRow } from './serverModel';
import type { TestEventName } from '../../shared/testEvents';
/** A13d-3a 기록 조각은 늦게 받는다(정적 import면 첫 화면 묶음의 미리 받기 목록에 이름이 늘어남 — `/` 변화 0) */
const testEvent = (n: TestEventName) => void import('../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});

type State = { kind: 'loading' } | { kind: 'missing' } | { kind: 'not_paid' } | { kind: 'ok'; req: ServerRequestRow; items: ServerItemRow[] };

export default function MeReportPage() {
  const { id = '' } = useParams();
  const s = useSession();
  const [st, setSt] = useState<State>({ kind: 'loading' });
  const master = masterLoader.useData(st.kind === 'ok');
  useEffect(() => testEvent('report_open'), [id]);

  useEffect(() => {
    if (s.status !== 'signed_in') return;
    let alive = true;
    void (async () => {
      const r = await s.client.from('check_requests').select('id,status,created_at').eq('id', id).maybeSingle();
      if (!alive) return;
      const req = r.data as ServerRequestRow | null;
      if (r.error || !req) return setSt({ kind: 'missing' });
      if (!reportViewable(req.status)) return setSt({ kind: 'not_paid' });
      const it = await s.client.from('check_items').select('id,complex_id,area_band,status,level,result').eq('request_id', id);
      if (!alive) return;
      setSt(it.error ? { kind: 'missing' } : { kind: 'ok', req, items: (it.data ?? []) as ServerItemRow[] });
    })();
    return () => {
      alive = false;
    };
  }, [s, id]);

  const head = (line: string, state: string) => (
    <section className="space-y-3" data-testid="me-report-page" data-state={state}>
      <h1 className="text-xl font-bold" data-testid="page-title">
        {PAGE_TITLES.report}
      </h1>
      <p className="text-sm text-ink-sub">{line}</p>
      <Link to={`/me/requests/${encodeURIComponent(id)}`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline">
        {AUTH_COPY.requestsTitle}
      </Link>
    </section>
  );

  if (s.status === 'none') return head(AUTH_COPY.notReady, 'none');
  if (s.status === 'signed_out') return head(AUTH_COPY.meSignedOut, 'signed_out');
  if (s.status === 'loading' || st.kind === 'loading') return <div className="h-24" aria-busy="true" data-testid="report-loading" />;
  if (st.kind === 'missing') return head(C.missing, 'missing');
  if (st.kind === 'not_paid') return head(C.notPaid, 'not_paid');
  const nameOf = (cx: string) => master.data?.complexes.find((r) => r.cx_id === cx)?.name ?? cx;
  return (
    <div data-testid="me-report-page" data-state="ok" data-ready={master.data ? 'me-report' : undefined}>
      <ReportView request={toReportModel(st.req, st.items, nameOf)} />
    </div>
  );
}
