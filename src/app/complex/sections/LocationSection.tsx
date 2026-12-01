/**
 * A07-2 F-7 위치. 처음에는 자리 표시(법정동·가까운 역 직선거리 글자)만, 섹션이 화면에 들어오거나 [지도 보기]를 누를 때만 미니 지도 묶음(MapLibre)을 받는다
 * (IntersectionObserver + 동적 import — 첫 화면·`/list`·상세 정적 묶음에 MapLibre 없음, check:dist). 지도를 못 받아도 나머지 섹션은 그대로.
 * 점 = 이 단지 + 주변 2km 안 리스트 단지(toFitColor 색), 범례는 글자로(색만으로 구분하지 않음).
 */
import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { MasterRow } from '../../../data/complexMaster';
import type { ListupMoney, ListupResult } from '../../../engine/listup/types';
import { fitStatus } from '../../../config/colors';
import { COMPLEX_COPY as C } from '../complexCopy';
import { miniPoints } from '../complexView';
import { roadviewUrl } from '../roadview';
import SectionShell from './SectionShell';

const MiniMap = lazy(() => import('../MiniMap'));
/** 범례(색 상수는 config/colors 신호등 — 미니 지도와 같은 값). 맞음 = 내 돈으로 맞아요(초록)·대출을 더하면 맞아요(파랑) */
const LEGEND: { key: keyof typeof C.mapLegendItems; fills: string[] }[] = [
  { key: 'fit', fills: [fitStatus.match.fill, fitStatus.blue.fill] },
  { key: 'tight', fills: [fitStatus.check.fill] },
  { key: 'unknown', fills: [fitStatus.noData.fill] },
  { key: 'out', fills: [fitStatus.outside.fill] },
];

class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <p className="text-sm text-ink-sub" data-testid="mini-map-fail">{C.mapFail}</p> : this.props.children;
  }
}

export default function LocationSection({ row, rows, result, money, station }: { row: MasterRow; rows: ReadonlyMap<string, MasterRow>; result: ListupResult | null; money: ListupMoney | null; station: string | null }) {
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  useEffect(() => {
    if (show || !row.center) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        io.disconnect();
        setShow(true);
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [show, row.center]);
  const points = useMemo(() => miniPoints(row, rows, result, money), [row, rows, result, money]);
  const roadview = roadviewUrl(row.center);
  return (
    <SectionShell id="location" title={C.sec.location} source={C.sourceLine('단지 대표점(앱 지도와 같은 점) · 국토교통부 브이월드 배경 지도', null)}>
      <div ref={ref} className="space-y-2" data-testid="location-body">
        <p className="text-sm" data-testid="location-placeholder">
          {C.mapPlaceholder(row.dong_name, station)}
        </p>
        {!row.center ? (
          <p className="text-sm text-ink-sub">{C.mapNoLocation}</p>
        ) : show ? (
          <MapBoundary>
            <Suspense fallback={<div className="h-64 rounded-card bg-surface" aria-busy="true" />}>
              <MiniMap points={points} onPick={(u) => u !== row.url_id && nav(`/complex/${u}`)} label={C.mapLabel} />
            </Suspense>
          </MapBoundary>
        ) : (
          <button type="button" onClick={() => setShow(true)} className="inline-flex min-h-11 items-center rounded-control border border-border px-4 text-sm" data-testid="location-show">
            {C.mapShow}
          </button>
        )}
        {row.center && (
          <>
            <p className="text-xs text-ink-sub">{C.mapNearby(Math.max(0, points.length - 1))}</p>
            <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-label={C.mapLegend} data-testid="mini-map-legend">
              <li className="flex items-center gap-1">
                <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border-2 border-white bg-ink outline outline-1 outline-ink" />
                {C.mapThis}
              </li>
              {LEGEND.map((l) => (
                <li key={l.key} className="flex items-center gap-1">
                  {l.fills.map((f) => (
                    <span key={f} aria-hidden="true" className="inline-block h-3 w-3 rounded-full" style={{ background: f }} />
                  ))}
                  {C.mapLegendItems[l.key]}
                </li>
              ))}
            </ul>
          </>
        )}
        {roadview && (
          <a href={roadview} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-primary-ink underline" data-testid="roadview-link">
            {C.roadview}
          </a>
        )}
      </div>
    </SectionShell>
  );
}
