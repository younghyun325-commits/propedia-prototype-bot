/**
 * P54 단지 카드 접히는 섹션 "나에게 중요한 것"(D172·D180~D184). "좋은 점·아쉬운 점" 바로 위, 기본 접힘, P48 섹션 올리기 대상(testId dash-sec-purpose).
 *
 * 펼치면 위에서부터: 목적 탭 3개(D183 — 카드 설명만 바뀜, [이 목적으로 정하기]만 전체 목적을 바꿈) → 한 줄 요약 상자(D184 정해진 문장 틀)
 *   → 해당 규칙을 목적 순서로(D181, 처음 3개 펼침, 나머지 "기타 규칙 n개") → 맨 아래 고정 한 줄.
 * 목적 탭이 비었으면(unset) 요약 상자 없이 기존 "알아 둘 규칙" 순서·문장 없음 + 안내 한 줄.
 * 판정하지 않는다(D171): 신호등 결과·좋은 점 줄을 읽기만. 숫자(세율·기간·금액)를 쓰지 않는다(D182, persona-rules 검사).
 */
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { prosConsOf } from '../../../domain/prosConsRules'
import { TEXT_BUDGET_AREA_MAX } from '../../../config/textBudget'
import Accordion from '../../../components/dash/Accordion'
import TermText from '../../../components/TermText'
import type { FitResult } from '../../../engine/fit'
import type { Trace } from '../../../engine/types'
import type { ProsConsFacts } from '../../../domain/prosConsRules'
import { OPEN_RULES, type PurposeRuleItem } from '../../../domain/purposeView'
import { PURPOSE_LABEL, SET_PURPOSES, type Purpose } from '../../../domain/purpose'
import { PURPOSE_VIEW_COPY as C } from '../../../lib/purposeViewCopy'
import { UNVERIFIED_BADGE } from '../../../lib/regulationText'
import { glossaryIndexNow } from '../../../lib/glossaryIndexStore'
import { applyPurposeChoice } from '../../../lib/purposeStore'
import { useAnalysisStore } from '../../../store/analysis'
import { fitStatus } from '../../../config/colors'
import { Line, NumText } from './ProsConsSection'
import { setCondition } from '../../../lib/conditionProfileStore'
import { openConditionPanel } from '../../../lib/conditionUiStore'
import { TYPE_LENS_COPY } from '../../../lib/typeLensCopy'
import PurposeFollowUp from './PurposeFollowUp'
import { SQUEEZE_MAX, useCardProsCons, useCardPurpose, useCardPurposeView, type Squeeze } from './purposeViewData'

/** P55 3-5 규칙 ↔ 유형 칩 */
const LENS_OF_RULE: Readonly<Record<string, string>> = { reg_land_permit: 'outside_land_permit', reg_redevelopment: 'in_redevelopment' };

const STATUS_COLOR: Record<FitResult['status'], string> = {
  green: fitStatus.match.fill,
  blue: fitStatus.blue.fill,
  yellow: fitStatus.check.fill,
  red: fitStatus.outside.fill,
  gray: fitStatus.noData.fill,
}

const Badge = ({ children, testId }: { children: string; testId?: string }) => (
  <span className="ml-1 rounded-chip bg-warn-bg px-1 text-warn-text" data-testid={testId}>
    {children}
  </span>
)

function Tabs({ tab, onTab }: { tab: Purpose; onTab: (p: Purpose) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const cur = SET_PURPOSES.indexOf(tab as (typeof SET_PURPOSES)[number])
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = SET_PURPOSES.length
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (to < 0) return
    e.preventDefault()
    onTab(SET_PURPOSES[to]!)
    refs.current[to]?.focus()
  }
  return (
    <div role="tablist" aria-label={C.tabsLabel} className="flex flex-wrap gap-1" data-testid="purpose-tabs">
      {SET_PURPOSES.map((p, i) => {
        const on = p === tab
        return (
          <button
            key={p}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="tab"
            id={`purpose-tab-${p}`}
            aria-selected={on}
            aria-controls="purpose-tabpanel"
            // 고른 탭이 없으면(unset) 첫 탭에서 Tab 키로 들어온다
            tabIndex={on || (cur < 0 && i === 0) ? 0 : -1}
            onClick={() => onTab(p)}
            onKeyDown={(e) => onKey(e, i)}
            className={`shrink-0 whitespace-nowrap rounded-chip border px-2 py-1 text-xs ${on ? 'border-brand-indigo bg-brand-indigo text-white' : 'border-border text-ink hover:bg-white'}`}
            data-testid={`purpose-tab-${p}`}
          >
            {PURPOSE_LABEL[p]}
          </button>
        )
      })}
    </div>
  )
}

function RuleRow({ it, n, trace, result }: { it: PurposeRuleItem; n: number; trace: Trace | null; result: FitResult }) {
  const plain = it.glossaryId ? (glossaryIndexNow()?.glossaryIndexEntry(it.glossaryId)?.short ?? null) : null
  const src = it.sources[0] ?? null
  return (
    <li className="space-y-0.5 rounded-control border border-border p-1.5 text-xs" data-testid="purpose-rule" data-id={it.id} data-category={it.category}>
      <p className="text-ink">
        <span className="mr-1 font-semibold" data-role="name">
          {n}
        </span>
        <span className="mr-1 rounded-chip border border-border px-1 text-ink-muted" data-testid="purpose-rule-category">
          {it.category}
        </span>
        {/* 규칙 이름은 용어 사전 첫 등장 규칙대로(쉬운 설명) */}
        <span className="font-semibold" data-role="name">
          <TermText text={it.name} />
        </span>
        {!it.verified && <Badge testId="purpose-rule-unverified">{UNVERIFIED_BADGE}</Badge>}
      </p>
      {plain && (
        <p className="text-ink-muted" data-testid="purpose-rule-plain">
          {plain}
        </p>
      )}
      {it.line && (
        <ul className="pl-1" data-testid="purpose-rule-fact">
          {/* 규제 줄의 규제 화면 단추는 출처 링크("근거 보기")와 이름을 나눈다 */}
          <Line l={it.line} trace={trace} result={result} openLabel={C.openRegulation} />
        </ul>
      )}
      {it.note && (
        <p className="text-ink" data-testid="purpose-rule-note">
          <NumText text={it.note} />
        </p>
      )}
      {it.myCase && (
        <p className="rounded-control bg-surface p-1 text-ink" data-testid="purpose-rule-mycase">
          <span className="mr-1 font-semibold">{C.myCaseLead}</span>
          <TermText text={it.myCase} />
          {/* P56 3-1 답에 따라 바뀐 문장 */}
          {it.variantApplied && (
            <span className="ml-1 rounded-chip border border-brand-indigo px-1 text-brand-indigo" data-testid="purpose-rule-variant">
              {C.variantMark}
            </span>
          )}
        </p>
      )}
      {LENS_OF_RULE[it.id] && (
        <button
          type="button"
          className="mr-2 text-brand-indigo hover:underline"
          onClick={(e) => {
            // P55 3-5 그 규칙과 이어진 유형 칩을 켜고 조건 패널을 연다(칩 = '꼭' 조건)
            setCondition(`pref.${LENS_OF_RULE[it.id]}`, { selected: true, level: 'must' }, 'user', 'panel');
            openConditionPanel(null, null, e.currentTarget);
          }}
          data-testid="purpose-rule-lens"
          data-lens={LENS_OF_RULE[it.id]}
        >
          {TYPE_LENS_COPY.lensOnly}
        </button>
      )}
      <p>
        {src ? (
          <a href={src.url} target="_blank" rel="noopener noreferrer" className="text-brand-indigo hover:underline" title={src.title} data-testid="purpose-rule-source">
            {C.openSource}
          </a>
        ) : (
          <span className="text-ink-muted" data-testid="purpose-rule-nosource">
            {C.noSource}
          </span>
        )}
      </p>
    </li>
  )
}

function Body({ result, trace, facts, complexId, point }: { result: FitResult; trace: Trace | null; facts: ProsConsFacts; complexId: string; point: readonly [number, number] | null }) {
  const pc = useCardProsCons(result, facts, complexId)
  const { tab, setTab } = useCardPurpose()
  const global = useAnalysisStore((s) => s.purpose)
  const { view } = useCardPurposeView({ result, prosCons: pc, point, purpose: tab })
  const [more, setMore] = useState(false)
  const shown = view.items.slice(0, OPEN_RULES)
  const rest = view.items.slice(OPEN_RULES)
  const s = view.summary
  return (
    <div className="space-y-2" role="region" aria-label={C.title} data-testid="purpose-body">
      {tab === 'unset' && (
        <p className="text-xs text-ink-muted" data-testid="purpose-unset-hint">
          {C.unsetHint}
        </p>
      )}
      <Tabs tab={tab} onTab={setTab} />
      {tab !== 'unset' &&
        (tab === global ? (
          <p className="text-xs text-ink-muted" data-testid="purpose-is-mine">
            {C.isMine}
          </p>
        ) : (
          <button
            type="button"
            className="text-xs text-brand-indigo hover:underline"
            onClick={() => applyPurposeChoice(tab, { toast: true })}
            data-testid="purpose-set"
          >
            {C.setPurpose}
          </button>
        ))}
      <div role="tabpanel" id="purpose-tabpanel" {...(tab !== 'unset' ? { 'aria-labelledby': `purpose-tab-${tab}` } : { 'aria-label': C.title })} className="space-y-2">
        {s && (
          <div
            className="rounded-control border border-border bg-white p-2 text-xs text-ink"
            style={{ borderLeftWidth: 4, borderLeftColor: STATUS_COLOR[result.status] }}
            role="note"
            aria-label={C.summaryLabel}
            data-testid="purpose-summary"
            data-template={s.id}
          >
            <span>{s.text}</span>
            {/* P56 D191 틀 1·7 2문장째(펼친 섹션 안은 글자 예산 밖이라 늘 보임) */}
            {s.second && <span> {s.second}</span>}
            {s.unverified && <Badge testId="purpose-summary-unverified">{UNVERIFIED_BADGE}</Badge>}
          </div>
        )}
        <ol className="space-y-1" data-testid="purpose-rules" data-count={view.items.length}>
          {shown.map((it, i) => (
            <RuleRow key={it.id} it={it} n={i + 1} trace={trace} result={result} />
          ))}
        </ol>
        {rest.length > 0 && (
          <div data-testid="purpose-others">
            <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className="text-xs text-brand-indigo hover:underline" data-testid="purpose-others-toggle">
              {C.others(rest.length)}
            </button>
            {more && (
              <ol className="mt-1 space-y-1" data-testid="purpose-others-list">
                {rest.map((it, i) => (
                  <RuleRow key={it.id} it={it} n={OPEN_RULES + i + 1} trace={trace} result={result} />
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
      {/* P56 2-1 "더 알려 주기"(안내 한 줄 바로 위, 탭 미선택이면 없음) */}
      <PurposeFollowUp purpose={tab} />
      <p className="text-xs text-ink-muted" data-testid="purpose-footer">
        {C.footer}
      </p>
    </div>
  )
}

/**
 * P56 D190 카드 맨 위 요약 한 줄(단지 이름 줄 바로 아래). **전체 목적** 기준(탭 미리보기와 상관없음), unset이면 없음.
 * 왼쪽 4px 판정 색 막대, 확인 전은 작은 점 ● + 툴팁(읽기 프로그램에는 "확인 전" 글자).
 * 카드 글자 예산(inspector-complex 200자)을 넘으면 2문장째(D191)를 빼고 첫 문장만(fitSecond — 카드가 그려진 뒤 잰다).
 */
export function CardTopSummary({ result, facts, point, bjd }: { result: FitResult; facts: ProsConsFacts; point: readonly [number, number] | null; bjd: string | null }) {
  const purpose = useAnalysisStore((s) => s.purpose)
  // 평형 정보 자료(펼칠 때 받는 것)는 기다리지 않는다 — 요약은 판정과 규칙 해당 여부만 쓴다
  const pc = useMemo(() => prosConsOf(result, facts), [result, facts])
  const { view } = useCardPurposeView({ result, prosCons: pc, point, purpose, bjd })
  const ref = useRef<HTMLDivElement | null>(null)
  const { squeeze = 0, setSqueeze } = useCardPurpose()
  const dropSecond = squeeze >= 2
  const s = view.summary
  // 4단계: 틀 글이 두 문장이면 첫 문장만(나머지는 펼친 섹션 안 상자에 그대로)
  const firstOnly = s ? firstSentenceOf(s.text) : null
  const text = s ? (squeeze >= 4 && firstOnly ? firstOnly : s.text) : ''
  // 요약이 바뀌면 처음부터 다시 잰다
  useLayoutEffect(() => {
    setSqueeze?.(0)
  }, [s?.id, s?.second, setSqueeze])
  // D190: 접힌 기본 상태가 200자를 넘으면 한 단계씩(단계 뜻은 purposeViewData Squeeze). 해당 없는 단계(2문장째 없음·한 문장 틀)는 건너뜀
  // P59 D220: 목적 요약이 없는 카드(unset)도 잰다 — 요약에만 쓰는 2·4단계는 건너뛰고 섹션 머리 요약 숨김(1·3·5·6단계)만
  useLayoutEffect(() => {
    if (!ref.current || !setSqueeze || squeeze >= SQUEEZE_MAX) return
    const area = ref.current.closest('[data-text-budget]') as HTMLElement | null
    // 글자 예산은 접힌 기본 상태 기준 — 섹션을 펼친 동안은 재지 않는다.
    // P62: 펼친 섹션은 카드 몸통 안에서만 찾는다(흐름 카드 ①은 그 패널 자체가 펼친 상태라 영역 전체로 찾으면 줄이기가 한 번도 돌지 않았다)
    const body = ref.current.closest('[data-testid="app-card-body"]') as HTMLElement | null
    if (!area || (body ?? area).querySelector('[data-open="1"]')) return
    if (cardTextChars(area) <= TEXT_BUDGET_AREA_MAX['inspector-complex']!) return
    let next = (squeeze + 1) as Squeeze
    if (next === 2 && !(s && purpose !== 'unset' && s.second)) next = 3
    if (next === 4 && !(s && purpose !== 'unset' && firstOnly)) next = 5
    setSqueeze(next)
  })
  // 요약이 없으면 보이지 않는 재기 자리만(글자 없음, 위 줄이기가 돌도록)
  if (purpose === 'unset' || !s) return <span ref={ref} hidden data-testid="card-budget-probe" data-squeeze={squeeze} />

  return (
    <div
      ref={ref}
      className="rounded-control border border-border bg-white px-2 py-1 text-xs text-ink"
      style={{ borderLeftWidth: 4, borderLeftColor: STATUS_COLOR[result.status] }}
      role="note"
      aria-label={C.summaryLabel}
      data-testid="card-top-summary"
      data-template={s.id}
      data-second={s.second && !dropSecond ? '1' : '0'}
      data-squeeze={squeeze}
    >
      <span>{text}</span>
      {s.second && !dropSecond && <span data-testid="card-top-second"> {s.second}</span>}
      {s.unverified && (
        <>
          <span className="ml-1 text-warn-text" aria-hidden="true" title={C.unverifiedDot} data-testid="card-top-dot">
            ●
          </span>
          <span className="sr-only">{UNVERIFIED_BADGE}</span>
        </>
      )}
    </div>
  )
}

/** 두 문장 이상인 틀 글의 첫 문장(한 문장이면 null) */
function firstSentenceOf(text: string): string | null {
  const i = text.indexOf('. ')
  return i > 0 ? text.slice(0, i + 1) : null
}

/** 카드 영역의 보이는 글자 수(공백 제외, 데이터 이름·읽기 프로그램 전용·숨김 제외) — scripts/review/text-budget 측정과 같은 규칙의 간단판 */
function cardTextChars(root: HTMLElement): number {
  let n = 0
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const p = t.parentElement
    if (!p || p.closest('[data-role="name"],.sr-only,[hidden],[aria-hidden="true"]')) continue
    n += (t.nodeValue ?? '').replace(/\s+/g, '').length
  }
  return n
}

export default function PurposeViewSection({
  result,
  trace,
  facts,
  complexId,
  point,
}: {
  result: FitResult
  trace: Trace | null
  facts: ProsConsFacts
  complexId: string
  point: readonly [number, number] | null
}) {
  const { tab } = useCardPurpose()
  const global = useAnalysisStore((s) => s.purpose)
  // 머리 요약은 글만(말줄임 칸 — P49 같은 규칙): 지금 보는 목적 탭. P56: 카드 맨 위 요약이 전체 목적을 이미 보이므로 탭이 전체 목적과 같으면 머리 요약 없음
  const summary = tab !== 'unset' && tab === global ? undefined : C.head(tab === 'unset' ? null : PURPOSE_LABEL[tab])
  return (
    <Accordion title={C.title} summary={summary} testId="dash-sec-purpose" promote>
      <Body result={result} trace={trace} facts={facts} complexId={complexId} point={point} />
    </Accordion>
  )
}
