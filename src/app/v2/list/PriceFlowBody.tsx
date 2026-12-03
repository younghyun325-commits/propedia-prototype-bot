/**
 * DS5-2 A 가격 흐름 그래프(지연 묶음 — 상세 "가격 흐름 보기"를 펼칠 때만 받음, 상한 12KB D474). 차트 라이브러리 없이 SVG를 직접 그린다.
 * 기간 칩 1년·3년 · 평수 칩(고른 평수 기본) · 점 = 거래 한 건(평수별 색, 직거래는 회색 + 범례) · 한 평수면 월 중앙값 선 하나.
 * 점에 마우스·손가락을 대면 "12억 3,000만 원 · 84㎡ · 7층 · 2026년 10월". 그래프 아래 읽기 프로그램용 표 + "표로 보기"(버튼 10자 한도).
 * 고른 거래가 3건보다 적으면 그래프 대신 목록. 규칙은 priceFlow.ts(순수).
 */
import { useId, useState } from 'react';
import { CHART_MIN_POINTS, FLOW_COPY as F, PAD, bandChip, chartModel, listLine, selectPoints, ymText, type FlowPoint, type Period } from './priceFlow';
import { wonFull } from './priceView';
import './priceFlow.css';

export interface PriceFlowBodyProps {
  byBand: ReadonlyMap<string, readonly FlowPoint[]>;
  asOf: string;
  /** 처음 고른 평수(사용자가 고른 평수 중 거래가 있는 첫 평수 — 가격 첫 줄과 같은 평수) */
  band: string | null;
}

function FlowTable({ pts, hidden, id }: { pts: readonly FlowPoint[]; hidden: boolean; id?: string }) {
  return (
    <table className={hidden ? 'v2pf-sr' : 'v2pf-table'} id={id} data-testid={hidden ? 'v2pf-sr-table' : 'v2pf-table'}>
      <thead>
        <tr>
          <th scope="col">{F.th.month}</th>
          <th scope="col">{F.th.price}</th>
          <th scope="col">{F.th.m2}</th>
          <th scope="col">{F.th.floor}</th>
          <th scope="col">{F.th.kind}</th>
        </tr>
      </thead>
      <tbody>
        {pts.map((x, i) => (
          <tr key={i} data-direct={x.direct ? '1' : undefined}>
            <td>{ymText(x.d)}</td>
            <td>{wonFull(x.p)}</td>
            <td>{Math.round(x.m2)}㎡</td>
            <td>{x.floor === null ? '–' : `${x.floor}층`}</td>
            <td>{x.direct ? F.kind.direct : F.kind.broker}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function PriceFlowBody({ byBand, asOf, band: band0 }: PriceFlowBodyProps) {
  const bands = [...byBand.keys()].sort();
  const [period, setPeriod] = useState<Period>('y1');
  const [band, setBand] = useState<string | null>(band0 && byBand.has(band0) ? band0 : (bands[0] ?? null));
  const [table, setTable] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const tableId = useId();
  const pts = selectPoints(byBand, asOf, period, band);
  const asChart = pts.length >= CHART_MIN_POINTS;
  const m = asChart ? chartModel(pts, asOf, period, band !== null) : null;
  const picked = m && sel !== null ? m.dots[sel] : undefined;
  const pick = (i: number | null) => setSel(i);

  return (
    <div className="v2pf" data-testid="v2pf">
      <div className="v2pf-chips" role="group" aria-label={F.groupPeriod}>
        {(['y1', 'y3'] as const).map((p) => (
          <button key={p} type="button" className="v2pf-chip" aria-pressed={period === p} data-chip="" onClick={() => (setPeriod(p), pick(null))} data-testid={`v2pf-period-${p}`}>
            {F.periods[p]}
          </button>
        ))}
      </div>
      {bands.length > 1 && (
        <div className="v2pf-chips" role="group" aria-label={F.groupBand}>
          {bands.map((b) => (
            <button key={b} type="button" className="v2pf-chip" aria-pressed={band === b} data-chip="" onClick={() => (setBand(b), pick(null))} data-testid={`v2pf-band-${b}`}>
              {bandChip(b)}
            </button>
          ))}
          <button type="button" className="v2pf-chip" aria-pressed={band === null} data-chip="" onClick={() => (setBand(null), pick(null))} data-testid="v2pf-band-all">
            {F.allBands}
          </button>
        </div>
      )}

      {pts.length === 0 ? (
        <p className="v2pf-note" data-copy="meta" data-testid="v2pf-none">
          {F.none}
        </p>
      ) : !m ? (
        <>
          <p className="v2pf-note" data-copy="meta">
            {F.few}
          </p>
          <ul className="v2pf-list" data-testid="v2pf-list" aria-label={F.listTitle}>
            {pts.map((x, i) => (
              <li key={i} data-copy="fact-line">
                {listLine(x)}
              </li>
            ))}
          </ul>
        </>
      ) : table ? (
        <FlowTable pts={pts} hidden={false} />
      ) : (
        <>
          <figure className="v2pf-fig">
            <svg viewBox={`0 0 ${m.w} ${m.h}`} className="v2pf-svg" role="img" aria-label={F.chartLabel(band ? bandChip(band) : F.allBands, pts.length)} aria-describedby={tableId} data-testid="v2pf-svg" onPointerLeave={() => pick(null)}>
              {m.yTicks.map((t, i) => (
                <g key={i}>
                  <line x1={PAD.l - 4} x2={m.w - PAD.r} y1={t.y} y2={t.y} className="v2pf-grid" />
                  <text x={PAD.l - 6} y={t.y + 4} className="v2pf-axis" textAnchor="end">
                    {t.text}
                  </text>
                </g>
              ))}
              {m.xTicks.map((t, i) => (
                <text key={i} x={t.x} y={m.h - 6} className="v2pf-axis" textAnchor={i === 0 ? 'start' : 'end'}>
                  {t.text}
                </text>
              ))}
              {m.line && <polyline points={m.line} className="v2pf-line" data-testid="v2pf-line" />}
              {m.dots.map((d, i) => (
                <circle
                  key={i}
                  cx={d.x}
                  cy={d.y}
                  r={sel === i ? 6 : 4}
                  className={`v2pf-dot ${d.pt.direct ? 'v2pf-dot--direct' : `v2pf-dot--b${d.color % 4}`}`}
                  data-testid="v2pf-dot"
                  onPointerEnter={() => pick(i)}
                  onClick={() => pick(i)}
                />
              ))}
            </svg>
            <figcaption className="v2pf-tip" data-copy="meta" aria-live="polite" data-testid="v2pf-tip">
              {picked ? F.tip(picked.pt) : ' '}
            </figcaption>
          </figure>
          <ul className="v2pf-legend" aria-hidden="true">
            {m.bands.length > 1 &&
              m.bands.map((b, i) => (
                <li key={b}>
                  <span className={`v2pf-key v2pf-dot--b${i % 4}`} />
                  {bandChip(b)}
                </li>
              ))}
            {m.line && (
              <li>
                <span className="v2pf-key v2pf-key--line" />
                {F.median}
              </li>
            )}
            {pts.some((x) => x.direct) && (
              <li>
                <span className="v2pf-key v2pf-dot--direct" />
                {F.direct}
              </li>
            )}
          </ul>
          <FlowTable pts={pts} hidden id={tableId} />
        </>
      )}
      {m && (
        <button type="button" className="v2d-linkbtn" aria-pressed={table} onClick={() => setTable((v) => !v)} data-testid="v2pf-table-toggle">
          {table ? F.asChart : F.asTable}
        </button>
      )}
    </div>
  );
}
