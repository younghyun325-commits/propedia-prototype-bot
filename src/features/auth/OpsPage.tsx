/**
 * A08-4 `/ops` 운영 콘솔(운영자만 — `/api/me`의 isOperator가 false면 "찾을 수 없어요" 화면). 테스트 자료만.
 * 대기열: 운영자 RLS로 check_requests(접수·결제 확인·확인 중) + check_items 읽기. 항목을 고르고 테스트 사무소를 고르면 기존 CallResultForm(A11a-2) —
 * [저장]은 `POST /api/ops/call-result`(통화하지 않은 수동 기록, 막힘이 있으면 서버가 거부). 전화번호는 글자로만(tel: 없음), 대표자명 없음.
 */
import { useCallback, useEffect, useState } from 'react';
import CallResultForm from '../../app/ops/CallResultForm';
import { CALL_BLOCK_TEXT, type CallBlock } from '../../engine/calls/canPlaceCall';
import type { CallResult } from '../../engine/calls/resultSchema';
import { bandName } from '../../engine/shared/bandNames';
import { masterLoader } from '../../app/listup/loadListupData';
import AppNotFound from '../../app/shell/AppNotFound';
import { AUTH_COPY as C } from './authModel';
import { callApi, fetchMe } from './serverApi';
import { ITEM_STATUS_LABEL, REQUEST_STATUS_LABEL } from './requestCopy';
import { useSession } from './useSession';
import { OPS_REFUND_COPY as R, opsStatuses, refundable, REFUND_REASON } from './opsModel';
import OpsFeedbackTab from '../feedback/OpsFeedbackTab';
import { FEEDBACK_COPY } from '../feedback/feedbackCopy';

interface QItem {
  id: string;
  complex_id: string;
  area_band: string | null;
  status: string;
  level: string | null;
  result: unknown;
}
interface QRequest {
  id: string;
  status: string;
  created_at: string;
  payload: { script_hash?: Record<string, string> };
  check_items: QItem[];
}
interface OpsBroker {
  id: string;
  office_name: string;
  phone: string;
  opted_out: boolean;
  counts: { today: number; week: number };
}

const DISABLED_PREVIEW = { ok: false as const, blocks: ['CALLS_DISABLED' as CallBlock] };

export default function OpsPage() {
  const s = useSession();
  const token = s.status === 'signed_in' ? s.session.access_token : null;
  const [meOp, setMeOp] = useState<boolean | null>(null);
  const [queue, setQueue] = useState<QRequest[] | null>(null);
  const [brokers, setBrokers] = useState<OpsBroker[]>([]);
  const [pick, setPick] = useState<{ req: QRequest; item: QItem } | null>(null);
  const [brokerId, setBrokerId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [includeUnpaid, setIncludeUnpaid] = useState(false);
  const [refundAsk, setRefundAsk] = useState<string | null>(null);
  const [tab, setTab] = useState<'queue' | 'feedback'>('queue');
  const isOp = s.status === 'none' || s.status === 'signed_out' ? false : meOp;
  const master = masterLoader.useData(isOp === true);
  const nameOf = (cx: string) => master.data?.complexes.find((r) => r.cx_id === cx)?.name ?? cx;

  useEffect(() => {
    if (!token) return;
    let alive = true;
    void fetchMe(token).then((r) => alive && setMeOp(r.ok && r.data.isOperator));
    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    if (!isOp || s.status !== 'signed_in' || !token) return;
    let alive = true;
    void s.client
      .from('check_requests')
      .select('id,status,created_at,payload,check_items(id,complex_id,area_band,status,level,result)')
      .in('status', opsStatuses(includeUnpaid))
      .order('created_at', { ascending: true })
      .limit(50)
      .then((q) => alive && setQueue(q.error ? [] : ((q.data ?? []) as unknown as QRequest[])));
    void callApi<{ brokers: OpsBroker[] }>('/api/ops/brokers', token).then((b) => alive && setBrokers(b.ok ? b.data.brokers : []));
    return () => {
      alive = false;
    };
  }, [isOp, s, token, tick, includeUnpaid]);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  if (isOp === null) return <p className="text-sm text-ink-sub">{C.requestsLoading}</p>;
  if (!isOp) return <AppNotFound />;

  const broker = brokers.find((b) => b.id === brokerId) ?? null;
  const save = async (r: CallResult) => {
    if (!token || !pick || !broker) return;
    const hash = pick.req.payload.script_hash?.[pick.item.complex_id] ?? '';
    const res = await callApi<{ item_status: string; level: string }>('/api/ops/call-result', token, { item_id: pick.item.id, broker_id: broker.id, script_hash: hash, result: r });
    if (res.ok) {
      setMsg(`저장했어요 · 단지 상태 ${ITEM_STATUS_LABEL[res.data.item_status] ?? res.data.item_status} · ${res.data.level}`);
      reload();
    } else setMsg(res.code === 'BLOCKED' ? '막힘이 있어 저장하지 않았어요(허용 목록·공휴일·영업시간·횟수·대본·동의·결제를 확인해 주세요).' : `저장하지 못했어요(${res.code})`);
  };
  const doRefund = async (itemId: string) => {
    if (!token) return;
    setRefundAsk(null);
    const res = await callApi<{ ok: boolean }>('/api/ops/refund', token, { item_id: itemId, reason: REFUND_REASON });
    setMsg(res.ok ? R.done : R.failed(res.code));
    if (res.ok) reload();
  };

  return (
    <section className="space-y-4" data-testid="ops-page" data-ready={queue === null ? undefined : 'ops'}>
      <h1 className="text-xl font-bold" data-testid="page-title">
        운영 콘솔(테스트 자료)
      </h1>
      <p className="text-xs text-ink-sub">{CALL_BLOCK_TEXT.CALLS_DISABLED} — 실제로 전화하지 않고 수동 기록만 저장해요.</p>
      <div role="tablist" aria-label="운영 콘솔 보기" className="flex gap-2" data-testid="ops-tabs">
        {(['queue', 'feedback'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-11 rounded-control border px-3 text-sm ${tab === t ? 'border-primary font-semibold text-primary-ink' : 'border-border text-ink-sub'}`}
            data-testid={`ops-tab-${t}`}
          >
            {t === 'queue' ? FEEDBACK_COPY.opsQueueTab : FEEDBACK_COPY.opsTab}
          </button>
        ))}
      </div>
      {tab === 'feedback' && token ? <OpsFeedbackTab token={token} /> : null}
      <div hidden={tab !== 'queue'} className="space-y-4">
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={includeUnpaid} onChange={(e) => setIncludeUnpaid(e.target.checked)} data-testid="ops-include-unpaid" />
        {R.includeUnpaid}
      </label>
      {queue === null ? (
        <p className="text-sm text-ink-sub">{C.requestsLoading}</p>
      ) : queue.length === 0 ? (
        <p className="text-sm text-ink-sub" data-testid="ops-queue-empty">
          대기 중인 확인 요청이 없어요.
        </p>
      ) : (
        <ul className="space-y-2" data-testid="ops-queue">
          {queue.map((q) => (
            <li key={q.id} className="space-y-1 rounded-card border border-border p-3 text-sm">
              <p className="text-ink-sub">
                {q.created_at.slice(0, 16).replace('T', ' ')} · {REQUEST_STATUS_LABEL[q.status] ?? q.status}
              </p>
              {q.check_items.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => {
                    setPick({ req: q, item: it });
                    setMsg(null);
                  }}
                  aria-pressed={pick?.item.id === it.id}
                  className="flex min-h-11 w-full items-center justify-between rounded-control border border-border px-3 text-left aria-pressed:border-primary"
                  data-testid="ops-item"
                >
                  <span data-role="name">
                    {nameOf(it.complex_id)}
                    {it.area_band ? ` · ${bandName(it.area_band)}` : ''}
                  </span>
                  <span className="text-ink-sub">
                    {ITEM_STATUS_LABEL[it.status] ?? it.status}
                    {it.level ? ` · ${it.level}` : ''}
                    {refundable(it.result) ? ` · ${R.refundable}` : (it.result as { refunded?: boolean } | null)?.refunded ? ` · ${R.refunded}` : ''}
                  </span>
                </button>
              ))}
              {q.check_items
                .filter((it) => refundable(it.result))
                .map((it) =>
                  refundAsk === it.id ? (
                    <div key={`r-${it.id}`} role="alertdialog" aria-labelledby={`refund-${it.id}`} className="space-y-2 rounded-control border border-border p-2" data-testid="ops-refund-confirm">
                      <p id={`refund-${it.id}`}>{R.confirm}</p>
                      <div className="flex gap-2">
                        <button type="button" className="min-h-11 rounded-control bg-primary px-3 font-semibold text-white" onClick={() => void doRefund(it.id)} data-testid="ops-refund-yes">
                          {R.confirmYes}
                        </button>
                        <button type="button" className="min-h-11 rounded-control border border-border px-3" onClick={() => setRefundAsk(null)}>
                          {R.confirmNo}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button key={`r-${it.id}`} type="button" className="min-h-11 rounded-control border border-border px-3" onClick={() => setRefundAsk(it.id)} data-testid="ops-refund">
                      {R.refundButton} · <span data-role="name">{nameOf(it.complex_id)}</span>
                    </button>
                  ),
                )}
            </li>
          ))}
        </ul>
      )}
      {pick && (
        <fieldset className="space-y-1" data-testid="ops-brokers">
          <legend className="text-sm font-medium">테스트 사무소</legend>
          {brokers.length === 0 ? <p className="text-sm text-ink-sub">테스트 사무소가 없어요(npm run seed:test-brokers).</p> : null}
          {brokers.map((b) => (
            <label key={b.id} className="flex min-h-11 items-center gap-2 text-sm">
              <input type="radio" name="ops-broker" checked={brokerId === b.id} onChange={() => setBrokerId(b.id)} />
              <span data-role="name">{b.office_name}</span>
              <span className="text-ink-sub">{b.phone}</span>
            </label>
          ))}
        </fieldset>
      )}
      {pick && broker && (
        <CallResultForm
          key={`${pick.item.id}-${broker.id}`}
          broker={{ name: broker.office_name, reg_no: broker.id.slice(0, 8), phone: broker.phone }}
          counts={broker.counts}
          canPlace={DISABLED_PREVIEW}
          scriptLines={[`사용자가 승인한 대본 확인 번호 ${(pick.req.payload.script_hash?.[pick.item.complex_id] ?? '').slice(0, 8)}`]}
          areaBand={pick.item.area_band ?? '30'}
          onSave={(r) => void save(r)}
        />
      )}
      {msg && (
        <p role="status" className="text-sm" data-testid="ops-msg">
          {msg}
        </p>
      )}
      </div>
    </section>
  );
}
