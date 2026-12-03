/**
 * P47 B-2 '동별' 탭 '조건 맞춤순' 보기(D125·D126). 숫자는 engine/fitCoverage(classifyAll 결과를 그대로 셈) — 다시 판정하지 않는다.
 * 줄 = 신호등 점 · 단지명(오피스텔이면 작은 글) · 법정동 · "맞음 a/b · n%" · 판정 못함 n. 번호·순위 표시 없음.
 * 범위 = 관심 동(비면 강남구 전체), 범례 신호등 필터를 그대로 적용, 묶음마다 처음 50줄 + [더 보기](50줄씩, 데이터 목록이라 7항목 한도 밖 — D51).
 * P48 D128 본 목록은 가격 결과로 세 묶음: "가격이 맞아요"(펼침) · "가격 확인이 필요해요"(펼침) · "가격이 안 맞아요"(접힘). 묶음 안 정렬은 D126 그대로,
 * 필터 뒤 0곳인 묶음은 머리를 숨긴다. 묶음 접힘은 저장하지 않는다.
 * 가격 세 묶음 밖 단지(신호등 회색 + 가격 줄이 없는 단지)는 맨 아래 까닭 묶음 셋(P49 D135: 고른 평형대 거래 없음 → 시세 추정 없음 → 판단할 자료 없음,
 * 모두 기본 접힘, 0곳은 숨김, 같은 정렬)으로 — 범례에서 회색만 켜면 ③을 펼친 채로 보인다.
 * 줄 누르기 = 단지 고르는 길 하나(P48 focusComplex: 그 동으로 들어가고 단지 선택·지도 이동). 보는 줄 수는 탭을 다시 열어도 그대로.
 */
import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { FitDot } from '../../../components/fit/FitBadge'
import { useFitStore } from '../../../lib/fitStore'
import { BOTTOM_REASONS, coverageList, groupByPrice, PRICE_GROUPS, type BottomReason, type CoverageRow, type PriceGroup } from '../../../engine/fitCoverage'
import { useConditionProfile } from '../../../lib/conditionProfileStore'
import { budgetEmpty } from '../../../domain/pickQuestions'
import { BOTTOM_GROUP_TEXT, COVERAGE_COPY, PRICE_GROUP_TEXT, COVERAGE_RESULT_ICON, COVERAGE_RESULT_TEXT, coverageRowLabel, coverageUnknownText, coverageValueText } from '../../../lib/coverageCopy'
import { useAppLayer, selectionFor } from '../state/appLayer'
import { useMapStore } from '../state/useMapStore'
import { focusComplex } from '../state/focusComplex'

import { COVERAGE_PAGE, coverageShown, setCoverageShown } from './coverageShown'

const itemsTitle = (r: CoverageRow) => r.items.map((i) => `${COVERAGE_RESULT_ICON[i.result]} ${i.label} ${COVERAGE_RESULT_TEXT[i.result]}`).join('\n')

function Rows({ rows, nameOf, testId }: { rows: CoverageRow[]; nameOf: Map<string, string>; testId: string }) {
  const points = useAppLayer((s) => s.points)
  const selected = useMapStore((s) => s.selected)
  return (
    <ul className="space-y-0.5" aria-label={COVERAGE_COPY.listLabel} data-testid={testId} data-coverage-list="" data-count={rows.length}>
      {rows.map((r) => {
        const p = points.find((x) => x.complexId === r.complexId)
        const sel = p ? selectionFor(p) : null
        const current = !!selected && !!sel && selected.kind === sel.kind && selected.id === sel.id
        const dong = nameOf.get(r.bjd) ?? r.bjd
        const unknown = coverageUnknownText(r.unknown)
        return (
          <li key={r.complexId}>
            <button
              type="button"
              onClick={() => focusComplex(r.complexId, { from: 'coverage' })}
              aria-current={current ? 'true' : undefined}
              aria-label={coverageRowLabel(r.name, dong, r)}
              title={itemsTitle(r)}
              className={`flex w-full min-w-0 items-center gap-2 rounded-control px-2 py-1 text-left text-xs hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-indigo ${current ? 'bg-brand-indigo/10' : ''}`}
              data-testid={`coverage-row-${r.complexId}`}
              data-status={r.status}
              data-met={r.met}
              data-total={r.total}
              data-unknown={r.unknown}
            >
              <FitDot status={r.status} size={16} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm" data-role="name">
                  {r.name}
                  {r.assetType === 'officetel' && <span className="ml-1 text-xs text-ink-muted">{COVERAGE_COPY.officetel}</span>}
                </span>
                <span className="block truncate text-ink-muted" data-role="name">
                  {dong}
                </span>
              </span>
              <span className="shrink-0 text-right tabular-nums" data-role="name">
                <span className="block text-ink" data-testid="coverage-value">
                  {coverageValueText(r)}
                </span>
                {unknown && <span className="block text-ink-muted">{unknown}</span>}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** 줄 수 페이지(처음 50 + 더 보기 50) */
function More({ total, shown, onMore, testId }: { total: number; shown: number; onMore: () => void; testId: string }) {
  if (total <= shown) return null
  return (
    <button type="button" onClick={onMore} className="text-xs text-brand-indigo hover:underline" data-testid={testId} data-role="name">
      {COVERAGE_COPY.more(Math.min(COVERAGE_PAGE, total - shown))}
    </button>
  )
}

/** P48 D128 가격 묶음 하나(머리 = 이름 + "n곳", aria-expanded). ③ "가격이 안 맞아요"는 기본 접힘 */
function PriceGroupBlock({ g, rows, nameOf }: { g: PriceGroup; rows: CoverageRow[]; nameOf: Map<string, string> }) {
  const [open, setExpanded] = useState(g !== 'unmet')
  const [shown, setShown] = useState(() => coverageShown(g))
  const listId = `coverage-group-${g}-list`
  const more = () => {
    const n = shown + COVERAGE_PAGE
    setCoverageShown(n, g)
    setShown(n)
  }
  return (
    <div data-testid={`coverage-group-${g}`} data-count={rows.length} data-open={open ? '1' : '0'}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-1 rounded-control px-1 py-1 text-left text-xs font-semibold text-ink hover:bg-white"
        data-testid={`coverage-group-${g}-head`}
      >
        {open ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
        <span>{PRICE_GROUP_TEXT[g]}</span>
        <span className="font-normal text-ink-muted tabular-nums" data-role="name">
          {COVERAGE_COPY.priceGroupCount(rows.length)}
        </span>
      </button>
      {open && (
        <div id={listId}>
          <Rows rows={rows.slice(0, shown)} nameOf={nameOf} testId={`coverage-list-${g}`} />
          <More total={rows.length} shown={shown} onMore={more} testId={`coverage-more-${g}`} />
        </div>
      )}
    </div>
  )
}

/**
 * P49 D135 맨 아래 까닭 묶음 하나(기본 접힘, 펼침은 저장하지 않음). 범례에서 회색만 켜면 ③ "판단할 자료가 없는 단지"는 펼친 채로 시작
 * (사용자가 누르면 그 값). 머리 = 이름 + "n곳"(숫자는 data-role="name").
 */
function BottomGroupBlock({ r, rows, nameOf, autoOpen }: { r: BottomReason; rows: CoverageRow[]; nameOf: Map<string, string>; autoOpen: boolean }) {
  const [pick, setPick] = useState<boolean | null>(null)
  const [shown, setShown] = useState(COVERAGE_PAGE)
  const open = pick ?? autoOpen
  const listId = `coverage-bottom-${r}-list`
  return (
    <div data-testid={`coverage-bottom-${r}`} data-count={rows.length} data-open={open ? '1' : '0'}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setPick(!open)}
        className="flex w-full items-center gap-1 rounded-control px-1 py-1 text-left text-xs text-ink-sub hover:bg-white"
        data-testid={`coverage-bottom-${r}-head`}
      >
        {open ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
        <span>{BOTTOM_GROUP_TEXT[r]}</span>
        <span className="tabular-nums" data-role="name">
          {COVERAGE_COPY.priceGroupCount(rows.length)}
        </span>
      </button>
      {open && (
        <div id={listId}>
          <Rows rows={rows.slice(0, shown)} nameOf={nameOf} testId={listId} />
          <More total={rows.length} shown={shown} onMore={() => setShown(shown + COVERAGE_PAGE)} testId={`coverage-bottom-${r}-more`} />
        </div>
      )}
    </div>
  )
}

export function CoverageView() {
  const fit = useFitStore((s) => s.fit)
  const profile = useConditionProfile()
  const dongs = useAppLayer((s) => s.dongs)
  const filter = useAppLayer((s) => s.fitFilter)
  const interest = (profile.fields['conditions.dongs']?.value as string[] | null | undefined) ?? null
  const rows = useMemo(() => (fit ? coverageList(fit.value, interest) : []), [fit, interest])
  const shownRows = useMemo(() => rows.filter((r) => !filter.length || filter.includes(r.status)), [rows, filter])
  const groups = useMemo(() => groupByPrice(shownRows), [shownRows])
  const nameOf = useMemo(() => new Map(dongs.map((d) => [d.bjd_code, d.name])), [dongs])
  const noBudget = budgetEmpty(profile)
  if (!fit)
    return (
      <p className="text-ink-muted" role="status" data-testid="coverage-loading">
        {COVERAGE_COPY.loading}
      </p>
    )
  const grayOnly = filter.length === 1 && filter[0] === 'gray'
  const scope = interest && interest.length ? COVERAGE_COPY.scopeDongs(interest.length, rows.length) : COVERAGE_COPY.scopeGu(rows.length)
  const mainCount = groups.met.length + groups.check.length + groups.unmet.length
  return (
    <div className="space-y-2" data-testid="coverage-view">
      {/* P48 D128 글자 예산 coverage-list = 머리 + 가격 묶음 머리 글자(숫자는 data-role="name"으로 뺌) */}
      <div className="space-y-2" data-text-budget="coverage-list">
        <div className="space-y-0.5 text-xs" data-testid="coverage-head">
          <p className="text-ink" data-testid="coverage-head-text">
            {COVERAGE_COPY.head}
          </p>
          <p className="text-ink" data-testid="coverage-head-unknown">
            {COVERAGE_COPY.headUnknown}
          </p>
          <p className="text-ink-muted" data-testid="coverage-scope">
            {scope}
          </p>
          {noBudget && (
            <p className="text-warn-text" data-testid="coverage-no-budget">
              {COVERAGE_COPY.noBudget}
            </p>
          )}
        </div>
        {mainCount > 0 && (
          <div className="space-y-1" role="group" aria-label={COVERAGE_COPY.priceGroupsLabel} data-testid="coverage-groups">
            {PRICE_GROUPS.map((g) => (groups[g].length ? <PriceGroupBlock key={g} g={g} rows={groups[g]} nameOf={nameOf} /> : null))}
          </div>
        )}
      </div>
      {mainCount === 0 && groups.gray.length === 0 ? (
        <p className="text-xs text-ink-muted" role="status" data-testid="coverage-empty">
          {COVERAGE_COPY.emptyFilter}
        </p>
      ) : (
        groups.gray.length > 0 && (
          <div className="space-y-0.5 border-t border-border pt-1" role="group" aria-label={COVERAGE_COPY.bottomGroupsLabel} data-testid="coverage-bottom">
            {BOTTOM_REASONS.map((r) =>
              groups.bottom[r].length ? <BottomGroupBlock key={r} r={r} rows={groups.bottom[r]} nameOf={nameOf} autoOpen={grayOnly && r === 'no_data'} /> : null,
            )}
          </div>
        )
      )}
    </div>
  )
}
