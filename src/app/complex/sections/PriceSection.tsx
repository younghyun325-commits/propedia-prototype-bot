/**
 * A07-1 D 가격. 평형대 칩(맞는 평형대 강조) → 시세 추정 범위 그림(+ 내 예산 구간 띠, 확인된 돈 구간이 있을 때만) → 실거래(기존 차트 부품 AptChart, 표로 보기)
 * → 최근 5건 → 전월세 → 공시가격(평형대 중앙값·호 수, 5호 미만 숨김). 가격 기준 문장은 리스트 카드와 같은 함수(priceLine·priceBasis).
 * 개인 값(예산 구간)이 든 그림이라 공유·캡처 단추를 두지 않는다.
 */
import { Suspense, lazy, useMemo, useState } from 'react';
import NumMark from '../../../components/NumMark';
import type { MasterRow } from '../../../data/complexMaster';
import type { Fact } from '../../../engine/facts/types';
import { priceBasis } from '../../../engine/listup/priceBasis';
import type { ListupMoney } from '../../../engine/listup/types';
import { formatRange } from '../../../lib/estimateView';
import { formatEokApprox, formatManShort } from '../../../lib/money';
import { LIST_COPY } from '../../listup/listCopy';
import { bandName, priceLine, proBand } from '../../listup/listView';
import { COMPLEX_COPY as C } from '../complexCopy';
import { chartData, factOf, monthTable, pubRows, recentRows, rentOf, salesOf } from '../complexView';
import SectionShell from './SectionShell';

const AptChart = lazy(() => import('../../../features/map/inspector/AptChart'));

/** 추정 범위 그림 — 80% 범위 막대 + 중심 표시 + (있으면) 내 예산 구간 반투명 띠. 글자로도 같은 값을 적는다 */
export function RangeBar({ low, high, p50, budget }: { low: number; high: number; p50: number; budget: { low: number; high: number } | null }) {
  const lo = Math.min(low, budget?.low ?? low);
  const hi = Math.max(high, budget?.high ?? high);
  const pad = (hi - lo) * 0.06 || 1;
  const x = (v: number) => `${(((v - (lo - pad)) / (hi - lo + 2 * pad)) * 100).toFixed(2)}%`;
  const w = (a: number, b: number) => `${(((b - a) / (hi - lo + 2 * pad)) * 100).toFixed(2)}%`;
  return (
    <div className="space-y-1" data-testid="price-range">
      <div className="relative h-8 rounded bg-surface" aria-hidden="true">
        {budget && <div className="absolute inset-y-0 rounded bg-primary/20" style={{ left: x(budget.low), width: w(budget.low, budget.high) }} data-testid="price-budget-band" />}
        <div className="absolute top-2.5 h-3 rounded bg-ink-sub" style={{ left: x(low), width: w(low, high) }} />
        <div className="absolute inset-y-1 w-0.5 bg-ink" style={{ left: x(p50) }} />
      </div>
      <p className="text-sm">
        {C.rangeTitle} {formatRange(low, high)} · {C.rangeCenter} {formatManShort(p50)}
      </p>
      {budget && (
        <p className="flex items-center gap-1 text-xs text-ink-sub" data-testid="price-budget-legend">
          <span aria-hidden="true" className="inline-block h-3 w-4 rounded bg-primary/20" />
          {C.budgetBand}
        </p>
      )}
    </div>
  );
}

export default function PriceSection({
  row,
  facts,
  bands,
  fitAreas,
  area,
  onArea,
  money,
  today,
  gradeCap,
  proHref,
}: {
  row: MasterRow;
  facts: readonly Fact[] | null;
  bands: readonly string[];
  fitAreas: readonly string[];
  area: string | null;
  onArea: (a: string) => void;
  money: ListupMoney | null;
  today: string;
  gradeCap: boolean;
  proHref: string;
}) {
  const [asTable, setAsTable] = useState(false);
  const b = area ? priceBasis(row, area, today) : null;
  const sales = useMemo(() => (area ? salesOf(facts, area) : []), [facts, area]);
  const chart = useMemo(() => (area ? chartData(sales, area, '국토교통부 실거래가') : null), [sales, area]);
  const recent = area ? recentRows(facts, area) : [];
  const rent = area ? rentOf(facts, area) : null;
  const pub = pubRows(facts, bands);
  const pubYear = factOf(facts, 'pub_price.year')?.value;
  const estAsOf = area ? (factOf(facts, `price.est.${area}.p50`)?.as_of ?? null) : null;
  return (
    <SectionShell id="price" title={C.sec.price} source={C.sourceLine('국토교통부 실거래가·이 앱 시세 추정·공동주택가격', row.summary.pubprice_year ? String(row.summary.pubprice_year) : estAsOf)}>
      {gradeCap && (
        <p className="rounded bg-warn-bg px-2 py-1 text-xs text-warn-text" data-testid="price-grade-cap">
          {LIST_COPY.gradeCap}
        </p>
      )}
      {bands.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={C.areaPick} data-testid="price-areas">
          {bands.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={area === a}
              onClick={() => onArea(a)}
              className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${area === a ? 'border-primary-border bg-primary-soft text-primary-ink' : fitAreas.includes(a) ? 'border-primary-border' : 'border-border'}`}
              data-testid="price-area-chip"
              data-fit={fitAreas.includes(a) ? 'true' : undefined}
            >
              {bandName(a)}
            </button>
          ))}
        </div>
      )}
      <p className="text-sm" data-testid="price-basis">
        {priceLine(b)}
      </p>
      {b?.kind === 'estimate' && (
        <>
          <RangeBar low={b.low80} high={b.high80} p50={b.p50} budget={money ? { low: money.lowMan, high: money.highMan } : null} />
          <NumMark kind="est-range" k={`${row.cx_id}|${proBand(b.area)}`} lo={b.low80} hi={b.high80} complex={row.cx_id} area={proBand(b.area)} />
          <p className="text-xs text-ink-muted">{C.estSource(estAsOf)}</p>
        </>
      )}
      <div className="space-y-2" data-testid="price-trades">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">{C.tradesTitle}</h3>
          {chart && (
            <button type="button" className="inline-flex min-h-11 items-center text-sm text-primary-ink underline" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)} data-testid="price-table-toggle">
              {asTable ? C.tableToggleOff : C.tableToggleOn}
            </button>
          )}
        </div>
        {!chart ? (
          <p className="text-sm text-ink-sub">{C.noTrades}</p>
        ) : asTable ? (
          <div className="max-h-64 overflow-auto">
            <table className="w-full text-sm" data-testid="price-month-table">
              <caption className="sr-only">{C.tradesTitle}</caption>
              <thead>
                <tr className="text-left text-ink-sub">
                  <th scope="col">{C.tableMonth}</th>
                  <th scope="col">{C.tableMedian}</th>
                  <th scope="col">{C.tableCount}</th>
                </tr>
              </thead>
              <tbody>
                {monthTable(chart).map((m) => (
                  <tr key={m.ym}>
                    <td>{m.ym}</td>
                    <td>{m.median != null ? formatEokApprox(m.median) : C.unknownMark}</td>
                    <td>{m.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          // 기존 차트 부품은 지도 화면 CSS 변수(features/map/map.css .map-scope)로 색을 칠한다 — 부품은 고치지 않고 같은 값을 여기서만 둔다
          <div className="overflow-x-auto" data-testid="price-chart" style={{ ['--color-layer-apartment' as string]: '#e0567a', ['--color-ink' as string]: '#1f2328', ['--color-ink-muted' as string]: '#5b6270' }}>
            <Suspense fallback={<div className="h-56 rounded bg-surface" aria-busy="true" />}>
              <AptChart data={chart} />
            </Suspense>
          </div>
        )}
        {recent.length > 0 && (
          <table className="w-full text-sm" data-testid="price-recent">
            <caption className="text-left text-sm font-semibold">{C.recentTitle}</caption>
            <thead>
              <tr className="text-left text-ink-sub">
                <th scope="col">{C.recentMonth}</th>
                <th scope="col">{C.recentFloor}</th>
                <th scope="col">{C.recentPrice}</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((r, i) => (
                <tr key={`${r.ym}-${i}`}>
                  <td>{r.ym}</td>
                  <td>{r.floor != null ? `${r.floor}층` : C.unknownMark}</td>
                  <td>{formatManShort(r.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {recent.length > 0 && <p className="text-xs text-ink-muted">{C.recentNote}</p>}
      </div>
      <div className="space-y-1" data-testid="price-rent">
        <h3 className="text-sm font-semibold">{C.rentTitle}</h3>
        {rent && (rent.jeonse != null || rent.wolse) ? (
          <ul className="text-sm">
            {rent.jeonse != null && (
              <li>
                {C.jeonseMedian} {formatManShort(rent.jeonse)}
              </li>
            )}
            {rent.wolse && (
              <li>
                {C.wolseRecent}({rent.wolse.contract_date.slice(0, 7)}) {C.wolse(formatManShort(rent.wolse.deposit_man), formatManShort(rent.wolse.monthly_man))}
              </li>
            )}
          </ul>
        ) : (
          <p className="text-sm text-ink-sub">{C.noRent}</p>
        )}
      </div>
      <div className="space-y-1" data-testid="price-pub">
        <h3 className="text-sm font-semibold">{C.pubTitle(typeof pubYear === 'number' ? pubYear : null)}</h3>
        {pub.length === 0 ? (
          <p className="text-sm text-ink-sub">{C.pubNone}</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-ink-sub">
                <th scope="col">{C.pubBand}</th>
                <th scope="col">{C.pubMedian}</th>
                <th scope="col">{C.pubCount}</th>
              </tr>
            </thead>
            <tbody>
              {pub.map((p) => (
                <tr key={p.band} className={p.band === area ? 'font-semibold' : ''} data-testid="price-pub-row" data-band={p.band}>
                  <td>{bandName(p.band)}</td>
                  <td>{p.won != null ? formatEokApprox(p.won / 10_000) : C.pubFew}</td>
                  <td>{p.won != null && p.n != null ? `${p.n.toLocaleString('ko-KR')}호` : C.pubFewCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="text-xs text-ink-muted">{C.pubSource}</p>
      </div>
      <a href={proHref} className="inline-flex min-h-11 items-center text-sm text-primary-ink underline" data-testid="price-to-pro">
        {C.toPro}
      </a>
    </SectionShell>
  );
}
