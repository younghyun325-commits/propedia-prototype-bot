/**
 * DS14-A A2(D618~D622) 단지 사이드바 실거래가 탭 — 탭을 처음 열 때 받는 덩어리(사이드바 묶음 밖).
 * 머리(이름 · 동 · 종류 · 준공 연도 + 11px 기준·자료일·출처 ⓘ) → 평형 칩 → 한 줄 요약(크게) → 기간 칩 → 가격 그래프(선 = 월 중위값, 점 = 거래, 빈 원 = 해제, 세모 = 직거래)
 * + 같은 가로축 월 거래 건수 막대 → 최근 거래 20건(데스크톱 표 · 좁은 창 카드 목록, 해제는 취소선 + "해제", 더보기).
 * 자료 = 이미 앱에 있는 국토교통부 실거래(원본 지도 단지 실거래 · 단지 사실 파일, 같은 출처 정적 파일 — 새 API 없음). 계산은 tradeModel(순수).
 * 사용자의 돈 값은 받지 않는다. 거리·걷는 시간 글 없음.
 */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { plain } from '../../../copy/plain';
import type { DetailTarget } from './detailModel';
import { targetIds } from './detailModel';
import { loadFacts } from './ListDetail';
import { HelpTip } from '../HelpTip';
import { wonFull, wonPin } from './priceView';
import {
  PERIODS,
  TRADE_BANDS,
  TRADE_COPY as T,
  addMonths,
  bandCounts,
  bandLabel,
  bandOfM2,
  dealText,
  factPoints,
  firstBand,
  inPeriod,
  mergeTrades,
  monthRows,
  summaryOf,
  type OriginFile,
  type Period,
  type TradeBand,
  type TradePt,
} from './tradeModel';

// ── 자료 받기(같은 출처 정적 파일 — 실패하면 null, 오류 띠 없음) ──
let idsP: Promise<Record<string, string>> | null = null;
function originIds(): Promise<Record<string, string>> {
  return (idsP ??= fetch('/data/gangnam/complex-origin-ids.json')
    .then((r) => (r.ok ? r.json() : { ids: {} }))
    .then((j: { ids?: Record<string, string> }) => j.ids ?? {})
    .catch(() => {
      idsP = null;
      return {};
    }));
}
const origins = new Map<string, Promise<OriginFile | null>>();
function originFor(cxId: string): Promise<OriginFile | null> {
  let p = origins.get(cxId);
  if (!p) {
    p = originIds().then((ids) =>
      ids[cxId] && /^[\w-]+$/.test(ids[cxId]!)
        ? fetch(`/data/map/apartments/${ids[cxId]}.json`)
            .then((r) => (r.ok ? (r.json() as Promise<OriginFile>) : null))
            .catch(() => null)
        : null,
    );
    origins.set(cxId, p);
  }
  return p;
}

type Load = { status: 'loading' } | { status: 'fail' } | { status: 'ready'; trades: TradePt[]; origin: boolean; fetched: string | null };

function useTrades(cxId: string, urlId: string): Load {
  const [s, setS] = useState<{ id: string; load: Load }>({ id: cxId, load: { status: 'loading' } });
  useEffect(() => {
    let alive = true;
    void Promise.all([loadFacts(urlId).catch(() => null), originFor(cxId)]).then(([facts, origin]) => {
      if (!alive) return;
      if (!facts && !origin) return setS({ id: cxId, load: { status: 'fail' } });
      const fetched = origin ? (Object.values(origin.by_band ?? {})[0]?.as_of ?? null) : null;
      setS({ id: cxId, load: { status: 'ready', trades: mergeTrades(origin, factPoints(facts)), origin: !!origin, fetched } });
    });
    return () => {
      alive = false;
    };
  }, [cxId, urlId]);
  return s.id === cxId ? s.load : { status: 'loading' };
}

// ── 그래프 ──
const W = 360;
const PH = 170; // 가격 칸 높이
const BH = 48; // 건수 막대 칸 높이
const GAP = 14;
const L = 40; // 왼쪽 축 글자 자리
const R = 8;
const TOP = 8;

const dot = (d: string) => d.replace(/-/g, '.');
const monthIdx = (ym: string) => {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  return y * 12 + (m - 1);
};

function Chart({ list, fromYm, toYm, summaryText }: { list: TradePt[]; fromYm: string; toYm: string; summaryText: string }) {
  const [sel, setSel] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const rows = monthRows(list, toYm, fromYm);
  const m0 = monthIdx(fromYm);
  const span = Math.max(1, monthIdx(toYm) - m0 + 1);
  const xOfDate = (d: string) => L + ((monthIdx(d.slice(0, 7)) - m0 + (Number(d.slice(8, 10)) - 0.5) / 31) / span) * (W - L - R);
  const xOfMonth = (ym: string) => L + ((monthIdx(ym) - m0 + 0.5) / span) * (W - L - R);
  const ps = list.map((t) => t.p);
  const lo = Math.min(...ps);
  const hi = Math.max(...ps);
  const pad = Math.max((hi - lo) * 0.08, hi * 0.03, 1);
  const y0 = Math.max(0, lo - pad);
  const y1 = hi + pad;
  const yOf = (p: number) => TOP + (1 - (p - y0) / (y1 - y0)) * PH;
  const ticks = [y0 + (y1 - y0) * 0.1, (y0 + y1) / 2, y1 - (y1 - y0) * 0.1];
  const nMax = Math.max(1, ...rows.map((r) => r.n));
  const bTop = TOP + PH + GAP;
  const bw = Math.max(1, ((W - L - R) / span) * 0.7);
  const med = rows.filter((r) => r.med !== null);
  const line = med.map((r, i) => `${i ? 'L' : 'M'}${xOfMonth(r.ym).toFixed(1)},${yOf(r.med!).toFixed(1)}`).join('');
  const xs = list.map((t) => xOfDate(t.d));
  const pick = (e: PointerEvent<SVGRectElement>) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box || !box.width) return;
    const x = ((e.clientX - box.left) / box.width) * W;
    let best = -1;
    for (let i = 0; i < xs.length; i++) if (best < 0 || Math.abs(xs[i]! - x) < Math.abs(xs[best]! - x)) best = i;
    setSel(best >= 0 ? best : null);
  };
  const s = sel !== null ? list[sel] : null;
  const midYm = addMonths(fromYm, Math.floor(span / 2));
  return (
    <div className="v2s-chart" data-testid="v2s-chart">
      {/* 누르거나 마우스를 올린 점 하나의 자세한 값(누를 때만 채움) — ⓘ처럼 고른 뒤 보는 설명이라 글 검사 밖(D627) */}
      <p className="v2s-tip" aria-live="polite" data-copy-ignore="" data-testid="v2s-tip">
        {s ? T.tip(s, dealText(s)) : ' '}
      </p>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${bTop + BH + 16}`} role="img" aria-label={T.chartLabel(summaryText)} data-testid="v2s-chart-svg">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={yOf(v)} y2={yOf(v)} className="v2s-grid" />
            <text x={L - 4} y={yOf(v) + 4} className="v2s-axis" textAnchor="end">
              {wonPin(v)}
            </text>
          </g>
        ))}
        {rows.map((r) =>
          r.n ? <rect key={r.ym} x={xOfMonth(r.ym) - bw / 2} y={bTop + BH - (r.n / nMax) * BH} width={bw} height={(r.n / nMax) * BH} className="v2s-bar" data-testid="v2s-bar" /> : null,
        )}
        <text x={L - 4} y={bTop + 10} className="v2s-axis" textAnchor="end">
          {nMax}건
        </text>
        <path d={line} className="v2s-line" data-testid="v2s-line" />
        {list.map((t, i) => {
          const x = xs[i]!;
          const y = yOf(t.p);
          const cls = `v2s-pt${sel === i ? ' v2s-pt--on' : ''}`;
          if (t.cancelled) return <circle key={i} cx={x} cy={y} r={3.4} className={`${cls} v2s-pt--cancel`} data-kind="cancel" />;
          if (t.deal === 'direct') return <path key={i} d={`M${x},${y - 4}L${x + 3.8},${y + 3}L${x - 3.8},${y + 3}Z`} className={`${cls} v2s-pt--direct`} data-kind="direct" />;
          return <circle key={i} cx={x} cy={y} r={3} className={cls} data-kind="trade" />;
        })}
        {[fromYm, midYm, toYm].map((ym, i) => (
          <text key={ym + i} x={i === 0 ? L : i === 2 ? W - R : (L + W - R) / 2} y={bTop + BH + 13} className="v2s-axis" textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}>
            {`${ym.slice(2, 4)}.${ym.slice(5, 7)}`}
          </text>
        ))}
        {/* 손가락·마우스: 가까운 거래 하나를 고름(같은 내용은 아래 표에 있음) */}
        <rect x={L} y={TOP} width={W - L - R} height={bTop + BH - TOP} className="v2s-hit" onPointerMove={pick} onPointerDown={pick} onPointerLeave={(e) => e.pointerType === 'mouse' && setSel(null)} />
      </svg>
    </div>
  );
}

const ROWS_FIRST = 20;

function Recent({ list, desktop }: { list: TradePt[]; desktop: boolean }) {
  const [shown, setShown] = useState(ROWS_FIRST);
  const rows = list.slice(0, shown);
  return (
    <section className="v2s-sec" data-testid="v2s-recent">
      <div className="v2s-sec__head">
        <h3 className="v2pp-sec__t" data-copy="box-title">
          {T.tableTitle}
        </h3>
        {/* 좁은 창 카드에는 표 머리가 없어 제목 옆에(제목 글자에 넣지 않게 h3 밖, D629) */}
        {!desktop && <HelpTip title={T.areaHelpTitle} testId="v2s-area-help" inline bullets={T.areaHelp} />}
      </div>
      {desktop ? (
        <table className="v2s-table" data-testid="v2s-table">
          <thead>
            <tr>
              {T.cols.map((c, i) => (
                <th key={c} scope="col">
                  {c}
                  {i === 1 && <HelpTip title={T.areaHelpTitle} testId="v2s-area-help" inline bullets={T.areaHelp} />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => (
              <tr key={i} data-cancelled={t.cancelled ? '1' : undefined} data-testid="v2s-row">
                <td>{dot(t.d)}</td>
                <td>{t.m2}㎡</td>
                <td>{T.floor(t.floor)}</td>
                <td className="v2s-num">{wonFull(t.p)}</td>
                <td>{t.cancelled ? <span className="v2s-cancel">{T.cancelled}</span> : dealText(t)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <ul className="v2s-cards" data-testid="v2s-cards">
          {rows.map((t, i) => (
            <li key={i} className="v2s-card" data-cancelled={t.cancelled ? '1' : undefined} data-testid="v2s-row">
              <strong className="v2s-num" data-copy="card-line">
                {wonFull(t.p)}
              </strong>
              <span data-copy="fact-line">
                {dot(t.d)} · {t.m2}㎡ · {T.floor(t.floor)} · {t.cancelled ? <span className="v2s-cancel">{T.cancelled}</span> : dealText(t)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {list.length > shown && (
        <button type="button" className="v2d-linkbtn v2s-more" data-copy-role="disclosure" onClick={() => setShown((n) => n + ROWS_FIRST)} data-testid="v2s-more">
          {T.more(Math.min(ROWS_FIRST, list.length - shown))}
        </button>
      )}
    </section>
  );
}

export interface TradeTabProps {
  target: DetailTarget;
  asOfYm: string | null;
  today: string;
  desktop: boolean;
  /** DS14-B(D633) 평형 칩 — 공시가격 탭과 같이 쓰는 값(사이드바가 가짐). 없거나 거래 없는 칩이면 거래가 가장 많은 칩 */
  band?: TradeBand | null;
  /** 칩을 누름(user) 또는 아직 고른 칩이 없어 정한 처음 칩을 알림(user false) */
  onBand?: (band: TradeBand, user: boolean) => void;
  /** 칩별 최근 3개월 거래 중위값(만 원)을 알림 — 공시가격 탭의 "같은 평형 최근 거래 중위값" 한 줄 */
  onMedian?: (band: TradeBand, man: number | null) => void;
}

export default function TradeTab({ target, asOfYm, today, desktop, band: shared = null, onBand, onMedian }: TradeTabProps) {
  const ids = targetIds(target);
  const row = target.row;
  const load = useTrades(ids.cx_id, ids.url_id);
  const [period, setPeriod] = useState<Period>('3y');
  const all = load.status === 'ready' ? load.trades : [];
  const counts = bandCounts(all);
  const band = shared && (counts.get(shared) ?? 0) > 0 ? shared : firstBand(all);
  const inBand = band ? all.filter((t) => bandOfM2(t.m2) === band) : [];
  const lastYm = all[0]?.d.slice(0, 7) ?? null;
  const toYm = asOfYm && lastYm && lastYm > asOfYm ? lastYm : (asOfYm ?? lastYm);
  const sum = toYm ? summaryOf(inBand, toYm) : null;
  const shown = toYm ? inPeriod(inBand, period, toYm) : [];
  const fromYm = toYm ? (period === 'all' ? (shown.reduce((a, t) => (t.d.slice(0, 7) < a ? t.d.slice(0, 7) : a), toYm) as string) : addMonths(toYm, period === '1y' ? -11 : -35)) : null;
  const sumText = sum?.kind === 'ok' ? T.summary(wonFull(sum.med)) : T.noRecent;
  const hasCancel = all.some((t) => t.cancelled);
  // D633 칩은 사이드바가 가짐 — 아직 고른 칩이 없으면 이 탭이 정한 처음 칩을 알리고, 칩마다 최근 3개월 중위값도 알린다
  const med = sum?.kind === 'ok' ? sum.med : null;
  useEffect(() => {
    if (band && !shared) onBand?.(band, false);
  }, [band, shared, onBand]);
  useEffect(() => {
    if (band && load.status === 'ready') onMedian?.(band, med);
  }, [band, med, load.status, onMedian]);
  const typeName = ids.type === 'officetel' ? plain.profile.types.officetel : plain.profile.types.apartment;

  return (
    <div className="v2pp-scroll v2s-trade" data-testid="v2s-trade" data-band={band ?? undefined} data-period={period}>
      <header className="v2s-head">
        <p className="v2s-name" data-role="name" data-testid="v2s-name">
          {ids.name}
        </p>
        <p className="v2s-sub" data-copy="card-line">
          {T.head(row?.dong_name ?? '', typeName, row?.approved_year ?? null)}
        </p>
        <p className="v2pp-src" data-copy="fact-line">
          {T.meta(toYm ?? '', load.status === 'ready' && load.fetched ? load.fetched : today)}
          <HelpTip title={T.sourceLabel} testId="v2s-src" inline bullets={[T.source]} />
        </p>
      </header>
      {load.status === 'loading' ? (
        <p className="v2pp-state" data-copy="meta">
          {T.loading}
        </p>
      ) : load.status === 'fail' ? (
        <p className="v2pp-state" role="status" data-testid="v2s-fail">
          {T.loadFail}
        </p>
      ) : !band ? (
        <p className="v2pp-state" data-copy="card-line" data-testid="v2s-none">
          {T.none}
        </p>
      ) : (
        <>
          {/* 칩 글 "85~102㎡ (25~30평)"은 지시서가 정한 모양이라 버튼 10자 규칙 밖(D627 — 모양·금지어는 tests/ds14가 봄) */}
          <div className="v2s-chips" role="group" aria-label={T.bandsLabel} data-copy-ignore="" data-testid="v2s-bands">
            {TRADE_BANDS.map((b) => {
              const n = counts.get(b.key) ?? 0;
              return (
                <button key={b.key} type="button" className={`pb-chip v2s-chip${band === b.key ? ' pb-chip--on' : ''}`} aria-pressed={band === b.key} disabled={n === 0} onClick={() => onBand?.(b.key, true)} data-testid={`v2s-band-${b.key}`}>
                  {bandLabel(b.key)}
                </button>
              );
            })}
          </div>
          <div className="v2s-sum" data-testid="v2s-summary">
            {sum?.kind === 'ok' ? (
              <>
                <p className="v2s-sum__main" data-copy="fact-line">
                  {T.summary('')}
                  <strong data-testid="v2s-median">{wonFull(sum.med)}</strong>
                </p>
                <p className="v2s-sum__meta" data-copy="meta">
                  {T.summaryMeta(sum.n, sum.change)}
                </p>
              </>
            ) : (
              <>
                <p className="v2s-sum__main" data-copy="card-line">
                  {T.noRecent}
                </p>
                {sum?.last && (
                  <p className="v2s-sum__meta" data-copy="fact-line">
                    {T.lastTrade(sum.last.d, wonFull(sum.last.p))}
                  </p>
                )}
              </>
            )}
          </div>
          <div className="v2s-chips v2s-chips--period" role="group" aria-label={T.periodsLabel} data-testid="v2s-periods">
            {PERIODS.map((p) => (
              <button key={p} type="button" className={`pb-chip v2s-chip${period === p ? ' pb-chip--on' : ''}`} aria-pressed={period === p} onClick={() => setPeriod(p)} data-testid={`v2s-period-${p}`}>
                {T.period[p]}
              </button>
            ))}
            <HelpTip title={T.legendTitle} testId="v2s-legend" inline bullets={T.legend(hasCancel, !load.origin)} />
          </div>
          {shown.length > 0 && fromYm && toYm ? (
            <Chart key={`${band}|${period}`} list={shown} fromYm={fromYm} toYm={toYm} summaryText={sumText} />
          ) : (
            <p className="v2pp-state" data-copy="meta" data-testid="v2s-chart-none">
              {T.noRecent}
            </p>
          )}
          <Recent key={band} list={inBand} desktop={desktop} />
        </>
      )}
    </div>
  );
}
