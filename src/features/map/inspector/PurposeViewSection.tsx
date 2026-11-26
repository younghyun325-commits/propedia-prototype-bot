/**
 * P54 단지 카드 접히는 섹션 "나에게 중요한 것"(D172·D180~D184). "좋은 점·아쉬운 점" 바로 위, 기본 접힘, P48 섹션 올리기 대상(testId dash-sec-purpose).
 *
 * 펼치면 위에서부터: 목적 탭 3개(D183 — 카드 설명만 바뀜, [이 목적으로 정하기]만 전체 목적을 바꿈) → 한 줄 요약 상자(D184 정해진 문장 틀)
 *   → 해당 규칙을 목적 순서로(D181, 처음 3개 펼침, 나머지 "기타 규칙 n개") → 맨 아래 고정 한 줄.
 * 목적 탭이 비었으면(unset) 요약 상자 없이 기존 "알아 둘 규칙" 순서·문장 없음 + 안내 한 줄.
 * 판정하지 않는다(D171): 신호등 결과·좋은 점 줄을 읽기만. 숫자(세율·기간·금액)를 쓰지 않는다(D182, persona-rules 검사).
 */
import { useRef, useState, type KeyboardEvent } from 'react'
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
import { useCardProsCons, useCardPurpose, useCardPurposeView } from './purposeViewData'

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
      <p className="text-xs text-ink-muted" data-testid="purpose-footer">
        {C.footer}
      </p>
    </div>
  )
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
  // 머리 요약은 글만(말줄임 칸 — P49 같은 규칙): 지금 보는 목적 탭
  return (
    <Accordion title={C.title} summary={C.head(tab === 'unset' ? null : PURPOSE_LABEL[tab])} testId="dash-sec-purpose" promote>
      <Body result={result} trace={trace} facts={facts} complexId={complexId} point={point} />
    </Accordion>
  )
}
