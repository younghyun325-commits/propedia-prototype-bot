/**
 * P32 C-3 지도 범례(왼쪽 위): "이 색은 지금 조건 기준이에요" + 조건 요약 한 줄 + 네 줄(색·아이콘·화면 말·개수).
 * - 줄을 누르면 그 상태만 보이고 다시 누르면 해제(여러 개 가능, aria-pressed, 키보드 Enter·Space)
 * - 예산이 없으면 맨 위에 "예산을 넣으면 가격도 비교해요 [넣기]"(보유 자산 칩 편집 창)
 * - "판정 기준 보기": 판정 순서 표를 쉬운 말로 푼 창(Esc·바깥 누르기로 닫으면 버튼으로 포커스)
 * 색·아이콘·말은 지도 핀과 같은 상수(lib/fitView fitStyle, config/colors fitStatus).
 * P34 E-2 맨 위 "색 기준 [조건 비교 | 건물 나이]"(aria-pressed, uiPrefs mapColorMode). 건물 나이를 고르면 핀·묶음·범례 줄·개수·필터가 모두 나이 기준
 * (lib/ageView ageStyle, config/colors ageStatus). 조건 비교로 돌아오면 P32 상태 그대로(다시 계산하지 않음).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FIT_COLOR_NAME } from '../../../engine/fit'
import {
  FIT_CRITERIA,
  FIT_CRITERIA_NOTE,
  FIT_CRITERIA_TITLE,
  FIT_LEGEND_HEAD,
  FIT_LEGEND_SCOPE,
  FIT_LEGEND_SCOPE_GU,
  fitNoLocationNote,
  FIT_NO_BUDGET,
  FIT_STATUSES,
  fitStyle,
} from '../../../lib/fitView'
import { FitDot } from '../../../components/fit/FitBadge'
import { requestChipEditor } from '../../../lib/chipEditorRequest'
import { useAppLayer } from '../state/appLayer'
import { ageCountsOf, fitCountsOf, noLocationCountOf, toggleAgeFilter, toggleFitFilter } from './fitLegendModel'
import { MAP_COLOR_MODES, useUiPrefs } from '../../../store/uiPrefs'
import { useAgeStore } from '../../../lib/ageStore'
import { AGE_CLASSES } from '../../../engine/age'
import { AGE_LEGEND_HEAD, AGE_LEGEND_NOTE, COLOR_MODE_GROUP, COLOR_MODE_LABEL, ageBadgeLegendText, ageLabel } from '../../../lib/ageView'
import AgeDot from '../../../components/age/AgeDot'
import RuleMark from '../../../components/RuleMark'
import TermText from '../../../components/TermText'
import type { Insets } from '../map/insets'
import { GlassPanel } from '../ui/GlassPanel'

export function CriteriaDialog({ onClose, anchor }: { onClose: () => void; anchor: HTMLElement | null }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    el?.querySelector<HTMLElement>('button')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && el) {
        e.preventDefault()
        el.querySelector<HTMLElement>('button')?.focus()
      }
    }
    el?.addEventListener('keydown', onKey)
    return () => {
      el?.removeEventListener('keydown', onKey)
      if (anchor?.isConnected) anchor.focus()
    }
  }, [onClose, anchor])
  return createPortal(
    <>
      <div className="fixed inset-0 z-40 bg-ink/20" aria-hidden="true" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fit-criteria-title"
        data-testid="fit-criteria-dialog"
        className="fixed left-1/2 top-16 z-50 max-h-[80vh] w-[min(560px,calc(100vw-32px))] -translate-x-1/2 overflow-y-auto rounded-card bg-white p-5 text-sm shadow-xl"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 id="fit-criteria-title" className="text-lg font-semibold text-ink">
            {FIT_CRITERIA_TITLE}
          </h2>
          <button type="button" onClick={onClose} className="rounded-control px-2 py-1 text-sm text-ink-muted hover:bg-surface" data-testid="fit-criteria-close">
            닫기
          </button>
        </div>
        <p className="mb-3 text-ink-sub">위에서부터 차례로 정해져요.</p>
        <ol className="space-y-3">
          {FIT_CRITERIA.map((c, i) => (
            <li key={c.status} data-testid={`fit-criteria-${c.status}`}>
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <span className="text-ink-muted">{i + 1}.</span>
                <FitDot status={c.status} />
                {FIT_COLOR_NAME[c.status]} · {fitStyle(c.status).label}
              </p>
              <ul className="mt-1 list-disc pl-6 text-ink-sub">
                {c.when.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-ink-muted">{FIT_CRITERIA_NOTE}</p>
      </div>
    </>,
    document.body,
  )
}

/** extra: 신호등 범례 아래 접는 영역(P33 '지도 위 표시', MapView가 넣음) */
export function FitLegend({ insets, extra }: { insets: Insets; extra?: ReactNode }) {
  const points = useAppLayer((s) => s.points)
  const bjd = useAppLayer((s) => s.bjd)
  const filter = useAppLayer((s) => s.fitFilter)
  const noBudget = useAppLayer((s) => s.noBudget)
  const line = useAppLayer((s) => s.conditionLine)
  const noLocation = useAppLayer((s) => s.noLocation)
  // 창이 1024px보다 좁으면(하단 시트 단계) 접힌 채로 시작해 시트와 겹치지 않게
  const [open, setOpen] = useState(() => typeof window === 'undefined' || (window.innerWidth || 1280) >= 1024)
  const [criteria, setCriteria] = useState<HTMLElement | null>(null)
  const mode = useUiPrefs((s) => s.mapColorMode)
  const setMode = useUiPrefs((s) => s.setMapColorMode)
  const ages = useAgeStore((s) => s.ages)
  const ageFilter = useAppLayer((s) => s.ageFilter)
  // P38 C-2 첫 방문 카드가 같은 자리(보이는 지도 왼쪽 위)에 있으면 그 높이만큼 아래에서 시작(겹치지 않게)
  const overlayH = useAppLayer((s) => (s.dashOverlay ? s.dashOverlayH : 0))
  if (!points.length) return null
  const counts = fitCountsOf(points, bjd)
  const aCounts = ageCountsOf(points, bjd)
  const unlocated = noLocationCountOf(noLocation, bjd)
  const top = insets.top + 8 + (overlayH ? overlayH + 8 : 0)
  return (
    <GlassPanel
      className="absolute z-10 w-[min(260px,calc(100%-24px))] p-2 text-xs"
      // P33: 지도 위 표시까지 펼쳐도 아래 패널(하단 시트·인스펙터)과 겹치지 않게 보이는 지도 높이 안에서 스크롤
      style={{ top, left: insets.left + 8, borderRadius: 12, maxHeight: `calc(100% - ${top + insets.bottom + 8}px)`, overflowY: 'auto' }}
      data-testid="fit-legend"
      aria-label="단지 색 범례"
    >
      <div role="group" aria-label={COLOR_MODE_GROUP} className="mb-1.5 flex items-center gap-1" data-testid="color-mode">
        <span className="shrink-0 whitespace-nowrap text-ink-muted">{COLOR_MODE_GROUP}</span>
        {MAP_COLOR_MODES.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={`shrink-0 whitespace-nowrap rounded-control px-2 py-1 font-semibold ${mode === m ? 'bg-white text-ink ring-1 ring-ink/50' : 'text-ink-sub hover:bg-white/70'}`}
            data-testid={`color-mode-${m}`}
          >
            {COLOR_MODE_LABEL[m]}
          </button>
        ))}
      </div>
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold text-ink" data-testid="legend-head">{mode === 'age' ? AGE_LEGEND_HEAD : FIT_LEGEND_HEAD}</p>
        <button
          type="button"
          className="shrink-0 whitespace-nowrap rounded-control px-1.5 py-0.5 text-ink-sub hover:bg-white"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          data-testid="fit-legend-toggle"
        >
          {open ? '접기' : '펴기'}
        </button>
      </div>
      {open && mode === 'age' && (
        <>
          <ul className="mt-1 space-y-0.5" aria-label="건물 나이로 거르기">
            {AGE_CLASSES.map((c) => {
              const on = ageFilter.includes(c)
              return (
                <li key={c}>
                  <button
                    type="button"
                    aria-pressed={on}
                    className={`flex w-full items-center gap-1.5 rounded-control px-1.5 py-1 text-left ${on ? 'bg-white ring-1 ring-ink/40' : 'hover:bg-white/70'} ${ageFilter.length && !on ? 'opacity-60' : ''}`}
                    onClick={() => useAppLayer.setState({ ageFilter: toggleAgeFilter(useAppLayer.getState().ageFilter, c) })}
                    data-testid={`age-legend-${c}`}
                    data-count={aCounts[c]}
                  >
                    <AgeDot cls={c} />
                    <span className="flex-1 text-ink">{ageLabel(c, ages?.thresholds ?? null)}</span>
                    <span className="font-semibold text-ink">{aCounts[c]}곳</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="mt-0.5 flex flex-wrap items-center text-ink-muted" data-testid="age-legend-rules">
            연한은 사용승인일부터 센 해예요
            <RuleMark rules={ages?.rules} testId="age-legend-rule-mark" />
          </p>
          <p className="mt-0.5 text-ink-muted" data-testid="age-legend-note">
            <TermText text={AGE_LEGEND_NOTE} />
          </p>
          {ages && (
            <p className="mt-0.5 text-ink-muted" data-testid="age-legend-source">
              기준일 {ages.asOf} · 출처(건축물대장·GIS건물통합정보 등)는 단지를 누르면 보여요
            </p>
          )}
          <p className="mt-0.5 text-ink-muted">{bjd ? FIT_LEGEND_SCOPE : FIT_LEGEND_SCOPE_GU}</p>
          {unlocated > 0 && <p className="mt-0.5 text-xs text-ink-muted">{fitNoLocationNote(unlocated)}</p>}
          {ageFilter.length > 0 && <p className="mt-0.5 text-ink-muted">고른 색만 보여요. 줄을 다시 누르면 풀려요</p>}
        </>
      )}
      {open && mode === 'fit' && (
        <>
          {line && (
            <p className="mt-0.5 text-ink-muted" data-testid="fit-legend-line">
              {line}
            </p>
          )}
          {noBudget && (
            <p className="mt-1 flex flex-wrap items-center gap-1 rounded-control bg-white/80 px-2 py-1 text-ink" data-testid="fit-legend-no-budget">
              {FIT_NO_BUDGET}
              <button
                type="button"
                className="whitespace-nowrap rounded-control border border-primary-border px-2 py-0.5 font-semibold text-primary-ink"
                onClick={() => requestChipEditor('funding.totalAssetsMan')}
                data-testid="fit-legend-budget"
              >
                넣기
              </button>
            </p>
          )}
          <ul className="mt-1 space-y-0.5" aria-label="색으로 거르기">
            {FIT_STATUSES.map((s) => {
              const on = filter.includes(s)
              return (
                <li key={s}>
                  <button
                    type="button"
                    aria-pressed={on}
                    className={`flex w-full items-center gap-1.5 rounded-control px-1.5 py-1 text-left ${on ? 'bg-white ring-1 ring-ink/40' : 'hover:bg-white/70'} ${filter.length && !on ? 'opacity-60' : ''}`}
                    onClick={() => useAppLayer.setState({ fitFilter: toggleFitFilter(useAppLayer.getState().fitFilter, s) })}
                    data-testid={`fit-legend-${s}`}
                    data-count={counts[s]}
                  >
                    <FitDot status={s} />
                    <span className="flex-1 text-ink">{fitStyle(s).label}</span>
                    <span className="font-semibold text-ink">{counts[s]}곳</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="mt-0.5 text-ink-muted" data-testid="fit-legend-scope">
            {bjd ? FIT_LEGEND_SCOPE : FIT_LEGEND_SCOPE_GU}
          </p>
          {unlocated > 0 && (
            <p className="mt-0.5 text-xs text-ink-muted" data-testid="fit-legend-unlocated" data-count={unlocated}>
              {fitNoLocationNote(unlocated)}
            </p>
          )}
          {filter.length > 0 && (
            <p className="mt-0.5 text-ink-muted" data-testid="fit-legend-filtered">
              고른 색만 보여요. 줄을 다시 누르면 풀려요
            </p>
          )}
          {ages?.thresholds && (
            <p className="mt-0.5 flex flex-wrap items-center text-ink-muted" data-testid="age-badge-legend">
              {ageBadgeLegendText(ages.thresholds)}
              <RuleMark rules={ages.rules} testId="age-badge-rule-mark" />
            </p>
          )}
          <button
            type="button"
            className="mt-1 whitespace-nowrap text-xs font-semibold text-primary-ink underline-offset-2 hover:underline"
            aria-haspopup="dialog"
            onClick={(e) => setCriteria(e.currentTarget)}
            data-testid="fit-criteria-open"
          >
            판정 기준 보기
          </button>
        </>
      )}
      {extra}
      {criteria && <CriteriaDialog anchor={criteria} onClose={() => setCriteria(null)} />}
    </GlassPanel>
  )
}
