/**
 * DS7-3 새 확인 결과 보고서 `/report/:id`(같은 화면이 `/me/requests/:id/report`에서도 열림 — 새 셸 full).
 * 단지 머리(이름 · 평수) → 항목별 결과 줄(맞아요 / 아니에요 / 확인 불가 ? + 한 줄 — reqModel reportRows) → 확인한 날 · 방법 → "참고용이에요".
 * 서버 자료는 옛 리포트와 같은 길(공개 키 + RLS로 내 요청만, serverModel 허용 칸만) — 남의 요청은 0행이라 "볼 수 없는 요청이에요" 한 줄(있는지 드러내지 않음).
 * 대표자명·사무소 이름·전화번호·통화 원문은 쓰지 않는다. 개발 빌드는 `/report/dev-<픽스처>`(src/dev/reportFixtures — 운영 빌드에는 없음).
 */
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { plainCheck as P } from '../../../copy/plainCheck';
import GlassCard from '../../../ui/GlassCard';
import StatusBadge from '../../../ui/StatusBadge';
import { LinkButton } from '../parts';
import { useSession } from '../../../features/auth/useSession';
import { masterLoader } from '../../listup/loadListupData';
import { reportViewable, toReportModel, type ServerItemRow, type ServerRequestRow } from '../../../features/report/serverModel';
import type { ReportItem, ReportRequest } from '../../report/reportTypes';
import { verifyItem, type VerifyResult } from '../../../engine/verification/level';
import { bandName } from '../../../engine/shared/bandNames';
import { dayText, reportRows } from './reqModel';
import './req.css';

const T = P.report;

function resultOf(it: ReportItem, now: Date): VerifyResult | null {
  if (it.verified) return it.verified;
  if (it.state) return null;
  return verifyItem({ results: it.calls, estimate: it.estimate, now });
}

export function ReportV2View({ request }: { request: ReportRequest }) {
  const now = new Date(request.now);
  const latest = request.items.map((it) => resultOf(it, now)?.latest_answer_at ?? null).filter((x): x is string => !!x).sort().pop() ?? null;
  return (
    <div className="v2r v2rep" data-testid="v2rep-page" data-ready="report">
      <h1 className="v2r-title">{T.title}</h1>
      <ul className="v2r-list" data-testid="v2rep-items">
        {request.items.map((it) => {
          const r = resultOf(it, now);
          return (
            <GlassCard as="li" key={it.cx_id} pad="sm" radius="small" className="v2rep-item" data-testid="v2rep-item" data-cx={it.cx_id} data-state={it.state ?? (r ? 'done' : 'checking')}>
              <h2 className="v2rep-head" data-copy="card-line">
                <span data-role="name">{it.name}</span> · {bandName(it.area_band)}
              </h2>
              {it.state === 'refunded' ? (
                <p className="v2r-note" data-copy="card-line" data-testid="v2rep-refunded">
                  {T.refunded}
                </p>
              ) : !r ? (
                <p className="v2r-note" data-copy="card-line" data-testid="v2rep-checking">
                  {T.checking}
                </p>
              ) : (
                // DS10 S11(D540) 처음 보이는 글은 결과만 — 줄마다 짧은 이름 + 기호(맞아요·아니에요·확인 불가는 읽기 프로그램에), 한 줄 설명은 누르면
                <ul className="v2rep-rows">
                  {reportRows(r).map((row) => (
                    <li key={row.key} className="v2rep-row" data-row={row.key} data-kind={row.kind}>
                      <details className="v2rep-row__more">
                        <summary>
                          <span className="v2rep-row__label" data-copy="card-line" title={row.label}>
                            {T.rowShort[row.key as keyof typeof T.rowShort] ?? row.label}
                            <span className="pb-sr"> ({row.label})</span>
                          </span>
                          <StatusBadge kind={row.kind} withMark>
                            <span className="pb-sr">{T.state[row.kind]}</span>
                          </StatusBadge>
                        </summary>
                        <p className="v2rep-row__line" data-more="body">
                          {row.line}
                        </p>
                        <ul className="v2rep-row__notes" data-more="body">
                          {T.more.answer.map((t) => (
                            <li key={t}>{t}</li>
                          ))}
                        </ul>
                      </details>
                    </li>
                  ))}
                </ul>
              )}
            </GlassCard>
          );
        })}
      </ul>
      {/* DS10 S11(D540) 하단 안내는 접힌 한 줄 "참고용 정보예요 · 자세히" */}
      <footer className="v2rep-foot" data-testid="v2rep-foot">
        <details className="v2-foot-note" data-testid="v2rep-foot-more">
          <summary data-copy="card-line">{P.footNote}</summary>
          {latest && (
            <p data-more="body">
              {T.when} <span data-role="name">{dayText(latest)}</span>
            </p>
          )}
          <p data-more="body">{T.how}</p>
          <p data-more="body">{T.reference}</p>
        </details>
      </footer>
    </div>
  );
}

function Line({ text, state }: { text: string; state: string }) {
  return (
    <div className="v2r v2rep" data-testid="v2rep-page" data-state={state}>
      <h1 className="v2r-title">{T.title}</h1>
      <GlassCard pad="md" className="v2r-empty">
        <p data-copy="card-line" data-testid="v2rep-line">
          {text}
        </p>
        <LinkButton to="/me" variant="glass" testId="v2rep-to-me">
          {P.detail.toMe}
        </LinkButton>
      </GlassCard>
    </div>
  );
}

/** 개발 빌드의 `dev-` 픽스처(운영 빌드에서는 import가 빠짐) */
function useDevFixture(id: string): ReportRequest | null | 'loading' {
  const want = import.meta.env.DEV && id.startsWith('dev-');
  const [st, setSt] = useState<{ id: string; data: ReportRequest | null } | null>(null);
  useEffect(() => {
    if (!want) return;
    let alive = true;
    void import('../../../dev/reportFixtures').then((m) => alive && setSt({ id, data: m.reportFixture(id) }));
    return () => {
      alive = false;
    };
  }, [want, id]);
  if (!want) return null;
  return st && st.id === id ? st.data : 'loading';
}

type S = { kind: 'loading' } | { kind: 'missing' } | { kind: 'not_paid' } | { kind: 'ok'; req: ServerRequestRow; items: ServerItemRow[] };

export default function ReportV2({ id }: { id: string }) {
  const fixture = useDevFixture(id);
  const s = useSession();
  const [st, setSt] = useState<S>({ kind: 'loading' });
  const master = masterLoader.useData(st.kind === 'ok');
  useEffect(() => {
    void import('../../../lib/testEvents').then((m) => m.testEvent('report_open')).catch(() => {});
  }, [id]);
  useEffect(() => {
    if (fixture !== null || s.status !== 'signed_in') return;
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
  }, [s, id, fixture]);

  if (fixture === 'loading') return <div className="v2r" aria-busy="true" data-testid="v2rep-loading" />;
  if (fixture) return <ReportV2View request={fixture} />;
  if (s.status === 'none') return <Line text={P.me.notReady} state="none" />;
  if (s.status === 'signed_out') return <Line text={P.me.signedOut} state="signed_out" />;
  if (s.status === 'loading' || st.kind === 'loading') return <div className="v2r" aria-busy="true" data-testid="v2rep-loading" />;
  if (st.kind === 'missing') return <Line text={P.detail.hidden} state="missing" />;
  if (st.kind === 'not_paid') return <Line text={T.notPaid} state="not_paid" />;
  const nameOf = (cx: string) => master.data?.complexes.find((r) => r.cx_id === cx)?.name ?? '';
  if (!master.data && master.status !== 'error') return <div className="v2r" aria-busy="true" data-testid="v2rep-loading" />;
  return <ReportV2View request={toReportModel(st.req, st.items, nameOf)} />;
}

/** `/report/:id` 주소 입구(새 화면 묶음 V2Pages가 부름) */
export function ReportRouteV2() {
  const { id = '' } = useParams();
  return <ReportV2 id={id} />;
}
