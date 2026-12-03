/**
 * A05-1 F 단지 카드 `<article>` 하나(docs/pivot/LISTUP_SCREEN.md 카드 줄 표). 번호·점수·순위를 붙이지 않는다.
 * 값은 엔진 결과·마스터 요약 칸·사실 파일 그대로(다시 계산하지 않음, D283). 모르는 값은 '확인 불가 ?'.
 * 마스터에 없는 값(고시 칩·최근 실거래 3건)은 카드가 화면에 들어올 때 사실 파일을 받아 채운다(useComplexFacts).
 * 설명 문장 자리(`data-slot="explain"`, A06-2): engine/explain pick → 숫자 가드를 통과한 2~3문장만(실패면 비우고 개발 모드에서만 콘솔에 코드). 문장을 누르면 조건별 보기의 근거 줄로.
 */
import { useId, useMemo, useState } from 'react';
import type { IntakeFields } from '../../domain/intakeStored';
import { useExplainModule } from './useExplain';
import { Link, useLocation } from 'react-router-dom';
import NumMark from '../../components/NumMark';
import { formatEokApprox, formatManShort } from '../../lib/money';
import type { MasterRow } from '../../data/complexMaster';
import type { Regulation } from '../../data/regulations';
import type { Fact } from '../../engine/facts/types';
import type { CondResult, ListupConditionDef, ListupCondId, ListupItem, ListupMoney } from '../../engine/listup/types';
import { APP_PATHS } from '../copy';
import { LIST_COPY as C, STATE_MARK } from './listCopy';
import { bandName, cautionsOf, condDetail, condOfSentence, marginLine, priceLine, proBand } from './listView';
import { useComplexFacts, useProjects } from './useComplexFacts';

const MAX_AREA_CHIPS = 4;

export function StateMark({ state }: { state: CondResult['state'] }) {
  const m = STATE_MARK[state];
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold" data-state={state}>
      <span aria-hidden="true">{m.sym}</span>
      <span className="sr-only">{m.word}</span>
    </span>
  );
}

/** A07-1 상세 화면도 같은 배지를 쓴다 */
export function RuleBadge({ verified }: { verified: boolean }) {
  return (
    <span
      className={`ml-1 rounded px-1.5 py-0.5 text-xs font-medium ${verified ? 'bg-surface text-ink-sub' : 'bg-warn-bg text-warn-text'}`}
      data-rule-mark={verified ? 'verified' : 'unverified'}
      data-testid="card-rule-badge"
    >
      {verified ? C.verified : C.unverified}
    </span>
  );
}

const factOf = (facts: readonly Fact[] | null, id: string) => facts?.find((f) => f.id === id) ?? null;

/** 조건별 보기 줄(A07-1 상세 "내 조건으로 보면"도 이 부품 그대로) */
export function CondRows({ item, defs, factsAsOf, idPrefix }: { item: ListupItem; defs: ReadonlyMap<ListupCondId, ListupConditionDef>; factsAsOf: Record<string, string>; idPrefix: string }) {
  const judged = item.conds.filter((c) => c.state !== 'no_threshold');
  const skipped = item.conds.filter((c) => c.state === 'no_threshold');
  return (
    <ul className="space-y-1.5 text-sm" data-testid="card-conds-list">
      {judged.map((c) => (
        <li key={c.id} id={`${idPrefix}-cond-${c.id}`} className="flex gap-1.5" data-testid={`card-cond-${c.id}`}>
          <StateMark state={c.state} />
          <span className="min-w-0">
            <span className="font-medium">{defs.get(c.id)?.label ?? c.id}</span> — {condDetail(c, defs.get(c.id))}
            <span className="block text-xs text-ink-muted" data-testid="card-cond-basis">
              {C.sourceBasis}: {c.fact_ids.join(', ') || C.unknownMark}
              {factsAsOf[c.id] ? ` · 기준 ${factsAsOf[c.id]}` : ''}
            </span>
          </span>
        </li>
      ))}
      {skipped.map((c) => (
        <li key={c.id} className="text-ink-muted" data-testid={`card-cond-${c.id}`}>
          {C.notJudged}: {condDetail(c, defs.get(c.id))}
        </li>
      ))}
    </ul>
  );
}

export interface ComplexCardProps {
  item: ListupItem;
  row: MasterRow | undefined;
  defs: ReadonlyMap<ListupCondId, ListupConditionDef>;
  money: ListupMoney | null;
  use: string | null;
  /** 조건별 기준일(마스터 data_as_of에서 — 사실 묶음 기준일) */
  condAsOf: Record<string, string>;
  landPermit: Regulation | null;
  onCheck: (item: ListupItem) => void;
  checked?: boolean;
  /** A06-2 설명 문장: 조건 프로필(확인된 칸만 씀) */
  fields?: IntakeFields;
  /** 오늘 — 엔진과 같은 마스터 built_at */
  today?: string;
  /** 확인된 통근 목적지(이름은 목적지 파일 hub_name) */
  hub?: { id: string; name: string } | null;
}

export default function ComplexCard({ item, row, defs, money, use, condAsOf, landPermit, onCheck, checked = false, fields, today, hub = null }: ComplexCardProps) {
  const [open, setOpen] = useState(false);
  const [tradesOpen, setTradesOpen] = useState(false);
  // A07 상세의 [리스트로 돌아가기]가 같은 보기 설정으로 돌아오게(보기 설정 쿼리만 — 개인 값 없음)
  const listSearch = useLocation().search;
  const titleId = useId();
  const { ref, state } = useComplexFacts(item.url_id);
  const facts = state.status === 'ready' ? state.facts.facts : null;
  // A06-2 설명 문장(지연 묶음): 마스터만으로 먼저, 사실 파일을 받으면 다시(고정 문장 틀 + 숫자 가드 — 실패면 비움)
  const explainMod = useExplainModule();
  const cautions = useMemo(() => cautionsOf(item, use), [item, use]);
  const explain = useMemo(
    () =>
      explainMod
        ? explainMod.runExplain({ item, row, facts, fields: fields ?? {}, money, today: today ?? '', hub, cautionKinds: cautions.map((x) => x.kind) }, import.meta.env.DEV)
        : [],
    [explainMod, item, row, hub, facts, fields, money, today, cautions],
  );
  const gosiStages = (facts ?? []).filter((f) => /^gosi\.[^.]+\.stage$/.test(f.id) && f.status === 'ok');
  const projects = useProjects(gosiStages.length > 0);
  const coverage = factOf(facts, 'gosi.coverage');
  const priceCond = item.conds.find((c) => c.id === 'price_margin');
  const margin = marginLine(priceCond, money);
  const area = item.priceBasis?.area ?? item.fitAreas[0] ?? null;
  const recent = area ? [1, 2, 3].map((i) => factOf(facts, `trade.${area}.recent.${i}`)).filter((f): f is Fact => !!f && f.status === 'ok') : [];
  const b = item.priceBasis;
  return (
    <article
      ref={ref as React.RefObject<HTMLElement>}
      aria-labelledby={titleId}
      className="min-w-0 space-y-2 rounded-card border border-border bg-white p-4"
      data-testid="complex-card"
      data-cx={item.cx_id}
      data-group={item.priceGroup}
    >
      {cautions.length > 0 && (
        <ul className="space-y-1" data-testid="card-cautions">
          {cautions.map((x) => (
            <li key={x.kind} className="rounded bg-warn-bg px-2 py-1 text-xs text-warn-text" data-caution={x.kind}>
              {x.text}
              {x.kind === 'land_permit_live' && item.ruleStatus && (
                <>
                  <RuleBadge verified={item.ruleStatus === 'verified'} />
                  {landPermit?.sources[0] && (
                    <a href={landPermit.sources[0].url} target="_blank" rel="noopener noreferrer" className="ml-1 underline">
                      {C.regRule}
                    </a>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex min-w-0 items-start gap-2">
        <h3 id={titleId} className="min-w-0 flex-1 break-keep text-base font-semibold" data-testid="card-name">
          {item.name}
        </h3>
        <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs text-ink-sub" data-testid="card-type">
          {item.type === 'apt' ? C.apt : C.officetel}
        </span>
      </div>
      <p className="text-sm text-ink-sub" data-testid="card-basics">
        {item.dong_name} · <span data-testid="card-households">{row?.households != null ? C.households(row.households) : `세대수 ${C.unknownMark}`}</span> ·{' '}
        <span data-testid="card-approved">{row?.approved_year != null ? C.approved(row.approved_year) : `준공 ${C.unknownMark}`}</span>
      </p>
      {item.fitAreas.length > 0 && (
        <p className="flex flex-wrap items-center gap-1" data-testid="card-areas">
          <span className="sr-only">{C.fitAreas}</span>
          {item.fitAreas.slice(0, MAX_AREA_CHIPS).map((a) => (
            <span key={a} className="rounded-full bg-surface px-2 py-0.5 text-xs">
              {bandName(a)}
            </span>
          ))}
          {item.fitAreas.length > MAX_AREA_CHIPS && <span className="text-xs text-ink-sub">{C.moreAreas(item.fitAreas.length - MAX_AREA_CHIPS)}</span>}
        </p>
      )}
      <div className="text-sm" data-testid="card-price">
        <p>{priceLine(b)}</p>
        {b?.kind === 'estimate' && <NumMark kind="est-range" k={`${item.cx_id}|${proBand(b.area)}`} lo={b.low80} hi={b.high80} complex={item.cx_id} area={proBand(b.area)} />}
        {margin && (
          <p className="text-ink-sub" data-testid="card-margin">
            {margin}
            {money && <RuleBadge verified={!money.unverified} />}
          </p>
        )}
        {b && b.kind !== 'unknown' && (
          <button type="button" className="mt-1 inline-flex min-h-11 items-center text-xs text-primary-ink underline" aria-expanded={tradesOpen} onClick={() => setTradesOpen((v) => !v)} data-testid="card-trades-toggle">
            {C.recentOpen}
          </button>
        )}
        {tradesOpen && (
          <ul className="space-y-0.5 text-xs text-ink-sub" data-testid="card-trades">
            {recent.length ? (
              recent.map((f) => {
                const v = f.value as { contract_date: string; floor: number | null; price_man: number };
                return (
                  <li key={f.id}>
                    {v.contract_date.slice(0, 7)} · {v.floor != null ? `${v.floor}층` : `층 ${C.unknownMark}`} · {formatManShort(v.price_man)}
                  </li>
                );
              })
            ) : (
              <li>{state.status === 'loading' || state.status === 'idle' ? C.recentTrades : C.recentNone}</li>
            )}
          </ul>
        )}
      </div>
      <p className="text-sm text-ink-sub" data-testid="card-pubprice">
        {row?.summary.pubprice_median_main != null && row.summary.pubprice_year != null
          ? C.pubPrice(row.summary.pubprice_year, formatEokApprox(row.summary.pubprice_median_main / 10_000))
          : C.pubPriceNone}
      </p>
      <p className="text-sm" data-testid="card-cond-summary">
        <span aria-hidden="true">
          ✓{item.metCount} ✗{item.unmetCount} ?{item.unknownCount}{' '}
        </span>
        <span className="text-ink-sub">({C.conds(item.metCount, item.unmetCount, item.unknownCount)})</span>
      </p>
      <button type="button" className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline" aria-expanded={open} onClick={() => setOpen((v) => !v)} data-testid="card-conds-toggle">
        {open ? C.condsClose : C.condsOpen}
      </button>
      {open && <CondRows item={item} defs={defs} factsAsOf={condAsOf} idPrefix={titleId} />}
      <div className="flex flex-wrap gap-1.5" data-testid="card-gosi">
        {coverage?.value === 'out' && <span className="text-xs text-ink-muted">{C.gosiNotCovered}</span>}
        {gosiStages.map((g) => {
          const pid = g.id.split('.')[1]!;
          const p = projects?.find((x) => x.id === pid);
          const url = p?.sources.find((s) => s.url)?.url ?? null;
          return (
            <span key={g.id} className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs" data-testid="card-gosi-chip">
              <span className="break-keep">
                {p?.name ?? pid} · {String(g.value)}
              </span>
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer" className="underline">
                  {C.gosiOriginal}
                </a>
              ) : (
                <span className="text-ink-muted">{C.gosiNoUrl}</span>
              )}
            </span>
          );
        })}
      </div>
      <div data-slot="explain" data-testid="card-explain" aria-label={C.explainLabel} role="group" className="min-h-[3lh] space-y-0.5 text-sm" data-explain-count={explain.length}>
        {explain.map((s) => (
          <p key={s.template_id} data-template={s.template_id}>
            <button
              type="button"
              className="text-left hover:underline"
              onClick={() => {
                // 근거 보기: 조건별 보기를 펴고 그 문장의 근거 조건 줄로
                setOpen(true);
                const c = condOfSentence(item, s);
                if (c) requestAnimationFrame(() => document.getElementById(`${titleId}-cond-${c}`)?.scrollIntoView({ block: 'nearest' }));
              }}
              data-testid="card-explain-line"
            >
              {s.text}
            </button>
          </p>
        ))}
      </div>
      <div className="flex gap-2 pt-1">
        <Link to={APP_PATHS.complex.replace(':cxId', item.url_id)} state={{ fromList: listSearch }} className="inline-flex min-h-11 items-center rounded-control border border-border px-4 text-sm font-medium" data-testid="card-detail">
          {C.detail}
        </Link>
        <button
          type="button"
          onClick={() => onCheck(item)}
          aria-pressed={checked}
          className={`inline-flex min-h-11 items-center rounded-control px-4 text-sm font-medium ${checked ? 'border border-primary-ink text-primary-ink' : 'bg-primary text-white'}`}
          data-testid="card-check"
        >
          {checked ? `${C.checkedLabel} ✓` : C.addCheck}
        </button>
      </div>
    </article>
  );
}
