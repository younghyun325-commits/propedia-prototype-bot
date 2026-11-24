/**
 * P47 B-2 '동별' 탭 '조건 맞춤순' 보기(D125·D126). 숫자는 engine/fitCoverage(classifyAll 결과를 그대로 셈) — 다시 판정하지 않는다.
 * 줄 = 신호등 점 · 단지명(오피스텔이면 작은 글) · 법정동 · "맞음 a/b · n%" · 판정 못함 n. 번호·순위 표시 없음.
 * 범위 = 관심 동(비면 강남구 전체), 범례 신호등 필터를 그대로 적용, 처음 50줄 + [더 보기](50줄씩, 데이터 목록이라 7항목 한도 밖 — D51).
 * 신호등 회색("판단할 자료가 없어요") 단지는 본 목록에서 빼 맨 아래 접힌 묶음 "가격을 판정할 자료가 없는 단지 n곳"(같은 정렬)으로 —
 * 범례에서 회색만 켜면 묶음을 펼친 채로 보인다.
 * 줄 누르기 = '동별' 목록 단지 줄과 같은 동작(그 동으로 들어가고 단지 선택·지도 이동). 보는 줄 수는 탭을 다시 열어도 그대로.
 */
import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { FitDot } from '../../../components/fit/FitBadge'
import { useFitStore } from '../../../lib/fitStore'
import { coverageList, splitCoverage, type CoverageRow } from '../../../engine/fitCoverage'
import { useConditionProfile } from '../../../lib/conditionProfileStore'
import { budgetEmpty } from '../../../domain/pickQuestions'
import { COVERAGE_COPY, COVERAGE_RESULT_ICON, COVERAGE_RESULT_TEXT, coverageRowLabel, coverageUnknownText, coverageValueText } from '../../../lib/coverageCopy'
import { useAppLayer, selectionFor } from '../state/appLayer'
import { enterDong } from '../state/mapScope'
import { useMapStore } from '../state/useMapStore'

import { COVERAGE_PAGE, coverageShown, setCoverageShown } from './coverageShown'

const itemsTitle = (r: CoverageRow) => r.items.map((i) => `${COVERAGE_RESULT_ICON[i.result]} ${i.label} ${COVERAGE_RESULT_TEXT[i.result]}`).join('\n')

function Rows({ rows, nameOf, testId }: { rows: CoverageRow[]; nameOf: Map<string, string>; testId: string }) {
  const points = useAppLayer((s) => s.points)
  const bjd = useAppLayer((s) => s.bjd)
  const selected = useMapStore((s) => s.selected)
  const pick = (r: CoverageRow) => {
    const p = points.find((x) => x.complexId === r.complexId)
    if (bjd !== r.bjd) enterDong(r.bjd)
    if (!p) return
    const st = useMapStore.getState()
    st.select(selectionFor(p))
    st.requestView({ type: 'point', lon: p.lon, lat: p.lat, minZoom: 15 })
  }
  return (
    <ul className="space-y-0.5" aria-label={COVERAGE_COPY.listLabel} data-testid={testId} data-count={rows.length}>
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
              onClick={() => pick(r)}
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

export function CoverageView() {
  const fit = useFitStore((s) => s.fit)
  const profile = useConditionProfile()
  const dongs = useAppLayer((s) => s.dongs)
  const filter = useAppLayer((s) => s.fitFilter)
  const [shown, setShown] = useState(coverageShown)
  const [grayShown, setGrayShown] = useState(COVERAGE_PAGE)
  // 회색 묶음 펼침: 사용자가 누른 값이 있으면 그것, 없으면 회색 필터만 켰을 때 펼침
  const [grayOpenPick, setGrayOpenPick] = useState<boolean | null>(null)
  const interest = (profile.fields['conditions.dongs']?.value as string[] | null | undefined) ?? null
  const rows = useMemo(() => (fit ? coverageList(fit.value, interest) : []), [fit, interest])
  const { main, gray } = useMemo(() => splitCoverage(rows), [rows])
  const visible = useMemo(() => main.filter((r) => !filter.length || filter.includes(r.status)), [main, filter])
  const grayVisible = useMemo(() => gray.filter((r) => !filter.length || filter.includes(r.status)), [gray, filter])
  const nameOf = useMemo(() => new Map(dongs.map((d) => [d.bjd_code, d.name])), [dongs])
  const noBudget = budgetEmpty(profile)
  if (!fit)
    return (
      <p className="text-ink-muted" role="status" data-testid="coverage-loading">
        {COVERAGE_COPY.loading}
      </p>
    )
  const grayOnly = filter.length === 1 && filter[0] === 'gray'
  const grayOpen = grayOpenPick ?? grayOnly
  const scope = interest && interest.length ? COVERAGE_COPY.scopeDongs(interest.length, rows.length) : COVERAGE_COPY.scopeGu(rows.length)
  const more = (n: number) => {
    setCoverageShown(n)
    setShown(n)
  }
  return (
    <div className="space-y-2" data-testid="coverage-view">
      <div className="space-y-0.5 text-xs" data-text-budget="coverage-list" data-testid="coverage-head">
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
      {visible.length === 0 && grayVisible.length === 0 ? (
        <p className="text-xs text-ink-muted" role="status" data-testid="coverage-empty">
          {COVERAGE_COPY.emptyFilter}
        </p>
      ) : (
        <>
          {visible.length > 0 && <Rows rows={visible.slice(0, shown)} nameOf={nameOf} testId="coverage-list" />}
          <More total={visible.length} shown={shown} onMore={() => more(shown + COVERAGE_PAGE)} testId="coverage-more" />
          {grayVisible.length > 0 && (
            <div className="border-t border-border pt-1" data-testid="coverage-gray">
              <button
                type="button"
                aria-expanded={grayOpen}
                aria-controls="coverage-gray-list"
                onClick={() => setGrayOpenPick(!grayOpen)}
                className="flex w-full items-center gap-1 rounded-control px-1 py-1 text-left text-xs text-ink-sub hover:bg-white"
                data-testid="coverage-gray-head"
              >
                {grayOpen ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
                {COVERAGE_COPY.grayGroup(grayVisible.length)}
              </button>
              {grayOpen && (
                <div id="coverage-gray-list">
                  <Rows rows={grayVisible.slice(0, grayShown)} nameOf={nameOf} testId="coverage-gray-list" />
                  <More total={grayVisible.length} shown={grayShown} onMore={() => setGrayShown(grayShown + COVERAGE_PAGE)} testId="coverage-gray-more" />
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
