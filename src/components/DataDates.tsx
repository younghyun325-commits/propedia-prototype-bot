/**
 * P11 C-3 사이드바 데이터 기준일(추정 시세 기준월·금리 기준월·고시 빌드일·P13 지도 데이터) + 60일 넘으면 경고.
 * P18 A: 데이터 로더(zod 스키마)를 써서 첫 화면 JS에서 빼고 따로 받는다(lazyScreens DataDatesLazy).
 */
import { useState } from 'react';
import { useRates } from '../data/loadRates';
import { gangnamLoaders } from '../data/loadGangnam';
import { STALE_TEXT, dataDates } from '../lib/dataDates';
import { mapLoaders } from '../data/mapData';
import { todaySeoul } from '../lib/depositNotes';
import { IconShield } from './Icons';

/** P11 C-3 데이터 기준일(추정 시세 기준월·금리 기준월·고시 빌드일·P13 지도 데이터) + 60일 넘으면 경고 */
export default function DataDates() {
  const rates = useRates();
  const index = gangnamLoaders.index.useData();
  const gosi = gangnamLoaders.gosi.useData();
  // P15 A-3 요약 파일만(SNAPSHOT.json은 /dev/map-status만)
  const snap = mapLoaders.snapshotSummary.useData();
  const [today] = useState(() => todaySeoul());
  const ratesLast =
    rates.data?.series
      .map((s) => s.latest.month)
      .filter((m): m is string => !!m)
      .sort()
      .at(-1) ?? null;
  const dates = dataDates(
    {
      estimatesBaseMonth: index.data?.base_month ?? null,
      ratesLastMonth: ratesLast,
      gosiGeneratedAt: gosi.data?.generated_at ?? null,
      mapSnapshot: snap.data ? { asOf: snap.data.as_of, commitShort: snap.data.origin_commit.slice(0, 7) } : null,
    },
    today,
  );
  const stale = dates.some((d) => d.stale);
  return (
    <div
      className="rounded-card border border-border bg-white px-3.5 py-3"
      data-testid="data-dates"
    >
      <p className="flex items-center gap-1.5 text-sm font-medium text-ink">
        <IconShield width={16} height={16} className="text-primary" />
        데이터 기준일
      </p>
      {dates.length === 0 ? (
        <p className="mt-1 text-xs text-ink-muted">불러오는 중</p>
      ) : (
        <ul className="mt-1 space-y-0.5 text-xs text-ink-muted">
          {dates.map((d) => (
            <li key={d.key} data-stale={d.stale || undefined}>
              {d.label} {d.shown}
            </li>
          ))}
        </ul>
      )}
      {stale && (
        <p className="mt-1 text-xs font-medium text-warn-text" data-testid="data-stale">
          {STALE_TEXT}
        </p>
      )}
    </div>
  );
}

