/**
 * DS14-B B1(D630~D633) 단지 사이드바 '공시가격' 탭 — 탭을 처음 열 때 받는 덩어리(사이드바·실거래가 탭 묶음 밖).
 * 머리(이름 · 동 · 종류 · 지은 해 + 11px "매년 1월 1일 기준" · 출처 ⓘ) → 평형 칩(실거래가 탭과 같은 칩 · 같은 선택 — 사이드바가 가짐)
 * → "○○㎡ 공시가격(중위)" 크게 + 전년보다 ±% + 연도별 막대(최근 10년) + "같은 평형 최근 거래 중위값"(실거래가 탭이 알려 준 값이 있을 때만)
 * → 땅 공시지가(대표 필지 하나 · ㎡당) + 연도별 선 → ⓘ 공시가격 뜻.
 * 실거래 가격과 같은 그래프에 겹쳐 그리지 않는다. 호 단위·㎡당·평당 공시가격 값은 자료에도 화면에도 없다(H-67 기본값 D630).
 * 오피스텔은 공동주택 공시가격 대상이 아니라 땅 공시지가 + "오피스텔은 국세청 기준시가가 적용돼요" 한 줄(D632).
 * 자료 = 같은 출처 정적 파일 두 개(complex-pubprice-trend.json · complex-land-price.json — 뒤의 것은 기존 landPriceLoader) — 화면에서 바깥 API를 부르지 않는다.
 */
import { Suspense, lazy, useEffect, useState } from 'react';
import { plain } from '../../../copy/plain';
import { landPriceLoader } from '../../../data/loadLandPrice';
import { dongNameOf } from '../../../domain/dongNames';
import { addressFromPnu } from '../../../engine/placeAddress';
import type { DetailTarget } from './detailModel';
import { targetIds } from './detailModel';
import { HelpTip } from '../HelpTip';
import { wonFull, wonPin } from './priceView';
import { TRADE_BANDS, TRADE_COPY, bandLabel, type TradeBand } from './tradeModel';
import { PUB_COPY as T, landPoints, latestOf, pubBands, pubPoints, wonOf, type LandFileLite, type PubTrendFile, type YearPoint } from './pubModel';

/** DS14-C 추정가 상자(작은 지연 부품 — 고른 칩에 최근 3개월 거래가 없을 때만 그림) */
const EstBox = lazy(() => import('./EstBox'));

// ── 자료 받기(같은 출처 정적 파일, 한 번만 — 실패하면 null) ──
const once = <F,>(url: string) => {
  let p: Promise<F | null> | null = null;
  return (): Promise<F | null> =>
    (p ??= fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<F>) : null))
      .catch(() => {
        p = null;
        return null;
      }));
};
const loadPubTrend = once<PubTrendFile>('/data/gangnam/complex-pubprice-trend.json');
/** 땅 공시지가는 요약 탭 더보기(DetailExtraBody)와 같은 로더 — 같은 파일을 두 번 받지 않음 */
const loadLand = (): Promise<LandFileLite | null> =>
  landPriceLoader.load().catch(() => {
    // 실패한 약속을 붙잡아 두지 않게(다음에 탭을 열면 다시 받음 — 요약 탭 [다시 시도]와 같은 방법)
    landPriceLoader.reset();
    return null;
  });

type Load = { status: 'loading' } | { status: 'ready'; pub: PubTrendFile | null; land: LandFileLite | null };

function usePubData(): Load {
  const [s, setS] = useState<Load>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    void Promise.all([loadPubTrend(), loadLand()]).then(([pub, land]) => {
      if (alive) setS({ status: 'ready', pub, land });
    });
    return () => {
      alive = false;
    };
  }, []);
  return s;
}

/** 연도별 막대(공시가격) · 선(땅 공시지가) — 값 없는 해는 비워 둠 */
function YearChart({ points, kind, label, testId }: { points: readonly YearPoint[]; kind: 'bar' | 'line'; label: string; testId: string }) {
  const W = 360;
  const H = 120;
  const L = 44;
  const R = 8;
  const top = 10;
  const bottom = 22;
  const vals = points.map((p) => p.value).filter((v): v is number => v !== null);
  if (!vals.length) return null;
  const max = Math.max(...vals);
  const min = kind === 'bar' ? 0 : Math.min(...vals) * 0.9;
  const span = max - min || 1;
  const step = (W - L - R) / points.length;
  const xOf = (i: number) => L + step * (i + 0.5);
  const yOf = (v: number) => top + (H - top - bottom) * (1 - (v - min) / span);
  const line = points
    .map((p, i) => (p.value === null ? null : `${xOf(i)},${yOf(p.value)}`))
    .reduce<string[][]>((acc, pt) => {
      if (pt === null) acc.push([]);
      else acc[acc.length - 1]!.push(pt);
      return acc;
    }, [[]])
    .filter((seg) => seg.length > 0);
  const first = points[0]!.year;
  const last = points[points.length - 1]!.year;
  return (
    <svg className="v2s-ychart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} data-testid={testId}>
      <line x1={L} x2={W - R} y1={yOf(max)} y2={yOf(max)} className="v2s-grid" />
      <line x1={L} x2={W - R} y1={H - bottom} y2={H - bottom} className="v2s-grid" />
      <text x={L - 4} y={yOf(max) + 4} textAnchor="end" className="v2s-axis">
        {wonPin(max / 10000)}
      </text>
      {kind === 'bar'
        ? points.map((p, i) =>
            p.value === null ? null : <rect key={p.year} x={xOf(i) - step * 0.3} width={step * 0.6} y={yOf(p.value)} height={H - bottom - yOf(p.value)} className="v2s-ybar" data-year={p.year} />,
          )
        : line.map((seg, k) => <polyline key={k} points={seg.join(' ')} className="v2s-yline" fill="none" />)}
      {kind === 'line' && points.map((p, i) => (p.value === null ? null : <circle key={p.year} cx={xOf(i)} cy={yOf(p.value)} r={2.5} className="v2s-ydot" data-year={p.year} />))}
      <text x={xOf(0)} y={H - 6} textAnchor="middle" className="v2s-axis">
        {first}
      </text>
      <text x={xOf(points.length - 1)} y={H - 6} textAnchor="middle" className="v2s-axis">
        {last}
      </text>
    </svg>
  );
}

const lineOf = (pts: readonly YearPoint[]): string => {
  const l = latestOf(pts);
  return l ? `${T.yearValue(l.year, wonOf(l.value))}${l.change === null ? '' : ` · ${T.change(l.change)}`}` : '';
};

export interface PubTabProps {
  target: DetailTarget;
  /** 실거래가 탭과 같은 칩(사이드바가 가짐) */
  band?: TradeBand | null;
  onBand?: (band: TradeBand, user: boolean) => void;
  /** 실거래가 탭이 알려 준 칩별 최근 3개월 거래 중위값(만 원) */
  tradeMedian?: number | null;
}

export default function PubTab({ target, band: shared = null, onBand, tradeMedian = null }: PubTabProps) {
  const ids = targetIds(target);
  const row = target.row;
  const load = usePubData();
  const pub = load.status === 'ready' ? load.pub : null;
  const land = load.status === 'ready' ? load.land : null;
  const officetel = ids.type === 'officetel';
  const has = officetel ? [] : pubBands(pub, ids.cx_id);
  // 칩: 사이드바 값(실거래가 탭과 같이 씀)을 그대로 — 아직 없으면 가장 최근 해 값이 있는 첫 칩을 정해 알림
  const lastIdx = (pub?.years.length ?? 0) - 1;
  const fallback = has.find((b) => pub?.complexes[ids.cx_id]?.[b]?.[lastIdx] != null) ?? has[0] ?? null;
  const band = shared ?? fallback;
  useEffect(() => {
    if (!shared && fallback) onBand?.(fallback, false);
  }, [shared, fallback, onBand]);
  const pts = pubPoints(pub, ids.cx_id, band && has.includes(band) ? band : null);
  const pubLatest = latestOf(pts);
  const lastYear = pub?.years[pub.years.length - 1] ?? 2026;
  const lp = landPoints(land, ids.cx_id, lastYear);
  const landLatest = latestOf(lp.points);
  const lotDong = lp.pnu ? dongNameOf(lp.pnu.slice(0, 10)) : null;
  const lot = lp.pnu && lotDong ? (addressFromPnu(lp.pnu, lotDong).address?.split(' ').slice(2).join(' ') ?? null) : null;
  const typeName = officetel ? plain.profile.types.officetel : plain.profile.types.apartment;
  const nothing = !officetel && !has.length && !landLatest;

  return (
    <div className="v2pp-scroll v2s-pub" data-testid="v2s-pub" data-band={band ?? undefined}>
      <header className="v2s-head">
        <p className="v2s-name" data-role="name">
          {ids.name}
        </p>
        <p className="v2s-sub" data-copy="card-line">
          {TRADE_COPY.head(row?.dong_name ?? '', typeName, row?.approved_year ?? null)}
        </p>
        <p className="v2pp-src" data-copy="meta">
          {T.basis}
          <HelpTip title={T.sourceTitle} testId="v2s-pub-src" inline bullets={T.sourceBullets(pub?.source ?? '국토교통부 공동주택가격')} />
        </p>
      </header>
      {/* C4-1 탭 맨 위 추정가(그 칩에 최근 3개월 거래가 없을 때만) */}
      <Suspense fallback={null}>
        <EstBox cx={ids.cx_id} band={band} />
      </Suspense>
      {load.status === 'loading' ? (
        <p className="v2pp-state" data-copy="meta">
          {T.loading}
        </p>
      ) : nothing ? (
        <p className="v2pp-state" data-testid="v2s-pub-none">
          {/* 지시서가 정한 문장(D633) */}
          <span data-copy-ignore="">{T.none}</span>{' '}
          <a className="v2d-linkbtn" href={T.openSiteUrl} target="_blank" rel="noopener noreferrer" data-copy-role="text-link">
            {T.openSite} ↗
          </a>
        </p>
      ) : (
        <>
          {officetel ? (
            <p className="v2pp-state" data-testid="v2s-pub-officetel">
              {/* 지시서가 정한 문장(D632) */}
              <span data-copy-ignore="">{T.officetel}</span>{' '}
              <a className="v2d-linkbtn" href={T.officetelUrl} target="_blank" rel="noopener noreferrer">
                {T.officetelLink} ↗
              </a>
            </p>
          ) : (
            <section className="v2s-sec" data-testid="v2s-pub-house">
              {/* 칩 글은 지시서가 정한 모양(D627과 같음) */}
              <div className="v2s-chips" role="group" aria-label={TRADE_COPY.bandsLabel} data-copy-ignore="" data-testid="v2s-pub-bands">
                {TRADE_BANDS.map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    className={`pb-chip v2s-chip${band === b.key ? ' pb-chip--on' : ''}`}
                    aria-pressed={band === b.key}
                    disabled={!has.includes(b.key)}
                    onClick={() => onBand?.(b.key, true)}
                    data-testid={`v2s-pub-band-${b.key}`}
                  >
                    {bandLabel(b.key)}
                  </button>
                ))}
              </div>
              {!has.length || !band || !has.includes(band) ? (
                <p className="v2pp-state" data-copy="card-line" data-testid="v2s-pub-band-none">
                  {has.length ? T.bandNone : <span data-copy-ignore="">{T.none}</span>}{' '}
                  {!has.length && (
                    <a className="v2d-linkbtn" href={T.openSiteUrl} target="_blank" rel="noopener noreferrer" data-copy-role="text-link">
                      {T.openSite} ↗
                    </a>
                  )}
                </p>
              ) : (
                <>
                  {/* 머리는 지시서가 정한 글 "○○㎡ 공시가격(중위)"(D633) */}
                  <h3 className="v2pp-sec__t" data-copy-ignore="" data-testid="v2s-pub-head">
                    {T.bandHead(bandLabel(band).split(' ')[0]!)}
                  </h3>
                  {pubLatest && (
                    <div className="v2s-sum" data-testid="v2s-pub-summary">
                      <p className="v2s-sum__main" data-copy="fact-line">
                        <strong data-testid="v2s-pub-value">{T.yearValue(pubLatest.year, wonOf(pubLatest.value))}</strong>
                      </p>
                      <p className="v2s-sum__meta" data-copy="meta">
                        {pubLatest.change === null ? T.noChange : T.change(pubLatest.change)}
                      </p>
                    </div>
                  )}
                  <YearChart points={pts} kind="bar" label={T.chartLabel(T.chartPub, lineOf(pts))} testId="v2s-pub-chart" />
                  {tradeMedian !== null && tradeMedian > 0 && (
                    <p className="v2pp-src" data-copy="fact-line" data-testid="v2s-pub-trade">
                      {T.tradeMedian(wonFull(tradeMedian))}
                    </p>
                  )}
                </>
              )}
            </section>
          )}
          <section className="v2s-sec" data-testid="v2s-pub-land">
            {/* 머리는 지시서가 정한 글 "땅 공시지가 (○○동 ○○)"(D633) */}
            <h3 className="v2pp-sec__t" data-copy-ignore="">
              {T.landHead(lot)}
            </h3>
            {landLatest ? (
              <>
                <p className="v2s-sum__main" data-copy="fact-line" data-testid="v2s-land-value">
                  {T.landValue(landLatest.year, wonOf(landLatest.value))}
                  {landLatest.change === null ? '' : ` · ${T.change(landLatest.change)}`}
                </p>
                <YearChart points={lp.points} kind="line" label={T.chartLabel(T.chartLand, lineOf(lp.points))} testId="v2s-land-chart" />
              </>
            ) : (
              <p className="v2pp-state" data-copy="meta">
                {T.landNone}
              </p>
            )}
          </section>
          <div className="v2s-pub-help">
            <HelpTip title={T.meaningTitle} testId="v2s-pub-meaning" inline bullets={T.meaning} />
          </div>
        </>
      )}
    </div>
  );
}
