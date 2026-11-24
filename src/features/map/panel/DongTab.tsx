/**
 * P39 E 대시보드 왼쪽 '동별' 탭(기본 탭). 숫자는 모두 domain/dongCounts.ts selectDongCounts 하나(lib/dongCountsStore useDongCounts) —
 * 동 배지·지도 핀 색과 같은 결과다. 점수·순위·추천 없음: 정렬은 가나다(기본) | 초록 많은 순(나이 기준이면 새 건물 많은 순), 같은 수는 가나다.
 * - 강남구 전체: StatTile(조건에 맞아요·확인이 필요해요 — 나이 기준이면 나이 3단계) + "그 밖 n곳" 접기 + 동 목록(줄 = 동 들어가기, 끝 작은 펼침 = 빨강·회색 수).
 *   동 목록은 데이터 목록이라 패널 7항목 한도에서 뺀다(D51) — 줄마다 동 이름 + 숫자만.
 * - 동 범위: 경로 "강남구 전체 › 역삼동"(강남구 전체를 누르면 돌아감) + 그 동 StatTile + 색별 단지 묶음(Accordion, 초록 → 노랑 → 빨강 → 회색,
 *   기본으로 초록만 열림 — 초록이 0이면 노랑, 둘 다 0이면 모두 접힘). 묶음 안 단지는 가나다순 7곳 + [n곳 더 보기]. 이웃 동 버튼 없음.
 * - 조건이 없으면 동마다 "단지 n곳"만 + 한 줄 안내 + [질문으로 채우기](첫 방문 카드와 같은 모달).
 */
import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import StatTile from '../../../components/dash/StatTile'
import Accordion from '../../../components/dash/Accordion'
import { useDongCounts } from '../../../lib/dongCountsStore'
import { defaultOpenCat, sortDongs, type DongCounts, type DongMember, type DongSort } from '../../../domain/dongCounts'
import { TEXT_BUDGET } from '../../../config/textBudget'
import { useAppLayer, selectionFor } from '../state/appLayer'
import { enterDong, exitToGu } from '../state/mapScope'
import { useMapStore } from '../state/useMapStore'
import { useAgeStore } from '../../../lib/ageStore'
import { fitStyle } from '../../../lib/fitView'
import { ageStyle } from '../../../lib/ageView'
import type { AgeClass } from '../../../engine/age'
import type { FitStatus } from '../../../engine/fit'
import { catName, shownCats } from '../map/dongBadges'
import { DONG_COPY, dongSortLabel } from '../../../lib/dongCopy'
import { gangnamLoaders } from '../../../data/loadGangnam'
import { useUiPrefs } from '../../../store/uiPrefs'
import { COVERAGE_COPY } from '../../../lib/coverageCopy'
import { CoverageView } from './CoverageView'

const colorOf = (mode: DongCounts['mode'], cat: string): string => (mode === 'age' ? ageStyle(cat as AgeClass).fill : fitStyle(cat as FitStatus).fill)

function Dot({ color }: { color: string }) {
  return <span aria-hidden="true" className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
}

/** 그 밖(조건 비교: 빨강·회색 / 나이: 날짜 없음) */
const restCats = (mode: DongCounts['mode']): string[] => (mode === 'age' ? ['unknown'] : ['red', 'gray'])

function Tiles({ counts, c, filled, testId, rest: showRest = true }: { counts: DongCounts; c: Record<string, number> & { total: number }; filled: boolean; testId: string; rest?: boolean }) {
  const th = useAgeStore((s) => s.ages?.thresholds ?? null)
  const mode = counts.mode
  if (!filled && mode === 'fit')
    return (
      <div className="grid grid-cols-1 gap-1.5" data-testid={`${testId}-tiles`}>
        <StatTile label={DONG_COPY.complexes} value={`${c.total}곳`} testId={`${testId}-total`} />
      </div>
    )
  const cats = shownCats(mode)
  const rest = restCats(mode).reduce((a, k) => a + (c[k] ?? 0), 0)
  return (
    <div className="space-y-1.5">
      <div className={`grid gap-1.5 ${cats.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`} data-testid={`${testId}-tiles`}>
        {cats.map((cat) => (
          <StatTile key={cat} label={catName(cat, mode, th)} value={c[cat] ?? 0} testId={`${testId}-tile-${cat}`} />
        ))}
      </div>
      {showRest && (
      <Accordion title={DONG_COPY.rest(rest)} testId={`${testId}-rest`}>
        <ul className="space-y-0.5 text-xs">
          {restCats(mode).map((cat) => (
            <li key={cat} className="flex items-center gap-1.5" data-testid={`${testId}-rest-${cat}`} data-count={c[cat] ?? 0}>
              <Dot color={colorOf(mode, cat)} />
              <span className="flex-1">{catName(cat, mode, th)}</span>
              <span className="tabular-nums">{c[cat] ?? 0}곳</span>
            </li>
          ))}
        </ul>
      </Accordion>
      )}
    </div>
  )
}

/** 줄의 숫자(색 점 + 수). 조건이 없으면 "단지 n" */
function RowCounts({ counts, c, filled }: { counts: DongCounts; c: Record<string, number> & { total: number }; filled: boolean }) {
  if (!filled && counts.mode === 'fit') return <span className="tabular-nums">{DONG_COPY.complexCount(c.total)}</span>
  return (
    <span className="flex items-center gap-1.5 tabular-nums">
      {shownCats(counts.mode).map((cat) => (
        <span key={cat} className="inline-flex items-center gap-0.5" data-cat={cat} data-count={c[cat] ?? 0}>
          <Dot color={colorOf(counts.mode, cat)} />
          {c[cat] ?? 0}
        </span>
      ))}
    </span>
  )
}

function DongRow({ code, name, counts, filled, hovered }: { code: string; name: string; counts: DongCounts; filled: boolean; hovered: boolean }) {
  const [open, setOpen] = useState(false)
  const th = useAgeStore((s) => s.ages?.thresholds ?? null)
  const c = counts.byDong[code]!
  const aria = [name, ...(filled || counts.mode === 'age' ? shownCats(counts.mode).map((k) => `${catName(k, counts.mode, th)} ${c[k] ?? 0}곳`) : [DONG_COPY.complexCount(c.total)])].join(', ')
  return (
    <li
      className={`rounded-control ${hovered ? 'bg-brand-indigo/10 ring-1 ring-brand-indigo/40' : ''}`}
      data-testid={`dong-row-${code}`}
      data-hover={hovered ? '1' : '0'}
      onMouseEnter={() => useAppLayer.setState({ hoverDong: code })}
      onMouseLeave={() => useAppLayer.getState().hoverDong === code && useAppLayer.setState({ hoverDong: null })}
    >
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => enterDong(code)}
          onFocus={() => useAppLayer.setState({ hoverDong: code })}
          onBlur={() => useAppLayer.getState().hoverDong === code && useAppLayer.setState({ hoverDong: null })}
          aria-label={aria}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-control px-2 py-1.5 text-left hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-indigo"
          data-testid={`dong-enter-${code}`}
        >
          <span className="min-w-0 flex-1 truncate text-sm" title={name} data-role="name">
            {name}
          </span>
          <span className="shrink-0 text-xs text-ink-muted">
            <RowCounts counts={counts} c={c} filled={filled} />
          </span>
          <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-ink-muted" />
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={DONG_COPY.expandAria(name)}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-ink-muted hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-indigo"
          data-testid={`dong-expand-${code}`}
        >
          <ChevronDown size={14} aria-hidden="true" className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && (
        <ul className="mb-1 ml-2 space-y-0.5 px-2 text-xs text-ink-muted" data-testid={`dong-rest-${code}`}>
          {restCats(counts.mode).map((cat) => (
            <li key={cat} className="flex items-center gap-1.5" data-cat={cat} data-count={c[cat] ?? 0}>
              <Dot color={colorOf(counts.mode, cat)} />
              <span className="flex-1">{catName(cat, counts.mode, th)}</span>
              <span className="tabular-nums">{c[cat] ?? 0}곳</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

function GuView({ counts, filled }: { counts: DongCounts; filled: boolean }) {
  const dongs = useAppLayer((s) => s.dongs)
  const hover = useAppLayer((s) => s.hoverDong)
  const openQuestions = useAppLayer((s) => s.openQuestions)
  const openAiFill = useAppLayer((s) => s.openAiFill)
  const [sort, setSort] = useState<DongSort>('name')
  const list = useMemo(() => sortDongs(dongs.map((d) => ({ code: d.bjd_code, name: d.name })), counts, sort), [dongs, counts, sort])
  const showSort = filled || counts.mode === 'age'
  return (
    <div className="space-y-2" data-testid="dong-tab" data-scope="gu">
      {!filled && counts.mode === 'fit' && (
        <div className="space-y-1 rounded-control bg-white/60 p-2 text-xs" data-testid="dong-nocond">
          <p>{DONG_COPY.noConditions}</p>
          <div className="flex flex-wrap gap-1">
            {openQuestions && (
              <button type="button" onClick={openQuestions} className="shrink-0 whitespace-nowrap rounded-control bg-brand-indigo px-2.5 py-1 font-semibold text-white" data-testid="dong-nocond-fill">
                {DONG_COPY.fill}
              </button>
            )}
            {openAiFill && (
              <button
                type="button"
                onClick={openAiFill}
                className="shrink-0 whitespace-nowrap rounded-control border border-primary-border bg-white px-2.5 py-1 font-semibold text-primary-ink"
                data-testid="dong-nocond-ai"
              >
                {DONG_COPY.aiFill}
              </button>
            )}
          </div>
        </div>
      )}
      <Tiles counts={counts} c={counts.total} filled={filled} testId="dong-gu" />
      {showSort && (
        <div role="group" aria-label={DONG_COPY.sortGroup} className="flex gap-1 text-xs" data-testid="dong-sort">
          {(['name', 'most'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={sort === k}
              onClick={() => setSort(k)}
              className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 ${sort === k ? 'border-brand-indigo bg-brand-indigo/10 font-semibold' : 'border-border'}`}
              data-testid={`dong-sort-${k}`}
            >
              {dongSortLabel(k, counts.mode)}
            </button>
          ))}
        </div>
      )}
      <ul className="space-y-0.5" data-testid="dong-list" aria-label={DONG_COPY.listLabel}>
        {list.map((d) => (
          <DongRow key={d.code} code={d.code} name={d.name} counts={counts} filled={filled} hovered={hover === d.code} />
        ))}
      </ul>
      {counts.unknown.total > 0 && (
        <p className="text-xs text-ink-muted" data-testid="dong-unknown" data-count={counts.unknown.total}>
          {DONG_COPY.unknown(counts.unknown.total)}
        </p>
      )}
    </div>
  )
}

function MemberGroup({ cat, members, counts, open, year }: { cat: string; members: DongMember[]; counts: DongCounts; open: boolean; year: (id: string) => number | null }) {
  const th = useAgeStore((s) => s.ages?.thresholds ?? null)
  const points = useAppLayer((s) => s.points)
  const noLocation = useAppLayer((s) => s.noLocation)
  const selected = useMapStore((s) => s.selected)
  const [all, setAll] = useState(false)
  const max = TEXT_BUDGET.itemsMax
  const shown = all ? members : members.slice(0, max)
  const name = catName(cat, counts.mode, th)
  // 줄을 누르면 단지 선택 + 인스펙터 + 지도 이동(줌은 그대로, 15 미만이면 15)
  const pick = (m: DongMember) => {
    const p = points.find((x) => x.complexId === m.id)
    if (!p) return
    const st = useMapStore.getState()
    st.select(selectionFor(p))
    st.requestView({ type: 'point', lon: p.lon, lat: p.lat, minZoom: 15 })
  }
  const unlocated = new Set(noLocation.map((n) => n.complexId))
  return (
    <Accordion key={`${cat}-${open}`} title={name} summary={DONG_COPY.groupSummary(members.length)} defaultOpen={open} testId={`dong-group-${cat}`}>
      <ul className="space-y-0.5" data-testid={`dong-group-${cat}-list`}>
        {shown.map((m) => {
          const s = points.find((x) => x.complexId === m.id)
          const sel = s ? selectionFor(s) : null
          const current = !!selected && !!sel && selected.kind === sel.kind && selected.id === sel.id
          const y = year(m.id)
          // 위치가 없는 단지는 지도에서 고를 수 없어 이름과 "위치 없음"만(수에는 들어간다)
          if (!s || unlocated.has(m.id))
            return (
              <li key={m.id} className="flex min-w-0 items-center gap-2 px-2 py-1 text-xs text-ink-muted" data-testid={`dong-member-${m.id}`} data-located="0">
                <Dot color={colorOf(counts.mode, cat)} />
                <span className="min-w-0 flex-1 truncate" title={m.name} data-role="name">
                  {m.name}
                </span>
                <span className="shrink-0">{DONG_COPY.noLocation}</span>
              </li>
            )
          return (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => pick(m)}
                aria-current={current ? 'true' : undefined}
                className={`flex w-full min-w-0 items-center gap-2 rounded-control px-2 py-1 text-left text-xs hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-indigo ${current ? 'bg-brand-indigo/10' : ''}`}
                data-testid={`dong-member-${m.id}`}
              >
                <Dot color={colorOf(counts.mode, cat)} />
                <span className="min-w-0 flex-1 truncate" title={m.name} data-role="name">
                  {m.name}
                </span>
                <span className="shrink-0 tabular-nums text-ink-muted">{y ? `${y}년` : '—'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {members.length > max && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-1 text-xs text-brand-indigo hover:underline" data-testid={`dong-group-${cat}-more`}>
          {all ? DONG_COPY.fold : DONG_COPY.more(members.length - max)}
        </button>
      )}
    </Accordion>
  )
}

function DongView({ counts, code, filled }: { counts: DongCounts; code: string; filled: boolean }) {
  const dongs = useAppLayer((s) => s.dongs)
  const name = dongs.find((d) => d.bjd_code === code)?.name ?? code
  const c = counts.byDong[code]
  const cb = gangnamLoaders.complexBuildings.useData()
  const yearOf = useMemo(() => {
    const m = new Map((cb.data?.complexes ?? []).map((x) => [x.complexId, x.approvedYear ?? (x.approvedDate ? Number(x.approvedDate.slice(0, 4)) : null)] as const))
    return (id: string) => m.get(id) ?? null
  }, [cb.data])
  if (!c) return null
  const members = counts.members[code] ?? []
  const openCat = defaultOpenCat(counts.mode, c)
  return (
    <div className="space-y-2" data-testid="dong-tab" data-scope={`dong:${code}`}>
      <nav aria-label={DONG_COPY.pathLabel} className="flex min-w-0 items-center gap-1 text-xs" data-testid="dong-path">
        <button type="button" onClick={() => exitToGu()} className="shrink-0 text-brand-indigo hover:underline" data-testid="dong-path-gu">
          {DONG_COPY.gu}
        </button>
        <span aria-hidden="true" className="text-ink-muted">
          ›
        </span>
        <span className="min-w-0 truncate font-semibold" aria-current="page" data-role="name">
          {name}
        </span>
      </nav>
      {/* 동 범위는 아래 색별 묶음이 빨강·회색까지 보여 "그 밖" 접기는 두지 않는다 */}
      <Tiles counts={counts} c={c} filled={filled} testId="dong-detail" rest={false} />
      <div className="space-y-1" data-testid="dong-groups">
        {counts.cats.map((cat) => {
          const list = members.filter((m) => m.cat === cat)
          return <MemberGroup key={cat} cat={cat} members={list} counts={counts} open={openCat === cat} year={yearOf} />
        })}
      </div>
    </div>
  )
}

/** P47 B-2 보기 전환 [동별 | 조건 맞춤순](uiPrefs dongTabView, 주소에 넣지 않음) */
function ViewToggle() {
  const view = useUiPrefs((s) => s.dongTabView)
  const setView = useUiPrefs((s) => s.setDongTabView)
  return (
    <div role="group" aria-label={COVERAGE_COPY.viewGroup} className="flex gap-1 text-xs" data-testid="dong-view-toggle">
      {(['dong', 'coverage'] as const).map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={view === k}
          onClick={() => setView(k)}
          className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 ${view === k ? 'border-brand-indigo bg-brand-indigo/10 font-semibold' : 'border-border'}`}
          data-testid={`dong-view-${k}`}
        >
          {k === 'dong' ? COVERAGE_COPY.viewDong : COVERAGE_COPY.viewCoverage}
        </button>
      ))}
    </div>
  )
}

function DongTabBody() {
  const counts = useDongCounts()
  const bjd = useAppLayer((s) => s.bjd)
  const filled = useAppLayer((s) => s.conditionsFilled)
  if (!counts)
    return (
      <p className="text-ink-muted" role="status" data-testid="dong-tab-loading">
        {DONG_COPY.loading}
      </p>
    )
  return bjd && counts.byDong[bjd] ? <DongView counts={counts} code={bjd} filled={filled} /> : <GuView counts={counts} filled={filled} />
}

export function DongTab() {
  const view = useUiPrefs((s) => s.dongTabView)
  return (
    <div className="space-y-2">
      <ViewToggle />
      {view === 'coverage' ? <CoverageView /> : <DongTabBody />}
    </div>
  )
}
