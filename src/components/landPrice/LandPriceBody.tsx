/**
 * P58 '공시지가 추이' 펼친 내용(지연 묶음 — 섹션을 처음 펼칠 때 받는다).
 *  1. 최근 값(원/㎡)과 기준일(원자료 '기준년월' 그대로 → "2026년 1월 1일 기준")
 *  2. 연도별 선 그래프(SVG, 차트 라이브러리 없음, 점마다 연도·값 툴팁) + 같은 값의 표(연도 · 원/㎡ · 전년 대비 — 숫자만)
 *  3. 고정 문장 · 아파트면 "단지 전체 땅 1㎡의 값" · 필지가 여러 개면 "단지 안 필지마다 값이 다를 수 있어요"(대표 필지 값, 평균 없음)
 *  4. 출처 기관 · 데이터셋 · 이용 조건 · 받은 날 · [원문 보기 ↗]
 * 평 단위·시세와 나란히 놓기·비율·목적별 문구는 쓰지 않는다(D208·D209). 자료가 없으면 0이 아니라 "자료 없음".
 */
import { useState } from 'react';
import TermText from '../TermText';
import { landPriceLoader } from '../../data/loadLandPrice';
import { LAND_PRICE_CHART as G } from '../../config/landPrice';
import type { LandPricePoint } from '../../data/landPrice';
import { LAND_PRICE_COPY as C, baseDateText, changePct, changeText, endedEarlyText, landPriceSourceLine, landPriceViewOf, wonPerM2 } from '../../lib/landPriceCopy';

export default function LandPriceBody({ complexId, officetel }: { complexId: string; officetel: boolean }) {
  const [attempt, setAttempt] = useState(0);
  return (
    <LandPriceLoaded
      key={attempt}
      complexId={complexId}
      officetel={officetel}
      onRetry={() => {
        landPriceLoader.reset();
        setAttempt((n) => n + 1);
      }}
    />
  );
}

function LandPriceLoaded({ complexId, officetel, onRetry }: { complexId: string; officetel: boolean; onRetry: () => void }) {
  const state = landPriceLoader.useData();
  if (state.status === 'loading')
    return (
      <p className="text-ink-muted" role="status" data-testid="land-price-loading">
        {/* P60: 불러오는 동안의 글도 쉬운 설명 첫 등장 규칙(P29 E) — 느린 기기에서만 이 상태가 검사에 걸리던 흔들림 */}
        <TermText text={C.loading} />
      </p>
    );
  if (state.status === 'error')
    return (
      <div className="space-y-1" data-testid="land-price-error">
        <p className="text-ink-muted" role="status">
          {C.loadFail}
        </p>
        <button type="button" className="rounded-control border border-border px-2 py-0.5 text-xs" onClick={onRetry} data-testid="land-price-retry">
          {C.retry}
        </button>
      </div>
    );
  const file = state.data;
  const v = landPriceViewOf(file, complexId);
  return (
    <div className="space-y-2" data-testid="land-price-body" data-status={v.status}>
      {v.status !== 'ok' || !v.latest ? (
        <p className="text-ink-muted" data-testid="land-price-empty">
          <span className="font-semibold">{C.noData}</span> · {v.status === 'no_rep' ? C.noRepLine : C.noDataLine}
        </p>
      ) : (
        <>
          <p data-testid="land-price-latest">
            <span className="text-ink-muted">{C.latest} </span>
            <span className="font-semibold text-ink" data-role="name">
              {wonPerM2(v.latest.price_per_m2)}
            </span>
            <span className="text-ink-muted" data-role="name">
              {' '}
              ({baseDateText(v.latest.base_date)})
            </span>
          </p>
          {endedEarlyText(v, file.source.year_to) && (
            <p className="text-xs text-ink-muted" data-testid="land-price-ended">
              {endedEarlyText(v, file.source.year_to)}
            </p>
          )}
          {v.points.length > 1 && <LandPriceChart points={v.points} />}
          <LandPriceTable points={v.points} />
        </>
      )}
      <p className="text-xs text-ink-muted" data-testid="land-price-fixed">
        <TermText text={C.fixed} />
      </p>
      {!officetel && v.status === 'ok' && <p className="text-xs text-ink-muted">{C.wholeLand}</p>}
      {v.parcelCount > 1 && (
        <p className="text-xs text-ink-muted" data-testid="land-price-multi">
          {C.multi}
        </p>
      )}
      <p className="text-xs text-ink-muted" data-testid="land-price-source">
        <span data-role="name" data-proper-noun="">
          {landPriceSourceLine(file.source)}
        </span>{' '}
        <a className="underline" href={file.source.page_url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" data-testid="land-price-source-link">
          원문 보기 ↗
        </a>
      </p>
    </div>
  );
}

/** 연도별 선 그래프(가로 연도, 세로 원/㎡). 값 글은 표에 있어 그래프 안에는 글자를 쓰지 않고(P28 SVG 글자 규칙), 처음·끝 연도만 아래 줄에 */
export function LandPriceChart({ points }: { points: readonly LandPricePoint[] }) {
  const { width: W, height: H, pad } = G;
  const y0 = points[0]!.year;
  const y1 = points[points.length - 1]!.year;
  const vs = points.map((p) => p.price_per_m2);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const x = (year: number) => pad.left + ((year - y0) / Math.max(1, y1 - y0)) * (W - pad.left - pad.right);
  const y = (v: number) => pad.top + (hi === lo ? 0.5 : 1 - (v - lo) / (hi - lo)) * (H - pad.top - pad.bottom);
  // 빠진 해가 있으면 선을 끊는다(이어 그리지 않음)
  const segs: LandPricePoint[][] = [];
  for (const p of points) {
    const last = segs[segs.length - 1];
    if (last && last[last.length - 1]!.year === p.year - 1) last.push(p);
    else segs.push([p]);
  }
  return (
    <figure className="m-0" data-testid="land-price-chart">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full text-ink" role="img" aria-label={C.chartLabel}>
        <line x1={pad.left} x2={W - pad.right} y1={H - pad.bottom} y2={H - pad.bottom} stroke="currentColor" strokeOpacity={0.35} strokeWidth={1} />
        {segs.map((s) => (
          <polyline key={s[0]!.year} fill="none" stroke="currentColor" strokeWidth={2} points={s.map((p) => `${x(p.year)},${y(p.price_per_m2)}`).join(' ')} />
        ))}
        {points.map((p) => (
          <circle key={p.year} cx={x(p.year)} cy={y(p.price_per_m2)} r={2.5} fill="currentColor">
            <title>{`${p.year}년 ${wonPerM2(p.price_per_m2)}`}</title>
          </circle>
        ))}
      </svg>
      <figcaption className="flex justify-between text-xs text-ink-muted" data-role="name">
        <span>{y0}</span>
        <span>{y1}</span>
      </figcaption>
    </figure>
  );
}

/** 같은 값의 표(최근 연도부터). 전년 대비는 숫자만 */
export function LandPriceTable({ points }: { points: readonly LandPricePoint[] }) {
  const rows = points.map((p, i) => ({ p, pct: changePct(points[i - 1], p) })).reverse();
  return (
    <div className="max-h-56 overflow-auto rounded-control border border-border" tabIndex={0} role="region" aria-label={C.table} data-testid="land-price-table">
      <table className="w-full text-xs">
        <caption className="sr-only">{C.table}</caption>
        <thead>
          <tr className="text-ink-muted">
            <th scope="col" className="px-2 py-1 text-left font-normal">
              {C.colYear}
            </th>
            <th scope="col" className="px-2 py-1 text-right font-normal">
              {C.colPrice}
            </th>
            <th scope="col" className="px-2 py-1 text-right font-normal">
              {C.colChange}
            </th>
          </tr>
        </thead>
        <tbody data-role="name">
          {rows.map(({ p, pct }) => (
            <tr key={p.year} data-testid="land-price-row">
              <td className="px-2 py-0.5">{p.base_date.endsWith('-01-01') ? p.year : `${p.year} (${baseDateText(p.base_date)})`}</td>
              <td className="px-2 py-0.5 text-right tabular-nums">{p.price_per_m2.toLocaleString('ko-KR')}</td>
              <td className="px-2 py-0.5 text-right tabular-nums">{changeText(pct)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
