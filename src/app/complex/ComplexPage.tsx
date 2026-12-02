/**
 * A07 `/complex/:urlId` 단지 상세(docs/pivot/COMPLEX_SCREEN.md). 리스트 카드 [상세]에서 들어와 **내 조건 기준으로** 한 단지를 자세히 본다.
 * 주소 처리 5가지(resolveComplex) → 머리·요약(설명 문장 = 리스트 카드와 같은 지연 묶음·같은 주의 줄 겹침 규칙) → 내 조건으로 보면 → 가격 → 살 수 있나 → (A07-2 아래쪽 섹션).
 * 숫자는 카드와 같은 함수·같은 사실 파일(D283). 주소에는 url_id와 보기 설정(`?area=`·`?section=`)만 — 개인 값 없음.
 * 모바일 한 열, 1024px 이상은 왼쪽 본문 + 오른쪽 고정 요약 카드.
 */
import { Suspense, lazy, useEffect, useMemo, useRef } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { regulationById } from '../../data/regulations';
import type { TestEventName } from '../../shared/testEvents';
/** A13d-3a 기록 조각은 늦게 받는다(정적 import면 첫 화면 묶음의 미리 받기 목록에 이름이 늘어남 — `/` 변화 0) */
const testEvent = (n: TestEventName) => void import('../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});
import type { MasterRow } from '../../data/complexMaster';
import type { ListupCondId, ListupConditionDef } from '../../engine/listup/types';
import { APP_PATHS } from '../copy';
import { useExplainModule } from '../listup/useExplain';
import { cautionsOf, condAsOfOf, parseListQuery, priceLine } from '../listup/listView';
import { LIST_COPY } from '../listup/listCopy';
import { COMPLEX_COPY as C } from './complexCopy';
import { bandsOf, defaultArea, proHrefFor, yearsSinceApproved } from './complexView';
import { areaFromQuery, parseComplexQuery, type ComplexSection } from './resolveComplex';
import { useComplexDetail, useDetailFacts, type DetailJudge } from './useComplexDetail';
import ConditionsSection from './sections/ConditionsSection';
import PriceSection from './sections/PriceSection';
import AffordSection from './sections/AffordSection';
import CartBar from './CartBar';

/** A07-2 아래쪽 섹션 5~11은 지연 묶음(D316) */
const LowerSections = lazy(() => import('./LowerSections'));
import type { UseKind } from '../../store/analysis';
import { priceBasis } from '../../engine/listup/priceBasis';

/** 모바일 섹션 바로가기 칩(순서 고정) — 아래쪽 섹션은 A07-2에서 채운다 */
const NAV: { id: ComplexSection; label: string }[] = [
  { id: 'summary', label: C.chip.summary },
  { id: 'price', label: C.chip.price },
  { id: 'afford', label: C.chip.afford },
  { id: 'edu', label: C.chip.edu },
  { id: 'transit', label: C.chip.transit },
  { id: 'info', label: C.chip.info },
  { id: 'gosi', label: C.chip.gosi },
  { id: 'brokers', label: C.chip.brokers },
  { id: 'location', label: C.chip.location },
];

type FromList = { fromList?: string } | null;

function BackToList() {
  const nav = useNavigate();
  const st = useLocation().state as FromList;
  // 리스트에서 왔으면 뒤로 가기(같은 보기 설정·스크롤 위치 — /list가 POP일 때 되살림), 주소로 바로 왔으면 /list
  if (typeof st?.fromList === 'string')
    return (
      <button type="button" onClick={() => nav(-1)} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline" data-testid="complex-back">
        {C.backToList}
      </button>
    );
  return (
    <Link to={APP_PATHS.list} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline" data-testid="complex-back">
      {C.backToList}
    </Link>
  );
}

function NotFound() {
  return (
    <section className="space-y-3" data-testid="complex-not-found">
      <h1 className="text-lg font-semibold">{C.notFoundTitle}</h1>
      <p className="text-sm text-ink-sub">{C.notFoundLead}</p>
      <Link to={APP_PATHS.list} className="inline-flex min-h-11 items-center rounded-control border border-border px-4 text-sm font-medium" data-testid="complex-to-list">
        {C.toList}
      </Link>
    </section>
  );
}

function judgeLine(j: DetailJudge): { text: string; kind: 'item' | 'unknown' | 'excluded' } | null {
  if (j.kind === 'item') return j.item.priceGroup === 'unknown_only' ? { text: C.inUnknown, kind: 'unknown' } : { text: C.inList(j.item.metCount, j.item.unmetCount, j.item.unknownCount), kind: 'item' };
  if (j.kind === 'excluded') return { text: C.excluded(j.ex.reasons.length), kind: 'excluded' };
  return null;
}

export default function ComplexPage() {
  const { cxId = '' } = useParams();
  const st = useLocation().state as FromList;
  const enable = useMemo(() => (typeof st?.fromList === 'string' ? parseListQuery(new URLSearchParams(st.fromList)).on : []) as ListupCondId[], [st]);
  const d = useComplexDetail(cxId, enable);
  const [sp] = useSearchParams();
  useEffect(() => testEvent('complex_open'), [cxId]);
  if (d.load.status === 'error')
    return (
      <section className="space-y-3" data-testid="complex-error">
        <p className="text-sm">{C.loadFail}</p>
        <button type="button" onClick={d.retry} className="inline-flex min-h-11 items-center rounded-control border border-border px-4 text-sm">
          {C.retry}
        </button>
      </section>
    );
  if (!d.resolved)
    return (
      <p className="text-sm text-ink-sub" aria-busy="true" data-testid="complex-loading">
        {C.loading}
      </p>
    );
  if (d.resolved.kind === 'alias') {
    const q = sp.toString();
    return <Navigate replace to={`${APP_PATHS.complex.replace(':cxId', d.resolved.urlId)}${q ? `?${q}` : ''}`} state={st} />;
  }
  if (d.resolved.kind === 'bad' || d.resolved.kind === 'not_found') return <NotFound />;
  return <ComplexBody d={d} row={d.resolved.row} retired={d.resolved.kind === 'retired'} />;
}

function ComplexBody({ d, row, retired }: { d: ReturnType<typeof useComplexDetail>; row: MasterRow; retired: boolean }) {
  const facts = useDetailFacts(row.url_id);
  const factList = facts.status === 'ready' ? facts.facts.facts : null;
  const [sp, setSp] = useSearchParams();
  const loc = useLocation();
  const q = parseComplexQuery(sp);
  const data = d.data!;
  const bands = useMemo(() => bandsOf(factList, row), [factList, row]);
  const item = d.judge.kind === 'item' ? d.judge.item : null;
  const fitAreas = item?.fitAreas ?? [];
  const area = areaFromQuery(q.area, row.type, bands) ?? defaultArea(bands, fitAreas, factList);
  const setArea = (a: string) => {
    const n = new URLSearchParams(sp);
    n.set('area', a);
    setSp(n, { replace: true, state: loc.state });
  };
  const goSection = (id: ComplexSection) => {
    document.getElementById(`sec-${id}`)?.scrollIntoView?.({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const n = new URLSearchParams(sp);
    n.set('section', id);
    setSp(n, { replace: true, state: loc.state });
  };
  const defs = useMemo(() => new Map<ListupCondId, ListupConditionDef>(data.conditions.conditions.map((c) => [c.id, c])), [data]);
  const condAsOf = useMemo(() => condAsOfOf(data), [data]);
  const landPermit = regulationById(data.regulations, 'land-permit-seoul-apt');
  const use = d.fields.use?.confirmed ? (d.fields.use.value as string) : null;
  const money = d.money ?? null;
  const explainMod = useExplainModule();
  const cautions = useMemo(() => (item ? cautionsOf(item, use) : []), [item, use]);
  const hubId = d.fields.commute?.confirmed && d.fields.commute.value && 'hubId' in d.fields.commute.value ? d.fields.commute.value.hubId : null;
  const hubName = hubId ? (data.commute[hubId]?.hub_name ?? null) : null;
  const explain = useMemo(
    () =>
      explainMod && item
        ? explainMod.runExplain(
            { item, row, facts: factList, fields: d.fields, money, today: d.today, hub: hubId && hubName ? { id: hubId, name: hubName } : null, cautionKinds: cautions.map((x) => x.kind) },
            import.meta.env.DEV,
          )
        : [],
    [explainMod, item, row, factList, d.fields, money, d.today, hubId, hubName, cautions],
  );
  const line = judgeLine(d.judge);
  const since = yearsSinceApproved(row.approved_ym, d.today);
  const noConds = !d.counts.confirmed;

  // 페이지 제목
  useEffect(() => {
    const prev = document.title;
    document.title = C.docTitle(row.name);
    return () => {
      document.title = prev;
    };
  }, [row.name]);
  // ?section= 으로 들어오면 그 섹션으로 한 번(자료를 받은 뒤)
  const scrolled = useRef(false);
  useEffect(() => {
    if (scrolled.current || !q.section || facts.status !== 'ready') return;
    scrolled.current = true;
    requestAnimationFrame(() => document.getElementById(`sec-${q.section}`)?.scrollIntoView?.({ block: 'start' }));
  }, [q.section, facts.status]);

  const header = (
    <header className="space-y-1" data-testid="complex-head">
      <BackToList />
      <div className="flex min-w-0 items-start gap-2">
        <h1 className="min-w-0 flex-1 break-keep text-lg font-semibold" data-testid="complex-name">
          {row.name}
        </h1>
        <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs text-ink-sub" data-testid="complex-type">
          {row.type === 'apt' ? C.apt : C.officetel}
        </span>
      </div>
      <p className="text-sm text-ink-sub" data-testid="complex-basics">
        {row.dong_name} · <span data-testid="complex-households">{row.households != null ? C.households(row.households) : `세대수 ${C.unknownMark}`}</span> ·{' '}
        <span data-testid="complex-approved">
          {row.approved_year != null ? C.approved(row.approved_year) : `준공 ${C.unknownMark}`}
          {since != null ? ` · ${C.sinceApproved(since)}` : ''}
        </span>
      </p>
      {retired && (
        <p role="status" className="rounded bg-warn-bg px-2 py-1 text-sm text-warn-text" data-testid="complex-retired">
          {C.retired}
        </p>
      )}
    </header>
  );
  if (retired) return <article className="space-y-4" data-testid="complex-page">{header}</article>;

  const b = area ? priceBasis(row, area, d.today) : null;
  const summary = (
    <section id="sec-summary" aria-labelledby="sec-summary-h" className="scroll-mt-28 space-y-2" data-testid="complex-sec-summary">
      <h2 id="sec-summary-h" className="text-base font-semibold">
        {C.sec.summary}
      </h2>
      {cautions.length > 0 && (
        <ul className="space-y-1" data-testid="complex-cautions">
          {cautions.map((x) => (
            <li key={x.kind} className="rounded bg-warn-bg px-2 py-1 text-xs text-warn-text" data-caution={x.kind}>
              {x.text}
            </li>
          ))}
        </ul>
      )}
      <div data-slot="explain" role="group" aria-label={LIST_COPY.explainLabel} className="min-h-[3lh] space-y-0.5 text-sm" data-testid="complex-explain" data-explain-count={explain.length}>
        {explain.map((s) => (
          <p key={s.template_id} data-template={s.template_id}>
            {s.text}
          </p>
        ))}
      </div>
      {item && (
        <p className="text-sm" data-testid="complex-cond-summary">
          <span aria-hidden="true">
            ✓{item.metCount} ✗{item.unmetCount} ?{item.unknownCount}{' '}
          </span>
        </p>
      )}
      {line && (
        <p className="text-sm font-medium" data-testid="complex-judge" data-judge={line.kind}>
          {line.kind === 'excluded' ? (
            <button type="button" className="inline-flex min-h-11 items-center text-left underline" onClick={() => goSection('conds')}>
              {line.text}
            </button>
          ) : (
            line.text
          )}
        </p>
      )}
      {noConds && (
        <p className="text-sm" data-testid="complex-no-conds">
          {C.noConds} ·{' '}
          <Link to={APP_PATHS.start} className="inline-flex min-h-11 items-center text-primary-ink underline">
            {C.startQuestions}
          </Link>
        </p>
      )}
    </section>
  );

  return (
    <article className="min-w-0 space-y-4 pb-24" data-testid="complex-page" data-cx={row.cx_id}>
      {header}
      <nav aria-label={C.nav} className="sticky top-0 z-10 -mx-4 overflow-x-auto border-b border-border bg-white px-4 py-1 lg:hidden" data-testid="complex-nav">
        <ul className="flex gap-1.5 whitespace-nowrap">
          {NAV.map((n) => (
            <li key={n.id} className="shrink-0">
              <button
                type="button"
                onClick={() => goSection(n.id)}
                aria-current={q.section === n.id ? 'true' : undefined}
                className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${q.section === n.id ? 'border-primary-border bg-primary-soft text-primary-ink' : 'border-border'}`}
                data-testid={`complex-nav-${n.id}`}
              >
                {n.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-6">
        <div className="min-w-0 space-y-4" data-testid="complex-main">
          {summary}
          {!noConds && (
            <ConditionsSection
              judge={d.judge}
              defs={defs}
              condAsOf={condAsOf}
              row={row}
              money={money}
              area={d.fields.area_m2?.confirmed ? d.fields.area_m2.value : null}
              today={d.today}
              landPermit={landPermit}
              selectedArea={area}
              onArea={setArea}
            />
          )}
          <PriceSection row={row} facts={factList} bands={bands} fitAreas={fitAreas} area={area} onArea={setArea} money={money} today={d.today} gradeCap={item?.gradeCap === 'B' || (row.type === 'officetel' && data.master.est_grade_cap.officetel === 'B')} proHref={proHrefFor(row)} />
          {!noConds && <AffordSection fields={d.fields} row={row} bands={bands} area={area} today={d.today} landPermit={landPermit} ruleStatus={item?.ruleStatus ?? null} />}
          <Suspense fallback={<div className="h-40 rounded-card bg-surface" aria-busy="true" data-testid="complex-lower-loading" />}>
            <LowerSections
              row={row}
              rows={d.rows}
              item={item}
              facts={factList}
              use={use as UseKind | null}
              hub={hubId && hubName ? { id: hubId, name: hubName } : null}
              hubFile={hubId ? (data.commute[hubId] ?? null) : null}
              bands={bands}
              today={d.today}
              result={d.result}
              money={money}
            />
          </Suspense>
        </div>
        <aside className="hidden lg:block" aria-label={C.sec.summary} data-testid="complex-aside">
          <div className="sticky top-4 space-y-2 rounded-card border border-border p-4 text-sm">
            <p className="font-semibold">{row.name}</p>
            <p>{priceLine(b)}</p>
            {line && <p className="text-ink-sub">{line.text}</p>}
          </div>
        </aside>
      </div>
      <CartBar row={row} area={area} />
    </article>
  );
}
