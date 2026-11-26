/**
 * P55 조건 패널 목적 칩 바로 아래: "목적별 유형" 묶음(D186 — 목적이 위쪽에 보일 칩만 정하고 켜지 않음) + 접힌 "왜 다른가요?" + 경매 안내 카드(D188)
 * + 접힌 "더 보기"(나머지 유형 칩, 켜진 칩이 있으면 "켜진 조건 n개"). 칩 = P47 선호 조건과 같은 조건 칸(pref.{id}, '꼭') — 켜면 신호등·충족률이 바로 바뀐다.
 * 칩 옆 "N곳"은 다른 조건을 뺀 그 유형 단지 수(순위가 아님, 정렬하지 않음). 0곳이면 흐린 모양으로 두고 누르면 사실 한 줄(D187).
 */
import { useMemo, useState } from 'react';
import { useAnalysisStore } from '../../store/analysis';
import { setCondition, useConditionProfile } from '../../lib/conditionProfileStore';
import { TYPE_LENS_COPY as C, lensChipAria } from '../../lib/typeLensCopy';
import { PREFERENCES } from '../../config/preferences';
import { TYPE_LENS_IDS, type TypeLensId } from '../../engine/typeLens';
import { PURPOSE_LENS_GROUPS, lensComplexesOf, lensCountsOf } from '../../domain/typeLensData';
import { useTypeLensData } from '../../lib/typeLensStore';
import { gangnamLoaders } from '../../data/loadGangnam';
import { regulationsLoader } from '../../data/loadRegulations';
import { typeLensesLoader } from '../../data/loadTypeLenses';
import { COURT_AUCTION_URL } from '../../data/typeLenses';
import { UNVERIFIED_BADGE } from '../../lib/regulationText';
import { todaySeoul } from '../../lib/depositNotes';

const labelOf = (id: TypeLensId) => PREFERENCES.find((p) => p.id === id)?.label ?? id;
const keyOf = (id: TypeLensId) => `pref.${id}`;

/** 켜진 유형 칩 id */
function useOnLenses(): Set<TypeLensId> {
  const profile = useConditionProfile();
  return useMemo(() => new Set(TYPE_LENS_IDS.filter((id) => (profile.fields[keyOf(id)]?.value as { selected?: boolean } | null)?.selected === true)), [profile]);
}

/** 칩 개수(다른 조건 없이). 자료가 다 오기 전이면 null */
function useLensCounts(): Record<TypeLensId, number> | null {
  const cx = gangnamLoaders.complexes.useData(true);
  const oc = gangnamLoaders.officetelComplexes.useData(true);
  const regs = regulationsLoader.useData(true);
  const lens = useTypeLensData(true);
  return useMemo(() => {
    if (!cx.data || oc.status === 'loading' || regs.status === 'loading' || !lens.settled) return null;
    const c = lensCountsOf(lensComplexesOf({ complexes: cx.data, officetels: oc.data ?? null, regulations: regs.data ?? null, today: todaySeoul() }), lens.data);
    return Object.fromEntries(TYPE_LENS_IDS.map((id) => [id, c[id].pass])) as Record<TypeLensId, number>;
  }, [cx.data, oc.status, oc.data, regs.status, regs.data, lens.settled, lens.data]);
}

function LensChip({ id, on, n, onZero }: { id: TypeLensId; on: boolean; n: number | null; onZero: () => void }) {
  const zero = n === 0;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-disabled={zero && !on ? true : undefined}
      aria-label={lensChipAria(labelOf(id), n, on)}
      onClick={() => (zero && !on ? onZero() : setCondition(keyOf(id), { selected: !on, level: 'must' }, 'user', 'panel'))}
      className={`shrink-0 whitespace-nowrap rounded-chip border px-3 py-1 text-sm ${on ? 'border-brand-indigo bg-brand-indigo text-white' : zero ? 'border-border text-ink-muted opacity-60' : 'border-border text-ink hover:bg-surface'}`}
      data-testid={`lens-chip-${id}`}
      data-zero={zero ? '1' : '0'}
    >
      {labelOf(id)}
      {n !== null && (
        <span className="ml-1 text-xs" data-role="name" data-testid={`lens-count-${id}`}>
          {C.count(n)}
        </span>
      )}
    </button>
  );
}

function Why({ ids }: { ids: readonly TypeLensId[] }) {
  const [open, setOpen] = useState(false);
  const texts = typeLensesLoader.useData(open);
  return (
    <div data-testid="lens-why">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="text-xs text-brand-indigo hover:underline" data-testid="lens-why-toggle">
        {C.why}
      </button>
      {open && (
        <ul className="mt-1 space-y-1" data-testid="lens-why-list">
          {ids.map((id) => {
            const e = texts.data?.lenses.find((l) => l.id === id);
            const src = e?.sources[0] ?? null;
            return (
              <li key={id} className="rounded-control bg-surface p-2 text-xs text-ink" data-testid={`lens-why-${id}`}>
                <p className="font-semibold" data-role="name">
                  {labelOf(id)}
                  {e && !e.verified && <span className="ml-1 rounded-chip bg-warn-bg px-1 font-normal text-warn-text">{UNVERIFIED_BADGE}</span>}
                </p>
                {e && <p>{e.text}</p>}
                {src ? (
                  <a href={src.url} target="_blank" rel="noopener noreferrer" className="text-brand-indigo hover:underline" title={src.title} data-testid={`lens-why-source-${id}`}>
                    {C.openSource}
                  </a>
                ) : (
                  <span className="text-ink-muted">{C.noSource}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** D188 경매 안내 카드(접힘). 링크는 주소만, 새 탭, 지도·판정에 영향 없음 */
export function AuctionCard() {
  const [open, setOpen] = useState(false);
  const texts = typeLensesLoader.useData(open);
  const e = texts.data?.lenses.find((l) => l.id === 'auction_card');
  return (
    <div className="rounded-control border border-border p-2" data-testid="auction-card">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="w-full text-left text-sm font-semibold text-ink" data-testid="auction-card-toggle">
        {C.auctionTitle}
        <span className="ml-1 rounded-chip bg-warn-bg px-1 text-xs font-normal text-warn-text">{UNVERIFIED_BADGE}</span>
      </button>
      {open && (
        <div className="mt-1 space-y-2 text-xs text-ink" data-testid="auction-card-body">
          <p data-testid="auction-card-text">{e?.text ?? ''}</p>
          <a href={COURT_AUCTION_URL} target="_blank" rel="noopener noreferrer" className="inline-block rounded-control border border-border px-2 py-1 text-brand-indigo hover:bg-surface" data-testid="auction-card-link">
            {C.auctionButton}
          </a>
        </div>
      )}
    </div>
  );
}

export default function TypeLensSection() {
  const purpose = useAnalysisStore((s) => s.purpose);
  const on = useOnLenses();
  const counts = useLensCounts();
  const [zeroMsg, setZeroMsg] = useState<TypeLensId | null>(null);
  const [more, setMore] = useState(false);
  const top = PURPOSE_LENS_GROUPS[purpose] ?? [];
  const rest = TYPE_LENS_IDS.filter((id) => !top.includes(id));
  const hiddenOn = rest.filter((id) => on.has(id)).length;
  const withAuction = purpose === 'remote_investor' || purpose === 'move_up';
  const chip = (id: TypeLensId) => <LensChip key={id} id={id} on={on.has(id)} n={counts ? counts[id] : null} onZero={() => setZeroMsg(id)} />;
  const zeroLine = (ids: readonly TypeLensId[]) =>
    zeroMsg && ids.includes(zeroMsg) ? (
      <p className="text-xs text-ink-muted" role="status" data-testid="lens-zero-msg">
        {C.zero}
      </p>
    ) : null;
  return (
    <div className="mt-2 space-y-2" data-testid="type-lens-section" data-purpose={purpose}>
      {top.length > 0 && (
        <div className="space-y-1" data-testid="lens-group">
          <p className="text-xs font-semibold text-ink" data-testid="lens-group-title">
            {C.groupTitle(purpose)}
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={C.groupTitle(purpose)} data-testid="lens-group-chips">
            {top.map(chip)}
          </div>
          {zeroLine(top)}
          <Why ids={top} />
        </div>
      )}
      {withAuction && <AuctionCard />}
      {rest.length > 0 && (
        <div data-testid="lens-more">
          <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className="text-xs text-brand-indigo hover:underline" data-testid="lens-more-toggle">
            {C.more}
            {hiddenOn > 0 && (
              <span className="ml-1 text-ink" data-testid="lens-more-on">
                · {C.onCount(hiddenOn)}
              </span>
            )}
          </button>
          {more && (
            <div className="mt-1 space-y-1" data-testid="lens-more-body">
              <p className="text-xs text-ink-muted">{C.moreTitle}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label={C.moreTitle} data-testid="lens-more-chips">
                {rest.map(chip)}
              </div>
              {zeroLine(rest)}
              <Why ids={rest} />
              {!withAuction && <AuctionCard />}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
