/**
 * DS7-3 새 요청 상세 `/me/requests/:id`(새 셸 full). 진행 단계(접수 → 확인 중 → 결과) · 단지별 카드(이름 · 평수 · 상태 · 물어본 것) ·
 * 결과가 나온 단지는 "결과 보기" → `/report/:id` · 환불이면 이유 한 줄 · 결제 전이면 "결제하기" → `/pay/:id`(금액은 결제 화면이 서버 값으로).
 * 공개 키 + RLS로 자기 행만(남의 요청은 0행 → "볼 수 없는 요청이에요" — 있는지 드러내지 않음). 물어본 것은 저장된 질문 id만 쉬운 말로.
 * 같은 묶음이 `/me/requests/:id/report`(옛 리포트 주소)도 맡는다 → 새 보고서(ReportV2).
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { plainCheck as P } from '../../../copy/plainCheck';
import GlassCard from '../../../ui/GlassCard';
import StatusBadge from '../../../ui/StatusBadge';
import { LinkButton } from '../parts';
import { useSession } from '../../../features/auth/useSession';
import { masterLoader } from '../../listup/loadListupData';
import { bandName } from '../../../engine/shared/bandNames';
import { itemStateOf } from '../../../features/report/serverModel';
import { dayText, needsPay, progressOf, statusKind, statusText } from './reqModel';
import './req.css';

const ReportV2 = lazy(() => import('./ReportV2'));
const D = P.detail;

export interface RequestItemView {
  id: string;
  name: string;
  band: string | null;
  status: string;
  /** done(결과 있음) · refunded · checking */
  state: 'done' | 'refunded' | 'checking';
}
export interface RequestV2ViewProps {
  id: string;
  status: string;
  created_at: string;
  items: readonly RequestItemView[];
  asked: readonly string[];
}

export function RequestV2View({ id, status, created_at, items, asked }: RequestV2ViewProps) {
  const prog = progressOf(status);
  const hasResult = items.some((i) => i.state === 'done');
  return (
    <div className="v2r v2q" data-testid="v2q-page" data-status={status} data-ready={`me-request-${status}`}>
      <h1 className="v2r-title">{D.title}</h1>
      <p className="v2r-note" data-copy="card-line" data-testid="v2q-meta">
        <span data-role="name">{dayText(created_at)}</span> {P.me.requested} · {D.test}
      </p>
      {prog >= 0 ? (
        <ol className="v2q-steps" aria-label={D.stepLabel} data-testid="v2q-steps">
          {D.steps.map((s, i) => (
            <li key={s} className={i < prog ? 'done' : i === prog ? 'now' : ''} aria-current={i === prog ? 'step' : undefined} data-copy="card-line">
              <span aria-hidden="true">{i < prog ? '✓' : i === prog ? '●' : '○'}</span> {s}
            </li>
          ))}
        </ol>
      ) : (
        <p className="v2r-note" data-copy="card-line" data-testid="v2q-stopped">
          <StatusBadge kind={statusKind(status)} withMark>
            {statusText(status)}
          </StatusBadge>
        </p>
      )}
      {needsPay(status) && (
        <GlassCard pad="sm" radius="small" className="v2q-pay" data-testid="v2q-pay">
          <p data-copy="card-line">{D.payNote}</p>
          <LinkButton to={`/pay/${encodeURIComponent(id)}`} full testId="v2q-pay-link">
            {D.pay}
          </LinkButton>
        </GlassCard>
      )}
      <ul className="v2r-list" data-testid="v2q-items">
        {items.map((it) => (
          <GlassCard as="li" key={it.id} pad="sm" radius="small" className="v2q-item" data-testid="v2q-item" data-status={it.status} data-state={it.state}>
            <p className="v2q-item__name" data-copy="card-line">
              <span data-role="name">{it.name}</span>
              {it.band ? ` · ${bandName(it.band)}` : ''}
            </p>
            <p className="v2q-item__status" data-copy="card-line">
              {it.state === 'refunded' ? D.refundWhy : (D.item[it.status] ?? D.item.queued)}
            </p>
          </GlassCard>
        ))}
      </ul>
      {asked.length > 0 && (
        <>
          <h2 className="v2r-h2" data-copy="card-line">
            {D.asked}
          </h2>
          <ul className="v2q-asked" data-testid="v2q-asked">
            {asked.map((q) => (
              <li key={q} data-chip="">
                {P.req.q[q] ?? q}
              </li>
            ))}
          </ul>
        </>
      )}
      {hasResult && (
        <LinkButton to={`/report/${encodeURIComponent(id)}`} full testId="v2q-report-link">
          {D.seeResult}
        </LinkButton>
      )}
      <Link to="/me" className="v2-link v2m-link" data-testid="v2q-to-me">
        {D.toMe}
      </Link>
    </div>
  );
}

interface Row {
  id: string;
  status: string;
  created_at: string;
  payload?: { questions?: unknown } | null;
  check_items: { id: string; complex_id: string; area_band: string | null; status: string; level: string | null; result: unknown }[];
}

/** 볼 수 없는 요청·로그인 전·서버 준비 전 한 줄(남의 요청도 같은 글 — 있는지 드러내지 않음) */
export function Hidden({ state, text }: { state: string; text: string }) {
  return (
    <div className="v2r v2q" data-testid="v2q-page" data-state={state}>
      <h1 className="v2r-title">{D.title}</h1>
      <GlassCard pad="md" className="v2r-empty">
        <p data-copy="card-line" data-testid="v2q-line">
          {text}
        </p>
        {state === 'signed_out' ? (
          <LinkButton to="/login?next=%2Fme" testId="v2q-login">
            {P.me.login}
          </LinkButton>
        ) : (
          <LinkButton to="/me" variant="glass" testId="v2q-to-me-empty">
            {D.toMe}
          </LinkButton>
        )}
      </GlassCard>
    </div>
  );
}

export default function RequestV2() {
  const { id = '' } = useParams();
  const loc = useLocation();
  if (/\/report\/?$/.test(loc.pathname))
    return (
      <Suspense fallback={<div className="v2r" aria-busy="true" />}>
        <ReportV2 id={id} />
      </Suspense>
    );
  return <RequestDetail id={id} />;
}

function RequestDetail({ id }: { id: string }) {
  const s = useSession();
  const [row, setRow] = useState<Row | null | 'missing'>(null);
  const master = masterLoader.useData(true);
  useEffect(() => {
    if (s.status !== 'signed_in') return;
    let alive = true;
    void s.client
      .from('check_requests')
      .select('id,status,created_at,payload,check_items(id,complex_id,area_band,status,level,result)')
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error }) => alive && setRow(error || !data ? 'missing' : (data as unknown as Row)));
    return () => {
      alive = false;
    };
  }, [s, id]);
  if (s.status === 'none') return <Hidden state="none" text={P.me.notReady} />;
  if (s.status === 'signed_out') return <Hidden state="signed_out" text={P.me.signedOut} />;
  if (s.status === 'loading' || row === null) return <div className="v2r" aria-busy="true" data-testid="v2q-loading" />;
  if (row === 'missing') return <Hidden state="missing" text={D.hidden} />;
  const nameOf = (cx: string) => master.data?.complexes.find((r) => r.cx_id === cx)?.name ?? '';
  const asked = Array.isArray(row.payload?.questions) ? (row.payload.questions as unknown[]).filter((q): q is string => typeof q === 'string' && q in P.req.q) : [];
  return (
    <RequestV2View
      id={row.id}
      status={row.status}
      created_at={row.created_at}
      asked={asked}
      items={row.check_items
        .filter((i) => i.status !== 'skipped')
        .map((i) => ({ id: i.id, name: nameOf(i.complex_id), band: i.area_band, status: i.status, state: itemStateOf({ ...i, level: i.level }) }))}
    />
  );
}
