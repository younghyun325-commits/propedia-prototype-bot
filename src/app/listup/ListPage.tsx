/**
 * A05 `/list` 조건 충족 순 리스트(docs/pivot/LISTUP_SCREEN.md). 계산은 A04 엔진 listupRun 그대로 — 점수·순위·번호 없이 기준 문장(sortSentence)을 보여 준다.
 * 위 → 아래: (셸 '내 조건' 칩) · 유형 탭 · 정렬 문장 · 같을 때 나누는 기준 · 더 볼 조건 칩 · 요약 줄 · 묶음 1 "예산 안에서 맞는 단지" · 묶음 2 "가격 자료가 없는 단지"(접힘).
 * 보기 설정(탭·보조 기준·켠 조건·펼친 묶음·더 보기 수·빠진 단지 보기)은 주소 쿼리에만(listView LIST_QUERY_KEYS) — 개인 조건 값은 넣지 않는다.
 * 지도·MapLibre·대시보드 상태를 불러오지 않는다.
 */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { revertIntakeTo } from '../../lib/intakeStore';
import { Link, useNavigationType, useSearchParams } from 'react-router-dom';
import { regulationById } from '../../data/regulations';
import type { ListupConditionDef, ListupCondId, ListupItem, ListupResult, SecondaryKey } from '../../engine/listup/types';
import { APP_PATHS, PAGE_TITLES } from '../copy';
import ComplexCard from './ComplexCard';
import { defaultTab, type ListTab } from './defaultTab';
import { LIST_COPY as C } from './listCopy';
import { condAsOfOf, listQueryString, parseListQuery, shownCount, TOGGLEABLE, type ListQuery } from './listView';
import { confirmCounts, useListupResult, useListupView } from './useListup';
import CheckCart from './CheckCart';

// A07b B-3: 처음 화면에 필요 없는 부품은 늦게 불러온다(빠진 단지 보기를 열 때 · 완화 제안이 필요할 때). 받는 동안 같은 높이 자리 표시
const ExcludedTab = lazy(() => import('./ExcludedTab'));
const RelaxPanel = lazy(() => import('./RelaxPanel'));
import { useCheckToggle } from './useCheckCart';
import type { TestEventName } from '../../shared/testEvents';
/** A13d-3a 기록 조각은 늦게 받는다(정적 import면 첫 화면 묶음의 미리 받기 목록에 이름이 늘어남 — `/` 변화 0) */
const testEvent = (n: TestEventName) => void import('../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});
import type { ListupData, ListupMoney } from '../../engine/listup/types';

const SCROLL_KEY = 'propedia-list-scroll';
const SECONDARY_ORDER: readonly SecondaryKey[] = ['commute', 'price_margin', 'households', 'newish'];

function Title() {
  return (
    <h1 className="text-xl font-bold" data-testid="page-title">
      {PAGE_TITLES.list}
    </h1>
  );
}

function Skeleton() {
  return (
    <div className="space-y-3" aria-busy="true" data-testid="list-loading">
      <p className="sr-only">{C.loading}</p>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-40 rounded-card border border-border bg-surface motion-safe:animate-pulse" />
      ))}
    </div>
  );
}


function CardList({
  items,
  more,
  onMore,
  render,
  testId,
}: {
  items: readonly ListupItem[];
  more: number;
  onMore: () => void;
  render: (x: ListupItem) => React.ReactNode;
  testId: string;
}) {
  const n = shownCount(more);
  const left = items.length - n;
  return (
    <div className="space-y-3" data-testid={testId}>
      <div className="grid gap-3 lg:grid-cols-2">{items.slice(0, n).map(render)}</div>
      {left > 0 && (
        <button type="button" onClick={onMore} className="inline-flex min-h-11 w-full items-center justify-center rounded-control border border-border text-sm font-medium" data-testid={`${testId}-more`}>
          {C.more(left)}
        </button>
      )}
    </div>
  );
}

export default function ListPage() {
  const { fields, load, retry, money } = useListupView();
  const [sp, setSp] = useSearchParams();
  const q = useMemo(() => parseListQuery(sp), [sp]);
  const setQ = useCallback(
    (patch: Partial<ListQuery>, push = false) => setSp(new URLSearchParams(listQueryString({ ...parseListQuery(sp), ...patch }).slice(1)), { replace: !push }),
    [sp, setSp],
  );
  const counts = useMemo(() => confirmCounts(fields), [fields]);
  const data = load.status === 'ready' ? load.data : null;
  // 탭(유형) — 완화 제안을 이 탭 기준으로 센다(A06-0 A-3). ListBody도 같은 규칙(defaultTab)
  const dt0 = defaultTab(fields);
  const tab0: ListTab = q.type && q.type !== dt0.hidden ? q.type : dt0.tab;
  const result = useListupResult(fields, money, counts.confirmed ? data : null, q.by, q.on, tab0);
  const navType = useNavigationType();
  const restored = useRef(false);
  useEffect(() => testEvent('list_open'), []);

  // 뒤로 오면 같은 스크롤 위치(보기 설정이 같은 주소일 때만)
  useEffect(() => {
    if (!result || restored.current) return;
    restored.current = true;
    if (navType !== 'POP') return;
    try {
      const raw = sessionStorage.getItem(SCROLL_KEY);
      const saved = raw ? (JSON.parse(raw) as { search: string; y: number }) : null;
      if (saved && saved.search === listQueryString(q)) requestAnimationFrame(() => window.scrollTo(0, saved.y));
    } catch {
      /* 저장소를 못 쓰면 처음부터 */
    }
  }, [result, navType, q]);
  useEffect(() => {
    const save = () => {
      try {
        sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ search: listQueryString(parseListQuery(new URLSearchParams(window.location.search))), y: window.scrollY }));
      } catch {
        /* 저장소를 못 쓰면 저장하지 않음 */
      }
    };
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, []);

  if (!counts.confirmed)
    return (
      <section className="space-y-4" data-testid="list-empty">
        <Title />
        <div data-testid="list-ready" className="space-y-4">
          <p className="text-lg font-semibold" data-testid="list-empty-title">
            {C.emptyTitle}
          </p>
          <p className="text-sm text-ink-sub">{C.emptyLead}</p>
          <div className="flex flex-wrap gap-2">
            <Link to={APP_PATHS.start} className="inline-flex min-h-11 items-center rounded-control bg-primary px-4 text-sm font-semibold text-white" data-testid="list-empty-start">
              {C.emptyStart}
            </Link>
            <Link to={APP_PATHS.import} className="inline-flex min-h-11 items-center rounded-control border border-border px-4 text-sm font-semibold" data-testid="list-empty-import">
              {C.emptyImport}
            </Link>
          </div>
          {counts.unconfirmed > 0 && (
            <p className="text-sm" data-testid="list-empty-unconfirmed">
              {C.unconfirmedOnly(counts.unconfirmed)} ·{' '}
              <Link to={APP_PATHS.profile} className="inline-flex min-h-11 items-center font-medium text-primary-ink underline">
                {C.goConfirm}
              </Link>
            </p>
          )}
        </div>
      </section>
    );

  if (load.status === 'error')
    return (
      <section className="space-y-3" data-testid="list-error">
        <Title />
        <p role="alert" className="text-sm">
          {C.loadFail}
        </p>
        <button type="button" onClick={retry} className="inline-flex min-h-11 items-center rounded-control border border-border px-4 text-sm font-medium" data-testid="list-retry">
          {C.retry}
        </button>
      </section>
    );

  if (!result || !data)
    return (
      <section className="space-y-3">
        <Title />
        <Skeleton />
      </section>
    );

  return <ListBody result={result} data={data} q={q} setQ={setQ} fields={fields} money={money ?? null} />;
}

function ListBody({
  result,
  data,
  q,
  setQ,
  fields,
  money,
}: {
  result: ListupResult;
  data: ListupData;
  q: ListQuery;
  setQ: (patch: Partial<ListQuery>, push?: boolean) => void;
  fields: ReturnType<typeof useListupView>['fields'];
  money: ListupMoney | null;
}) {
  const dt = defaultTab(fields);
  const tab: ListTab = q.type && q.type !== dt.hidden ? q.type : dt.tab;
  const defs = useMemo(() => new Map<ListupCondId, ListupConditionDef>(data.conditions.conditions.map((c) => [c.id, c])), [data]);
  const rows = useMemo(() => new Map(data.master.complexes.map((r) => [r.cx_id, r])), [data]);
  const condAsOf = useMemo(() => condAsOfOf(data), [data]);
  const landPermit = regulationById(data.regulations, 'land-permit-seoul-apt');
  const use = fields.use?.confirmed ? (fields.use.value as string) : null;
  const ofTab = (t: ListTab) => result.items.filter((x) => x.type === t);
  const items = ofTab(tab);
  const excluded = result.excluded.filter((x) => x.type === tab);
  const ignored = result.ignoredProfile.filter((x) => x.reason === 'unconfirmed').length;
  const commuteReady = !result.sortNote && result.items.some((x) => x.conds.some((c) => c.id === 'commute' && c.state !== 'unknown'));
  const known = items.filter((x) => x.priceGroup === 'known_fit');
  const unknown = items.filter((x) => x.priceGroup === 'unknown_only');
  const noBudget = items.filter((x) => x.priceGroup === 'no_budget');
  const sentence = result.sortNote ? result.sortSentence.replace(result.sortNote, '').trim() : result.sortSentence;
  const { isChecked, toggle, notice } = useCheckToggle();
  // A06-2 설명 문장의 통근 목적지(확인된 값 + 목적지 파일 이름)
  const hubId = fields.commute?.confirmed && fields.commute.value && 'hubId' in fields.commute.value ? fields.commute.value.hubId : null;
  const hubName = hubId ? data.commute[hubId]?.hub_name : undefined;
  const hub = hubId && hubName ? { id: hubId, name: hubName } : null;
  // 완화 제안을 적용한 뒤 "조건을 바꿨어요 · 되돌리기"(되돌리기 = profileHistory 직전 값)
  const [relaxed, setRelaxed] = useState(false);
  const card = (x: ListupItem) => (
    <ComplexCard
      key={x.cx_id}
      item={x}
      row={rows.get(x.cx_id)}
      defs={defs}
      money={money}
      use={use}
      condAsOf={condAsOf}
      landPermit={landPermit}
      checked={isChecked(x.cx_id)}
      onCheck={toggle}
      fields={fields}
      today={data.master.built_at}
      hub={hub}
    />
  );
  const tabName = (t: ListTab) => (t === 'apt' ? C.tabApt : C.tabOfficetel);
  const tabs: ListTab[] = (['apt', 'officetel'] as const).filter((t) => t !== dt.hidden);
  // A06-0 A-3: 다른 탭이 보일 때만 그 탭의 '예산 안에서 맞는 단지' 수
  const otherT = tabs.find((t) => t !== tab);
  const otherTab = otherT ? { name: tabName(otherT), count: ofTab(otherT).filter((x) => x.priceGroup === 'known_fit').length } : null;

  if (q.view === 'excluded')
    return (
      <section className="space-y-4" data-testid="list-page">
        <Title />
        <div data-testid="list-ready">
          <Suspense fallback={<div className="h-64 rounded-card bg-surface" aria-busy="true" data-testid="list-excluded-loading" />}>
            <ExcludedTab
              result={result}
              tab={tab}
              rows={rows}
              q={q}
              setQ={setQ}
              landPermit={landPermit}
              money={money}
              area={fields.area_m2?.confirmed ? fields.area_m2.value : null}
              conditions={data.conditions.conditions}
              today={data.master.built_at}
            />
          </Suspense>
        </div>
      </section>
    );

  return (
    <section className="space-y-4 pb-24" data-testid="list-page">
      <Title />
      <div data-testid="list-ready" className="space-y-4">
        {relaxed && (
          <p role="status" className="flex flex-wrap items-center gap-2 rounded bg-primary-soft px-3 py-1 text-sm" data-testid="relax-done">
            {C.relaxDone} ·
            <button
              type="button"
              onClick={() => {
                revertIntakeTo(0);
                setRelaxed(false);
              }}
              className="inline-flex min-h-11 items-center font-medium text-primary-ink underline"
              data-testid="relax-undo"
            >
              {C.relaxUndo}
            </button>
          </p>
        )}
        {ignored > 0 && (
          <p className="text-sm text-ink-sub" data-testid="list-ignored">
            {C.ignoredLine(ignored)} ·{' '}
            <Link to={APP_PATHS.profile} className="inline-flex min-h-11 items-center font-medium text-primary-ink underline">
              {C.confirmLink}
            </Link>
          </p>
        )}
        <div role="tablist" aria-label={C.tabsLabel} className="flex gap-1 border-b border-border" data-testid="list-tabs">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === tab}
              tabIndex={t === tab ? 0 : -1}
              onClick={() => {
                if (t !== tab) testEvent('list_tab');
                setQ({ type: t, more1: 0, more2: 0 });
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  const next = tabs[(tabs.indexOf(t) + 1) % tabs.length]!;
                  if (next !== tab) testEvent('list_tab');
                  setQ({ type: next, more1: 0, more2: 0 });
                }
              }}
              className={`inline-flex min-h-11 items-center px-3 text-sm ${t === tab ? 'border-b-2 border-primary font-semibold text-primary-ink' : 'text-ink-sub'}`}
              data-testid={`list-tab-${t}`}
            >
              {C.tabCount(tabName(t), ofTab(t).length)}
            </button>
          ))}
        </div>
        {dt.hidden && (
          <p className="text-xs text-ink-sub" data-testid="list-hidden-tab">
            {C.hiddenTab(tabName(dt.hidden))}
          </p>
        )}
        {dt.reason === 'single_household' && !q.type && (
          <p className="text-sm" data-testid="list-single-note">
            {C.singleHousehold} ·{' '}
            <button type="button" className="inline-flex min-h-11 items-center font-medium text-primary-ink underline" onClick={() => setQ({ type: 'apt' })}>
              {C.change}
            </button>
          </p>
        )}
        <div className="space-y-1">
          <p className="text-sm" data-testid="list-sort-sentence">
            {sentence}
          </p>
          {result.sortNote && (
            <p className="text-xs text-ink-sub" data-testid="list-sort-note">
              {result.sortNote}
            </p>
          )}
        </div>
        <fieldset className="space-y-1" data-testid="list-secondary">
          <legend className="text-xs text-ink-sub">{C.secondaryLabel}</legend>
          <div className="flex flex-wrap gap-1.5">
            {SECONDARY_ORDER.map((k) => {
              const disabled = k === 'commute' && !commuteReady;
              const on = (q.by ?? result.sortSpec.secondary) === k && !disabled;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={on}
                  disabled={disabled}
                  onClick={() => setQ({ by: k })}
                  className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${on ? 'border-primary-border bg-primary-soft text-primary-ink' : 'border-border'} disabled:text-ink-muted`}
                  data-testid={`list-by-${k}`}
                >
                  {C.secondary[k]}
                  {disabled ? ` · ${C.commuteNotReady}` : ''}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="space-y-1" data-testid="list-toggles">
          <legend className="text-xs text-ink-sub">{C.toggleLabel}</legend>
          <div className="flex flex-wrap gap-1.5">
            {TOGGLEABLE.map((id) => {
              const on = q.on.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setQ({ on: on ? q.on.filter((x) => x !== id) : [...q.on, id] })}
                  className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${on ? 'border-primary-border bg-primary-soft text-primary-ink' : 'border-border'}`}
                  data-testid={`list-on-${id}`}
                >
                  {defs.get(id)?.label ?? id}
                </button>
              );
            })}
            <button type="button" disabled title={C.feeTip} aria-describedby="list-fee-tip" className="inline-flex min-h-11 items-center rounded-full border border-dashed border-border px-3 text-sm text-ink-muted" data-testid="list-on-fee">
              {C.feeChip}
            </button>
            <span id="list-fee-tip" className="sr-only">
              {C.feeTip}
            </span>
          </div>
        </fieldset>
        <p className="text-sm font-medium" data-testid="list-summary">
          {C.summary(items.length, excluded.length)}{' '}
          <button type="button" onClick={() => setQ({ view: 'excluded', reason: null, xmore: 0 }, true)} className="inline-flex min-h-11 items-center text-primary-ink underline" data-testid="list-why">
            {C.whyExcluded}
          </button>
        </p>
        {noBudget.length > 0 ? (
          <>
            <p className="rounded bg-surface px-3 py-2 text-sm" data-testid="list-no-budget">
              {C.noBudget} ·{' '}
              <Link to={APP_PATHS.profile} className="inline-flex min-h-11 items-center font-medium text-primary-ink underline">
                {C.confirmLink}
              </Link>
            </p>
            <CardList items={noBudget} more={q.more1} onMore={() => setQ({ more1: q.more1 + 1 })} render={card} testId="list-group-all" />
          </>
        ) : (
          <>
            <section className="space-y-2" aria-labelledby="list-g1" data-testid="list-group-known">
              <h2 id="list-g1" className="text-base font-semibold">
                {C.groupKnownFit} <span className="text-sm font-normal text-ink-sub">{C.groupCount(known.length)}</span>
              </h2>
              {known.length <= 2 && (
                <Suspense fallback={<div className="h-24 rounded-card bg-surface" aria-busy="true" data-testid="relax-loading" />}>
                  <RelaxPanel result={result} fields={fields} money={money} data={data} knownFit={known.length} otherTab={otherTab} onApplied={() => setRelaxed(true)} />
                </Suspense>
              )}
              {known.length > 0 && <CardList items={known} more={q.more1} onMore={() => setQ({ more1: q.more1 + 1 })} render={card} testId="list-known" />}
            </section>
            {unknown.length > 0 && (
              <section className="space-y-2" data-testid="list-group-unknown">
                <button
                  type="button"
                  aria-expanded={q.open}
                  onClick={() => setQ({ open: !q.open })}
                  className="flex min-h-11 w-full items-center justify-between rounded-control border border-border px-3 text-left text-base font-semibold"
                  data-testid="list-group-unknown-toggle"
                >
                  <span>
                    {C.groupUnknown} <span className="text-sm font-normal text-ink-sub">{C.groupCount(unknown.length)}</span>
                  </span>
                  <span aria-hidden="true">{q.open ? '▴' : '▾'}</span>
                </button>
                <p className="text-xs text-ink-sub">{C.groupUnknownLead}</p>
                {q.open && <CardList items={unknown} more={q.more2} onMore={() => setQ({ more2: q.more2 + 1 })} render={card} testId="list-unknown" />}
              </section>
            )}
          </>
        )}
        {items.length === 0 && (
          <p className="text-sm" data-testid="list-none">
            {C.none}
          </p>
        )}
      </div>
      {notice && (
        <p role="status" className="fixed inset-x-4 bottom-20 z-20 mx-auto max-w-md rounded-control bg-ink px-4 py-2 text-center text-sm text-white" data-testid="list-toast">
          {notice}
        </p>
      )}
      <CheckCart items={result.items} />
    </section>
  );
}
