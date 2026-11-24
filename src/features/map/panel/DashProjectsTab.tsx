/**
 * P38 F-1 대시보드 왼쪽 '사업·고시' 탭: 위에 [사업 | 고시] 두 칸 전환, 항목은 ListRow 하나(이름 · 단계 배지 또는 날짜 · 화살표).
 * 설명 문장(유형·위치·기한·필지 수·출처 줄)은 목록에서 빼고 인스펙터로 보낸다(같은 사업·고시를 누르면 P37 카드·규제 화면이 연다).
 * '미래 모습 있음' 필터는 [사업] 쪽 전환 옆 작은 칩(그릴 미래 사업이 0건이면 숨김, D42). 근거 수준·'자료 대기'는 줄 오른쪽 배지 자리.
 * 기본 노출은 7항목(글자 예산 D49), 넘치면 [더 보기 n].
 */
import { useState, type ReactNode } from 'react'
import ListRow from '../../../components/dash/ListRow'
import { TEXT_BUDGET } from '../../../config/textBudget'
import { useFeed, useMapProjects, type MapProject } from '../api/map'
import { UI } from '../copy/ui'
import { focusSel, selectProject } from '../state/actions'
import { useMapStore } from '../state/useMapStore'
import { openRegulationInspector } from '../state/regulationNav'
import { drawableProjects, futureForExisting, isExistingLayerProject } from '../future/model'
import { numberNoteLine, precisionOrPending } from '../future/cardModel'
import { existingFeatureFor, selectFutureProject } from '../future/select'
import { PENDING_LABEL, PRECISION_LABEL } from '../future/ids'
import { FUTURE_FILTER_LABEL } from './ProjectsTab'
import { regulationsLoader } from '../../../data/loadRegulations'
import { regulationById } from '../../../data/regulations'
import { regulationIdForDoc } from '../../../config/regulationLinks'
import { regulationText, todaySeoulIso } from '../../../lib/regulationText'
import { openDocEvidence } from '../ui/openDocEvidence'

import { DASH_PROJECTS_VIEW_LABEL, type DashProjectsView } from '../../../lib/dashCopy'

const dot = (iso: string | null | undefined) => (iso ? iso.replaceAll('-', '.') : '—')

function Badge({ text }: { text: string }) {
  const pending = text === PENDING_LABEL
  return (
    <span
      className={`rounded-full px-1.5 py-px text-xs font-semibold ${pending ? 'bg-ink/8 text-ink-muted' : 'bg-brand-sky/20 text-ink'}`}
      data-testid="project-future-badge"
      data-kind={pending ? 'pending' : 'ready'}
    >
      {text}
    </span>
  )
}

/** 기본 7항목 + [더 보기 n] */
function Capped({ rows, testId }: { rows: ReactNode[]; testId: string }) {
  const [all, setAll] = useState(false)
  const max = TEXT_BUDGET.itemsMax
  const shown = all ? rows : rows.slice(0, max)
  return (
    <>
      <ul className="space-y-0.5" data-testid={testId}>
        {shown}
      </ul>
      {rows.length > max && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-1 text-xs text-brand-indigo hover:underline" data-testid={`${testId}-more`}>
          {all ? '접기' : `더 보기 ${rows.length - max}`}
        </button>
      )}
    </>
  )
}

function ProjectRows({ projects, onlyFuture }: { projects: MapProject[]; onlyFuture: boolean }) {
  const selected = useMapStore((s) => s.selected)
  const future = useMapStore((s) => s.future)
  const projectKeys = useMapStore((s) => s.projectKeys)
  const ready = future.status === 'ready'
  const futureOf = (p: MapProject) => futureForExisting(future.file, projectKeys[p.feature_id])
  const rows = ready && onlyFuture ? projects.filter((p) => futureOf(p)?.kind === 'ready') : projects
  const extra = ready ? drawableProjects(future.file).filter((f) => !(isExistingLayerProject(f) && existingFeatureFor(f.id, projectKeys))) : []
  const items: ReactNode[] = [
    ...rows.map((p) => {
      const badge = precisionOrPending(futureOf(p))
      return (
        <li key={p.id} data-budget-item>
          <ListRow
            title={p.short_name}
            meta={badge ? <Badge text={badge} /> : `${p.stage_seq}/${p.stage_total}단계`}
            onSelect={() => selectProject(p)}
            expandable
            current={selected?.kind === 'project' && selected.id === String(p.id)}
            testId={`project-card-${p.id}`}
          />
        </li>
      )
    }),
    ...extra.map((f) => (
      <li key={`future-${f.id}`} data-budget-item>
        <ListRow
          title={f.name}
          meta={<Badge text={PRECISION_LABEL[f.precision]} />}
          onSelect={() => selectFutureProject(f.id)}
          expandable
          current={selected?.kind === 'future' && selected.id === f.id}
          testId={`project-future-card-${f.id}`}
        />
      </li>
    )),
  ]
  return <Capped rows={items} testId="project-list" />
}

function NoticeRows() {
  const q = useFeed()
  const regs = regulationsLoader.useData()
  const selected = useMapStore((s) => (s.selected ? `${s.selected.kind}:${s.selected.id}` : null))
  if (q.isPending) return <p role="status" className="text-xs text-ink-muted">{UI.feed.loading}</p>
  if (q.isError) return <p role="alert" className="text-xs">{UI.feed.error}</p>
  const today = todaySeoulIso()
  const items = q.data.items.map((it) => {
    const rid = regulationIdForDoc(it.doc_id)
    const reg = rid ? regulationById(regs.data, rid) : null
    const title = reg ? regulationText(reg, 'chip', today).title : rid ? UI.feed.loading : it.short_title
    // P45 D-2: 지도 선택이 없는 고시(계획서·등록함)는 근거 창이 상세 자리("쉽게 말하면" + 원문)
    const open = rid
      ? () => openRegulationInspector(it.doc_id)
      : it.sel
        ? () => focusSel(it.sel)
        : () => void openDocEvidence(it.doc_id, it.source?.pdf_page ?? null, it.short_title)
    return (
      <li key={it.doc_id} data-budget-item data-testid="feed-card" data-doc={it.doc_id}>
        <ListRow
          title={title}
          meta={dot(it.published_at)}
          // P41 A-3 숫자 메모(은마 세대수 등 — 자료 대기 사업도 고시 피드에서 보이게)
          sub={
            it.number_notes?.length ? (
              <span data-testid="feed-number-note" title={it.number_notes.map(numberNoteLine).join(' / ')}>
                {it.number_notes.map(numberNoteLine).join(' / ')}
              </span>
            ) : undefined
          }
          onSelect={open}
          expandable={!!open}
          current={!!it.sel && it.sel === selected}
        />
      </li>
    )
  })
  return <Capped rows={items} testId="feed-list" />
}

export function DashProjectsTab() {
  const [view, setView] = useState<DashProjectsView>(() => (useMapStore.getState().panelTab === 'notices' ? 'notices' : 'projects'))
  const [onlyFuture, setOnlyFuture] = useState(false)
  const projects = useMapProjects()
  const ready = useMapStore((s) => s.future.status === 'ready')
  return (
    <div className="space-y-2" data-testid="dash-projects-tab" data-view={view}>
      <div className="flex items-center gap-1">
        <div role="group" aria-label="사업·고시 보기" className="flex rounded-full bg-ink/5 p-0.5">
          {(['projects', 'notices'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`rounded-full px-3 py-0.5 text-xs ${view === v ? 'bg-white font-semibold shadow-sm' : 'text-ink-muted'}`}
              data-testid={`dash-projects-view-${v}`}
            >
              {DASH_PROJECTS_VIEW_LABEL[v]}
            </button>
          ))}
        </div>
        {view === 'projects' && ready && (
          <button
            type="button"
            aria-pressed={onlyFuture}
            onClick={() => setOnlyFuture((v) => !v)}
            className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${onlyFuture ? 'map-chip-on font-semibold' : 'bg-white/60 hover:bg-white/80'}`}
            data-testid="project-future-filter"
          >
            {FUTURE_FILTER_LABEL}
          </button>
        )}
      </div>
      {view === 'projects' ? (
        projects.data ? (
          <ProjectRows projects={projects.data.projects} onlyFuture={onlyFuture} />
        ) : (
          <p role={projects.error ? 'alert' : 'status'} className="text-xs text-ink-muted">
            {projects.error ? UI.left.loadError : UI.left.loading}
          </p>
        )
      ) : (
        <NoticeRows />
      )}
    </div>
  )
}
