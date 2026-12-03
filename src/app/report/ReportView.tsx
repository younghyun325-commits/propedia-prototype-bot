/**
 * A12a K 확인 리포트 본문(입력 = ReportRequest). 단지마다 verifyItem(engine/verification/level) 결과를 그린다:
 * 확인 수준 배지(글자 + 기호 + 테두리 모양 — 색만으로 구분하지 않음) · 불일치·오래됨 띠 · 사무소 답 문장 · 호가 vs 추정 범위 막대(S17 pricePosition 결과 그대로) ·
 * 다음 행동 · 응답 0곳 환원 문구 · 맨 아래 고지. 인쇄: 하단 탭·고정 띠 숨김, 카드는 페이지 중간에서 잘리지 않음(break-inside-avoid).
 * 대표자명·전화번호 없음, 공유 버튼 없음(본인만).
 */
import { priceBandOf, verifyItem, type NextAction, type VerifyResult } from '../../engine/verification/level';
import { PAGE_TITLES } from '../copy';
import { pricePosition } from '../../lib/callLog';
import { bandName } from '../../engine/shared/bandNames';
import type { ReportItem, ReportRequest } from './reportTypes';
import { askingText, eokText, FLOOR_TEXT, moveInText, REPORT_COPY as C, responseLead, whenText } from './reportCopy';

/** 인쇄용(@media print): 새 셸의 위·아래 줄과 고정 띠를 숨기고 카드를 자르지 않는다 — 셸 코드는 건드리지 않고 이 화면에서만 */
const PRINT_CSS = `@media print {
  [data-testid="home-topbar"], [data-testid="home-tabs"], [data-print="hide"] { display: none !important; }
  [data-testid="report-item"] { break-inside: avoid; page-break-inside: avoid; }
  body { background: #fff !important; }
}`;

const LEVEL_BORDER: Record<VerifyResult['level'], string> = {
  L0: 'border-dotted',
  L1: 'border-dashed',
  L2: 'border-solid',
  L3: 'border-double border-4',
};

function LevelBadge({ r }: { r: VerifyResult }) {
  const text = r.level === 'L0' && r.refund ? C.levelZeroAnswers : C.levelText[r.level];
  return (
    <p className={`inline-flex items-center gap-2 rounded-control border-2 px-3 py-1 text-sm font-semibold ${LEVEL_BORDER[r.level]} border-ink`} data-testid="report-level" data-level={r.level}>
      <span aria-hidden="true">{C.levelIcon[r.level]}</span>
      <span>
        {r.level} · {text}
      </span>
    </p>
  );
}

function PriceBar({ item, r }: { item: ReportItem; r: VerifyResult }) {
  const band = priceBandOf(item.estimate);
  const yes = item.calls.filter((c) => c.outcome === 'answered' && c.listing_exists === 'yes' && c.asking_min !== null && c.asking_max !== null);
  if (!band) return <p className="text-sm text-ink-sub" data-testid="report-bar-none">{C.barNoEstimate}</p>;
  if (r.median_asking === null || !yes.length) return <p className="text-sm text-ink-sub" data-testid="report-bar-none">{C.barNoAsking}</p>;
  const askLo = Math.min(...yes.map((c) => c.asking_min!));
  const askHi = Math.max(...yes.map((c) => c.asking_max!));
  // S17 호가 위치(만 원) — 같은 함수, 같은 글
  const pos = pricePosition(r.median_asking / 10_000, band.low / 10_000, band.high / 10_000);
  const lo = Math.min(band.low, askLo);
  const hi = Math.max(band.high, askHi);
  const pad = Math.max((hi - lo) * 0.1, band.high * 0.02);
  const min = lo - pad;
  const span = hi + pad - min;
  const pct = (v: number) => `${(((v - min) / span) * 100).toFixed(2)}%`;
  const label = C.barLabel(`${eokText(band.low)}~${eokText(band.high)}`, askingText(askLo, askHi) ?? '');
  return (
    <div className="space-y-1" data-testid="report-bar" data-kind={pos.kind}>
      <p className="text-sm font-medium">{C.bar}</p>
      <div role="img" aria-label={label} className="relative h-6 rounded-control bg-surface print:border print:border-ink">
        <div className="absolute inset-y-1 rounded-control border-2 border-ink bg-white" style={{ left: pct(band.low), width: `calc(${pct(band.high)} - ${pct(band.low)})` }} data-testid="report-bar-band" />
        <div className="absolute inset-y-2.5 h-1 bg-ink" style={{ left: pct(askLo), width: `calc(${pct(askHi)} - ${pct(askLo)})` }} />
        <div className="absolute top-0.5 h-5 w-2 -translate-x-1/2 rounded-full bg-primary print:bg-ink" style={{ left: pct(r.median_asking) }} data-testid="report-bar-dot" />
      </div>
      <p className="text-sm" data-testid="report-bar-text">
        {pos.text}
      </p>
    </div>
  );
}

const NEXT_TEXT: Record<Exclude<NextAction, 'refund'>, string> = {
  call_directly: C.nextCall,
  visit_memo: C.nextVisit,
  recheck_condition: C.nextCondition,
  recheck_2w: C.nextRecheck,
};

/** A12b 서버 항목: 확인 중이면 카드만, 환불이면 안내만 */
function PendingItem({ item }: { item: ReportItem }) {
  const refunded = item.state === 'refunded';
  return (
    <article className="space-y-2 rounded-card border border-border bg-white p-4" data-testid="report-item" data-state={refunded ? 'refunded' : 'checking'}>
      <h2 className="text-lg font-semibold">
        <span data-role="name">{item.name}</span> · {bandName(item.area_band)}
      </h2>
      <p className="text-sm" data-testid={refunded ? 'report-item-refunded' : 'report-item-checking'}>
        {refunded ? C.itemRefunded : C.itemChecking}
      </p>
    </article>
  );
}

function Item({ item, now }: { item: ReportItem; now: Date }) {
  if (item.state === 'checking' || item.state === 'refunded' || (item.state && !item.verified)) return <PendingItem item={item} />;
  const r = item.verified ?? verifyItem({ results: item.calls, estimate: item.estimate, now });
  const nowYear = Number(/^\d{4}/.exec(item.calls[0]?.called_at ?? '')?.[0] ?? now.getFullYear());
  const latest = new Map<string, (typeof item.calls)[number]>();
  for (const c of item.calls) {
    const p = latest.get(c.reg_no);
    if (!p || Date.parse(c.called_at) > Date.parse(p.called_at)) latest.set(c.reg_no, c);
  }
  const rows = [...latest.values()].sort((a, b) => Date.parse(a.called_at) - Date.parse(b.called_at));
  return (
    <article className="space-y-3 rounded-card border border-border bg-white p-4" data-testid="report-item" data-level={r.level}>
      <h2 className="text-lg font-semibold">
        <span data-role="name">{item.name}</span> · {bandName(item.area_band)}
      </h2>
      <LevelBadge r={r} />
      {r.level === 'L0' && !r.refund && r.latest_answer_at && (
        <p className="text-sm" data-testid="report-none-now">
          {C.noneNow(whenText(r.latest_answer_at))}
        </p>
      )}
      {(r.consistency === 'mixed_availability' || r.consistency === 'price_gap') && (
        <p className="rounded-control border border-warn-text bg-warn-bg px-3 py-2 text-sm text-warn-text" data-testid="report-band-mismatch" data-kind={r.consistency}>
          ! {r.consistency === 'mixed_availability' ? C.mixed : C.priceGap}
        </p>
      )}
      {r.freshness === 'stale' && (
        <p className="rounded-control border border-warn-text bg-warn-bg px-3 py-2 text-sm text-warn-text" data-testid="report-band-stale">
          ! {C.stale}
        </p>
      )}
      {r.refund && (
        <p className="rounded-control border border-border px-3 py-2 text-sm" data-testid="report-refund">
          {C.refund}
        </p>
      )}
      {item.verified ? (
        <p className="text-sm" data-testid="report-counts">
          {C.serverCounts(r.counts.answered, r.counts.yes)}
        </p>
      ) : null}
      <section className="space-y-1" hidden={rows.length === 0}>
        <h3 className="text-sm font-medium">{C.responses}</h3>
        <ul className="space-y-1 text-sm" data-testid="report-responses">
          {rows.map((c) => {
            const facts =
              c.outcome === 'answered' && c.listing_exists === 'yes'
                ? [askingText(c.asking_min, c.asking_max) && `호가 ${askingText(c.asking_min, c.asking_max)}`, c.floor_band && FLOOR_TEXT[c.floor_band], moveInText(c.move_in_from, nowYear), c.visit_slots && `방문 ${c.visit_slots}`].filter(Boolean)
                : [];
            return (
              <li key={c.reg_no} data-testid="report-response">
                {responseLead(item.brokers[c.reg_no] ?? c.reg_no, c.called_at, c.outcome, c.listing_exists)}
                {facts.length ? ` · ${facts.join(' · ')}` : ''}
              </li>
            );
          })}
        </ul>
      </section>
      {r.counts.yes > 0 && item.calls.length > 0 && <PriceBar item={item} r={r} />}
      {r.price_position === 'below_15' && (
        <p className="text-sm" data-testid="report-below">
          {C.belowNote}
        </p>
      )}
      {r.next_actions.some((a) => a !== 'refund') && (
        <section className="space-y-1">
          <h3 className="text-sm font-medium">{C.next}</h3>
          <ul className="space-y-1" data-testid="report-next">
            {r.next_actions
              .filter((a): a is Exclude<NextAction, 'refund'> => a !== 'refund')
              .map((a) => (
                <li key={a} className="flex flex-wrap items-center gap-2 text-sm" data-action={a}>
                  <button type="button" disabled className="inline-flex min-h-11 items-center rounded-control border border-border px-3 disabled:opacity-60">
                    {NEXT_TEXT[a]}
                  </button>
                  <span className="text-xs text-ink-sub">{C.preparing}</span>
                </li>
              ))}
          </ul>
        </section>
      )}
    </article>
  );
}

export default function ReportView({ request }: { request: ReportRequest }) {
  const now = new Date(request.now);
  const brokerCount = new Set(request.items.flatMap((it) => it.calls.map((c) => `${it.cx_id}|${c.reg_no}`))).size;
  return (
    <section className="space-y-4 pb-8" data-testid="report-page">
      <style>{PRINT_CSS}</style>
      <header className="space-y-1">
        <h1 className="text-xl font-bold" data-testid="page-title">
          {PAGE_TITLES.report}
        </h1>
        <p className="text-sm text-ink-sub" data-testid="report-head">
          {C.requestedAt(whenText(request.requested_at))} · {C.items(request.items.length)} · {C.brokers(brokerCount)}
        </p>
      </header>
      {request.items.map((it) => (
        <Item key={it.cx_id} item={it} now={now} />
      ))}
      <p className="text-xs text-ink-sub" data-testid="report-footer">
        {C.footer}
      </p>
      <button type="button" className="inline-flex min-h-11 items-center rounded-control border border-border px-4 text-sm" data-print="hide" onClick={() => window.print()} data-testid="report-print">
        {C.print}
      </button>
    </section>
  );
}
