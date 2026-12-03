/**
 * P43 C 대시보드 왼쪽 '관심' 탭(동별 다음). 관심 단지(코드 이름 favorites, P14 저장 형식 그대로)를 모아 본다.
 * - 비었을 때: 두 줄 안내만(단추 없음).
 * - 있을 때: StatTile 3(관심 단지 · 조건에 맞아요 · 확인이 필요해요 — 숫자는 lib/fitStore selectComplexFitMap 그대로, 새 계산 없음)
 *   + 정렬 [담은 순 | 가나다] + 목록(ListRow: 이름 · 동 · 신호등 점 · 한 줄). 목록은 데이터라 7항목 한도에서 뺀다(동 목록과 같은 규칙, D51).
 * - 줄 누르기 = 지도가 그 단지로(다른 동 범위면 그 동으로) + 인스펙터 흐름 카드. 줄 끝 [⋯] → 관심에서 빼기(10초 되돌리기).
 * - 지금 조건으로 빨강·회색이어도 목록에서 빼지 않는다(색만 바뀜). 자료에서 사라진 단지는 "자료에서 찾을 수 없어요" + [빼기]만.
 * 점수·순위·추천 없음. 관심 단지는 이 브라우저에만 있다(요청·링크로 나가지 않음).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import StatTile from '../../components/dash/StatTile';
import ListRow from '../../components/dash/ListRow';
import { useAnalysisStore } from '../../store/analysis';
import { restoreFavoriteIn, type Favorite } from '../../store/favorites';
import { useFitStore, selectComplexFitMap } from '../../lib/fitStore';
import { fitStyle } from '../../lib/fitView';
import { FIT_TEXT } from '../../engine/fit';
import { useAppLayer, selectionFor } from '../map/state/appLayer';
import { useMapStore } from '../map/state/useMapStore';
import { useInterestData } from './useInterestData';
import { openInterest } from './interestNav';
import { INTEREST_COPY, INTEREST_SORT_LABEL, interestRowLine, sortInterest, type InterestSort } from '../../lib/interestCopy';

const UNDO_MS = 10_000;

function RowMenu({ name, onRemove }: { name: string; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  return (
    <span ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-label={INTEREST_COPY.menu(name)}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
        className="inline-flex h-7 w-7 items-center justify-center rounded-control text-ink-muted hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-indigo"
        data-testid="interest-menu"
      >
        <MoreHorizontal size={14} aria-hidden="true" />
      </button>
      {open && (
        <span role="menu" className="absolute right-0 top-full z-20 mt-1 whitespace-nowrap rounded-control border border-border bg-white p-1 shadow-md">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onRemove();
            }}
            className="block rounded-control px-2 py-1 text-left text-xs hover:bg-surface"
            data-testid="interest-remove"
          >
            {INTEREST_COPY.remove}
          </button>
        </span>
      )}
    </span>
  );
}

export default function InterestTab() {
  const favorites = useAnalysisStore((s) => s.favorites);
  const callLogs = useAnalysisStore((s) => s.callLogs);
  const askedMap = useAnalysisStore((s) => s.interestAsked);
  const points = useAppLayer((s) => s.points);
  const noLocation = useAppLayer((s) => s.noLocation);
  const fitMap = useFitStore(selectComplexFitMap);
  const selected = useMapStore((s) => s.selected);
  const d = useInterestData();
  const [sort, setSort] = useState<InterestSort>('added');
  const [undo, setUndo] = useState<Favorite | null>(null);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [undo]);

  const complexFavs = useMemo(() => favorites.filter((f) => f.kind !== 'parcel'), [favorites]);
  const parcelN = favorites.length - complexFavs.length;

  const rows = useMemo(() => {
    const pointById = new Map(points.map((p) => [p.complexId, p]));
    const noLocIds = new Set(noLocation.map((n) => n.complexId));
    const list = complexFavs.map((fav) => {
      const place = d.placeByKey.get(fav.key);
      const point = pointById.get(fav.id);
      const name = point?.name ?? (place && place.name !== fav.id ? place.name : null);
      // 자료 갱신으로 단지가 사라짐: 지도에도 위치 없는 목록에도 장소 자료에도 이름이 없음(자료를 다 받은 뒤에만 판정)
      const missing = d.ready && !point && !noLocIds.has(fav.id) && !name;
      return { fav, name, point, place, missing };
    });
    return sortInterest(list, sort);
  }, [complexFavs, points, noLocation, d.placeByKey, d.ready, sort]);

  const remove = (fav: Favorite) => {
    useAnalysisStore.getState().removeFavorite(fav.key);
    setUndo(fav);
  };
  const restore = () => {
    if (!undo) return;
    useAnalysisStore.setState((s) => ({ favorites: restoreFavoriteIn(s.favorites, undo) }));
    setUndo(null);
  };

  const undoBar = undo && (
    <p role="status" className="flex items-center gap-2 rounded-control bg-white/70 px-2 py-1 text-xs" data-testid="interest-undo">
      <span className="flex-1">{INTEREST_COPY.removed}</span>
      <button type="button" onClick={restore} className="font-semibold text-brand-indigo hover:underline" data-testid="interest-undo-btn">
        {INTEREST_COPY.undo}
      </button>
    </p>
  );

  if (complexFavs.length === 0)
    return (
      <div className="space-y-2" data-testid="interest-tab" data-state="empty" data-text-budget="interest-tab">
        <div className="space-y-1 text-xs text-ink-sub" data-testid="interest-empty">
          <p>{INTEREST_COPY.empty1}</p>
          <p>{INTEREST_COPY.empty2}</p>
        </div>
        {undoBar}
      </div>
    );

  let green = 0;
  let blue = 0;
  let yellow = 0;
  for (const f of complexFavs) {
    const st = fitMap[f.id]?.status;
    if (st === 'green') green += 1;
    else if (st === 'blue') blue += 1;
    else if (st === 'yellow') yellow += 1;
  }

  return (
    <div className="space-y-2" data-testid="interest-tab" data-state="list" data-text-budget="interest-tab">
      <div className="grid grid-cols-3 gap-1.5" data-testid="interest-tiles">
        <StatTile label={INTEREST_COPY.tileTotal} value={complexFavs.length} testId="interest-tile-total" />
        <StatTile
          label={INTEREST_COPY.tileMatch}
          value={green + blue}
          sub={blue > 0 ? <span data-testid="interest-tile-green-loan">{INTEREST_COPY.tileMatchLoan(blue)}</span> : undefined}
          testId="interest-tile-green"
        />
        <StatTile label={FIT_TEXT.yellow} value={yellow} testId="interest-tile-yellow" />
      </div>
      <div role="group" aria-label={INTEREST_COPY.sortGroup} className="flex gap-1 text-xs" data-testid="interest-sort">
        {(['added', 'name'] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={sort === k}
            onClick={() => setSort(k)}
            className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 ${sort === k ? 'border-brand-indigo bg-brand-indigo/10 font-semibold' : 'border-border'}`}
            data-testid={`interest-sort-${k}`}
          >
            {INTEREST_SORT_LABEL[k]}
          </button>
        ))}
      </div>
      {undoBar}
      <ul className="space-y-0.5" aria-label={INTEREST_COPY.listLabel} data-testid="interest-list">
        {rows.map(({ fav, name, point, place, missing }) => {
          const status = fitMap[fav.id]?.status;
          const sel = point ? selectionFor(point) : null;
          const current = !!selected && !!sel && selected.kind === sel.kind && selected.id === sel.id;
          if (missing)
            return (
              <li key={fav.key} className="flex items-center gap-1" data-testid="interest-row" data-id={fav.id} data-missing="1">
                <div className="min-w-0 flex-1">
                  <ListRow title={fav.id} sub={INTEREST_COPY.missing} />
                </div>
                <button
                  type="button"
                  onClick={() => remove(fav)}
                  className="shrink-0 whitespace-nowrap rounded-control border border-border px-2 py-0.5 text-xs hover:bg-white"
                  data-testid="interest-missing-remove"
                >
                  {INTEREST_COPY.missingRemove}
                </button>
              </li>
            );
          const logs = callLogs.filter((l) => l.complexKey === fav.key);
          const agents = d.agentsByKey.get(fav.key);
          const line = interestRowLine({
            logs,
            asked: askedMap[fav.key]?.length ?? 0,
            agents: agents ? agents.counts.in_complex + agents.counts.same_dong : null,
          });
          const dong = place?.dongName ?? null;
          const sub = [dong, point ? null : INTEREST_COPY.noLocation, line].filter(Boolean).join(' · ');
          return (
            <li key={fav.key} className="flex items-center gap-1" data-testid="interest-row" data-id={fav.id} data-status={status ?? ''}>
              <div className="min-w-0 flex-1">
                <ListRow
                  title={name ?? fav.id}
                  sub={sub || undefined}
                  dotColor={status ? fitStyle(status).fill : undefined}
                  onSelect={point ? () => openInterest(fav.id) : undefined}
                  expandable={!!point}
                  current={current}
                  testId={`interest-open-${fav.id}`}
                />
              </div>
              <RowMenu name={name ?? fav.id} onRemove={() => remove(fav)} />
            </li>
          );
        })}
      </ul>
      {parcelN > 0 && (
        <p className="text-xs text-ink-muted" data-testid="interest-parcels">
          {INTEREST_COPY.parcels(parcelN)}
        </p>
      )}
    </div>
  );
}
