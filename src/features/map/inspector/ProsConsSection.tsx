/**
 * P49 B-2 단지 카드 접히는 섹션 "내 조건으로 본 좋은 점·아쉬운 점"(D136·D137) + D-1 [내 AI에게 물어보기](D139).
 * 자리: "왜 이 색이에요?" 바로 위(일반 카드·흐름 카드 ①), 기본 접힘, P48 섹션 올리기 대상(testId dash-sec-proscons).
 * 줄은 domain/prosConsRules(신호등 결과를 그대로 옮김) — 이 화면은 판단하지 않는다. 평형대 매매 건수는 펼칠 때 complex-areas.json을 한 번 받는다(P44 로더).
 */
import { useMemo, useState } from 'react'
import Accordion from '../../../components/dash/Accordion'
import RuleMark from '../../../components/RuleMark'
import TermText from '../../../components/TermText'
import type { FitResult } from '../../../engine/fit'
import type { Trace } from '../../../engine/types'
import { moneyFree, prosConsOf, type ProsCons, type ProsConsFacts, type ProsConsLine } from '../../../domain/prosConsRules'
import { aiConditionSummary, askAiText } from '../../../domain/askAi'
import { answerFactsOf } from '../../../domain/purposeAnswers'
import { ASK_AI_COPY, PROS_CONS_COPY as C, PROS_CONS_LIMIT, prosConsHead } from '../../../lib/prosConsCopy'
import { useConditionProfile } from '../../../lib/conditionProfileStore'
import { openConditionPanel } from '../../../lib/conditionUiStore'
import { FILLED_SOURCES } from '../../../lib/dashCopy'
import { currentConditionLink } from '../../../lib/shareLink'
import { useAnalysisStore } from '../../../store/analysis'
import { openRegulationInspector } from '../state/regulationNav'
import { useCardProsCons, useCardPurpose, useCardPurposeView } from './purposeViewData'

/** 사람·AI가 채운 조건이 하나라도 있는가(기본값·답에서 정함은 세지 않음 — 상단 바 '내 조건 n'과 같은 기준) */
function hasFilledConditions(fields: Record<string, { source: string; value: unknown } | undefined>): boolean {
  return Object.values(fields).some((f) => !!f && FILLED_SOURCES.includes(f.source) && f.value !== null && f.value !== undefined)
}

/**
 * 머리 요약: "좋은 점 n · 아쉬운 점 m". P54: 알아 둘 규칙은 "나에게 중요한 것"으로 옮겨 머리에서도 뺐다. 다른 섹션 요약처럼 **글만**(요약 칸이 말줄임으로 자르므로 안에 요소를 두면
 * 잘린 요소가 창 밖으로 재어진다 — P28 넘침 검사). 시험은 Accordion 요약 칸(dash-sec-proscons-summary)을 본다.
 */
const headText = (pc: ProsCons): string => prosConsHead({ good: pc.good.length, short: pc.short.length, rules: pc.rules.length }, false)

/** 숫자(금액·거리·건수·날짜)는 data-role="name"(글자 예산 pros-cons는 숫자·이름을 뺀 글자, D136), 나머지 글은 쉬운 설명 첫 등장 규칙대로 */
const NUM_RE = /(−?\d[\d,.]*(?:억(?: [\d,]+만)?|만|m|㎡|%|세대|건|년)?)/g
export function NumText({ text }: { text: string }) {
  const parts = text.split(NUM_RE)
  return (
    <>
      {parts.map((s, i) =>
        i % 2 === 1 ? (
          <span key={i} data-role="name">
            {s}
          </span>
        ) : s ? (
          <TermText key={i} text={s} />
        ) : null,
      )}
    </>
  )
}

/** 줄 하나(사실 글·꼭·확인 전 배지·규칙 표식·출처 줄·규제 화면 단추). P54 "나에게 중요한 것"도 같은 모양으로 쓴다 */
export function Line({ l, trace, result, openLabel = C.openSource }: { l: ProsConsLine; trace: Trace | null; result: FitResult; openLabel?: string }) {
  const rules = [
    ...(l.ruleKeys?.length ? (trace?.rules ?? []).filter((r) => l.ruleKeys!.includes(r.rule_key)) : []),
    ...(l.loanRules && result.loan ? result.loan.rules : []),
  ]
  return (
    <li className="text-xs" data-testid="proscons-line" data-key={l.key}>
      <span className="text-ink">
        <NumText text={l.text} />
        {l.must && <span className="ml-1 text-ink-muted">{C.must}</span>}
        {l.badge && (
          <span className="ml-1 rounded-chip bg-warn-bg px-1 text-warn-text" data-testid="proscons-badge">
            {l.badge}
          </span>
        )}
        {rules.length > 0 && <RuleMark rules={rules} testId="proscons-rules" />}
      </span>
      {/* 출처 줄(작은 글, 글자 예산 밖) — 자료 이름은 고유명사(P29 termExceptions data-proper-noun) */}
      <span className="block text-ink-muted" data-role="name" data-proper-noun="" data-testid="proscons-source">
        {C.sourcePrefix}
        {l.source}
        {l.asOf ? ` · ${C.asOfPrefix}${l.asOf}` : ''}
        {l.link && (
          <button
            type="button"
            className="ml-1 text-brand-indigo hover:underline"
            onClick={() => openRegulationInspector(l.link!.docId)}
            data-testid="proscons-open"
          >
            {openLabel}
          </button>
        )}
      </span>
    </li>
  )
}

function Group({ title, lines, limit, testId, trace, result, empty }: { title: string; lines: ProsConsLine[]; limit: number; testId: string; trace: Trace | null; result: FitResult; empty?: string }) {
  const [all, setAll] = useState(false)
  if (!lines.length && !empty) return null
  const shown = all ? lines : lines.slice(0, limit)
  return (
    <div data-testid={testId} data-count={lines.length}>
      <p className="text-xs font-semibold text-ink">{title}</p>
      {lines.length ? (
        <ul className="mt-0.5 space-y-1 pl-2">
          {shown.map((l, i) => (
            <Line key={`${l.key}-${i}`} l={l} trace={trace} result={result} />
          ))}
        </ul>
      ) : (
        <p className="text-xs text-ink-muted">{empty}</p>
      )}
      {!all && lines.length > limit && (
        <button type="button" className="text-xs text-brand-indigo hover:underline" onClick={() => setAll(true)} data-testid={`${testId}-more`}>
          <span data-role="name">{C.more(lines.length - limit)}</span>
        </button>
      )}
    </div>
  )
}

/** 펼친 내용(펼칠 때만 그려진다 — 평형 정보 자료를 이때 받는다) */
function Body({
  result,
  trace,
  facts,
  complexId,
  name,
  dongName,
  point,
}: {
  result: FitResult
  trace: Trace | null
  facts: ProsConsFacts
  complexId: string
  name: string
  dongName: string | null
  point: readonly [number, number] | null
}) {
  const profile = useConditionProfile()
  const stationM = useAnalysisStore((s) => s.preferences.stationM)
  const [copied, setCopied] = useState<string | null>(null)
  // 펼친 줄(평형대 매매 건수·규제 확인한 날) — "나에게 중요한 것"과 같은 자료(purposeViewData)
  const pc = useCardProsCons(result, facts, complexId)
  // P54 5-2 복사 글은 카드에서 보고 있는 목적 탭 기준(화면과 같게). 탭을 고르지 않았으면 전체 목적(unset이면 줄 없음)
  const { tab } = useCardPurpose()
  const { view } = useCardPurposeView({ result, prosCons: pc, point, purpose: tab })
  // P56 D195 그 탭 목적의 답(범주만 — 연·월은 "입력함")
  const answerRow = useAnalysisStore((s) => (tab === 'unset' ? null : s.purposeAnswers[tab]))
  const filled = hasFilledConditions(profile.fields as never)
  const ask = async () => {
    const text = askAiText({
      name,
      dong: dongName ?? '',
      id: complexId,
      conditions: aiConditionSummary(profile, stationM ?? null),
      // P53 3-3 목적 줄(unset이면 없음) · P54 그 목적에서 먼저 볼 규칙 이름 3개
      purpose: tab,
      purposeRules: view.items.map((i) => i.name),
      answers: answerFactsOf(answerRow),
      facts: [...moneyFree(pc.good), ...moneyFree(pc.short)],
      link: (() => {
        try {
          return currentConditionLink()
        } catch {
          return null
        }
      })(),
    })
    try {
      await navigator.clipboard.writeText(text)
      setCopied(ASK_AI_COPY.copied)
    } catch {
      setCopied(ASK_AI_COPY.failed)
    }
  }
  return (
    // 섹션 전체 이름은 영역 이름으로(제목은 글자 예산 12자 안 줄임말) — 맨 아래 고정 문구가 "내가 고른 조건과 비교한 사실"임을 말한다
    <div className="space-y-2" role="region" aria-label={C.fullName} data-testid="proscons-body" data-text-budget="pros-cons">
      {!filled ? (
        <p className="text-xs text-ink" data-testid="proscons-no-conditions">
          {C.noConditions}{' '}
          <button type="button" className="text-brand-indigo hover:underline" onClick={(e) => openConditionPanel(null, null, e.currentTarget)} data-testid="proscons-add">
            {C.addConditions}
          </button>
        </p>
      ) : (
        <>
          {pc.noBudget && (
            <p className="text-xs text-warn-text" data-testid="proscons-no-budget">
              {C.noBudget}
            </p>
          )}
          <Group title={C.good} lines={pc.good} limit={PROS_CONS_LIMIT.good} testId="proscons-good" trace={trace} result={result} empty={C.noGood} />
          <Group title={C.short} lines={pc.short} limit={PROS_CONS_LIMIT.short} testId="proscons-short" trace={trace} result={result} empty={C.noShort} />
          {/* P54 D172 "알아 둘 규칙"은 "나에게 중요한 것" 섹션으로 옮겼다(토지거래허가 줄 = reg_land_permit) */}
          {pc.undetermined.length > 0 && (
            <p className="text-xs text-ink-muted" data-testid="proscons-undetermined">
              {C.undetermined(pc.undetermined)}
            </p>
          )}
        </>
      )}
      <p className="text-xs text-ink-muted" data-testid="proscons-footer">
        {C.footer}
      </p>
      <button
        type="button"
        onClick={() => void ask()}
        aria-describedby={`${complexId}-ask-note`}
        className="rounded-control border border-border px-2 py-1 text-xs hover:bg-white"
        data-testid="ask-ai"
      >
        {ASK_AI_COPY.button}
      </button>
      <span id={`${complexId}-ask-note`} className="sr-only">
        {ASK_AI_COPY.note}
      </span>
      <p className="text-xs text-ink" role="status" aria-live="polite" data-testid="ask-ai-status">
        {copied}
      </p>
    </div>
  )
}

export default function ProsConsSection({
  result,
  trace,
  facts,
  complexId,
  name,
  dongName,
  point = null,
}: {
  result: FitResult
  trace: Trace | null
  facts: ProsConsFacts
  complexId: string
  name: string
  dongName: string | null
  /** 단지 대표점(복사 글의 "먼저 볼 규칙" — 정비사업 판정) */
  point?: readonly [number, number] | null
}) {
  // 머리 개수는 펼치기 전(평형 정보 자료 없이) 계산 — 매매 건수는 줄 글만 바꾸고 개수는 바꾸지 않는다
  const head = useMemo(() => prosConsOf(result, facts), [result, facts])
  const { squeeze = 0 } = useCardPurpose()
  return (
    // P56 D190 ① 카드 글자 예산을 넘으면 머리 요약 줄("좋은 점 n · 아쉬운 점 m")을 숨긴다
    <Accordion title={C.title} summary={squeeze >= 1 ? undefined : headText(head)} testId="dash-sec-proscons" promote>
      <Body result={result} trace={trace} facts={facts} complexId={complexId} name={name} dongName={dongName} point={point} />
    </Accordion>
  )
}
