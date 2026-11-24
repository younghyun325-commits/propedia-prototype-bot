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
import { ASK_AI_COPY, PROS_CONS_COPY as C, PROS_CONS_LIMIT } from '../../../lib/prosConsCopy'
import { complexAreasLoader } from '../../../data/loadComplexAreas'
import { useConditionProfile } from '../../../lib/conditionProfileStore'
import { openConditionPanel } from '../../../lib/conditionUiStore'
import { FILLED_SOURCES } from '../../../lib/dashCopy'
import { currentConditionLink } from '../../../lib/shareLink'
import { useAnalysisStore } from '../../../store/analysis'
import { openRegulationInspector } from '../state/regulationNav'
import { regulationsLoader } from '../../../data/loadRegulations'
import { docIdForRegulation } from '../../../config/regulationLinks'

const LAND_PERMIT_ID = 'land-permit-seoul-apt' as const

/** 사람·AI가 채운 조건이 하나라도 있는가(기본값·답에서 정함은 세지 않음 — 상단 바 '내 조건 n'과 같은 기준) */
function hasFilledConditions(fields: Record<string, { source: string; value: unknown } | undefined>): boolean {
  return Object.values(fields).some((f) => !!f && FILLED_SOURCES.includes(f.source) && f.value !== null && f.value !== undefined)
}

/** 머리 요약: "좋은 점 n · 아쉬운 점 m"(+ " · 알아 둘 규칙 k"). 숫자는 data-role="name"(글자 예산 밖) */
export function ProsConsHead({ pc, withRules }: { pc: ProsCons; withRules: boolean }) {
  const n = (v: number) => <span data-role="name">{v}</span>
  return (
    <span data-testid="proscons-head">
      {C.headParts.good} {n(pc.good.length)} · {C.headParts.short} {n(pc.short.length)}
      {withRules && pc.rules.length > 0 && (
        <>
          {' · '}
          {C.headParts.rules} {n(pc.rules.length)}
        </>
      )}
    </span>
  )
}

/** 숫자(금액·거리·건수·날짜)는 data-role="name"(글자 예산 pros-cons는 숫자·이름을 뺀 글자, D136), 나머지 글은 쉬운 설명 첫 등장 규칙대로 */
const NUM_RE = /(−?\d[\d,.]*(?:억(?: [\d,]+만)?|만|m|㎡|%|세대|건|년)?)/g
function NumText({ text }: { text: string }) {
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

function Line({ l, trace, result }: { l: ProsConsLine; trace: Trace | null; result: FitResult }) {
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
            {C.openSource}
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
function Body({ result, trace, facts, complexId, name, dongName }: { result: FitResult; trace: Trace | null; facts: ProsConsFacts; complexId: string; name: string; dongName: string | null }) {
  const areas = complexAreasLoader.useData()
  const profile = useConditionProfile()
  const stationM = useAnalysisStore((s) => s.preferences.stationM)
  const [copied, setCopied] = useState<string | null>(null)
  const bandSales = useMemo(() => {
    const rows = areas.data?.complexes[complexId]?.areas
    if (!rows || !result.band) return null
    return rows.filter((a) => a.band === result.band).reduce((s, a) => s + a.sale, 0)
  }, [areas.data, complexId, result.band])
  // 신호등 규제 줄은 토지거래허가(P32 regulationOfFor) 하나 — 그 규제의 확인한 날·규제 화면 문서
  const regs = regulationsLoader.useData()
  const regAsOf = regs.data?.regulations.find((r) => r.id === LAND_PERMIT_ID)?.asOf ?? null
  const pc = useMemo(
    () =>
      prosConsOf(result, {
        ...facts,
        bandSales,
        tradeAsOf: facts.tradeAsOf ?? areas.data?.period.to ?? null,
        regulation: facts.regulation ?? { docId: docIdForRegulation(LAND_PERMIT_ID), asOf: regAsOf },
      }),
    [result, facts, bandSales, areas.data, regAsOf],
  )
  const filled = hasFilledConditions(profile.fields as never)
  const ask = async () => {
    const text = askAiText({
      name,
      dong: dongName ?? '',
      id: complexId,
      conditions: aiConditionSummary(profile, stationM ?? null),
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
          <Group title={C.rules} lines={pc.rules} limit={PROS_CONS_LIMIT.rules} testId="proscons-rules-list" trace={trace} result={result} />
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
  withRules = true,
}: {
  result: FitResult
  trace: Trace | null
  facts: ProsConsFacts
  complexId: string
  name: string
  dongName: string | null
  /** 머리 요약에 알아 둘 규칙 수까지(인스펙터 글자 예산이 넘으면 false) */
  withRules?: boolean
}) {
  // 머리 개수는 펼치기 전(평형 정보 자료 없이) 계산 — 매매 건수는 줄 글만 바꾸고 개수는 바꾸지 않는다
  const head = useMemo(() => prosConsOf(result, facts), [result, facts])
  return (
    <Accordion title={C.title} summary={<ProsConsHead pc={head} withRules={withRules} />} testId="dash-sec-proscons" promote>
      <Body result={result} trace={trace} facts={facts} complexId={complexId} name={name} dongName={dongName} />
    </Accordion>
  )
}
