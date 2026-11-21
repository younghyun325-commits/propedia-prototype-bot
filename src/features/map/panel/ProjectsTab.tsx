/**
 * 사업 목록 탭 (P14 3-3). 문구·단계·기한은 /api/v1/map/projects(= progress 결과) 그대로.
 * P37 E-1: 위에 '미래 모습 있음' 칩(그릴 미래 사업이 있을 때만), 줄 오른쪽에 작은 근거 수준 배지(계획 범위·동 배치) 또는 "자료 대기"(회색).
 * 지금 지도 사업과 같은 곳이 아닌 미래 사업은 목록 아래에 줄을 더한다(누르면 그 사업 카드).
 */
import { useState } from 'react'
import type { MapProject } from '../api/map'
import { UI } from '../copy/ui'
import { selectProject } from '../state/actions'
import { useMapStore } from '../state/useMapStore'
import { MiniStepper } from '../ui/Stepper'
import { drawableProjects, futureForExisting, isExistingLayerProject } from '../future/model'
import { precisionOrPending } from '../future/cardModel'
import { existingFeatureFor, selectFutureProject } from '../future/select'
import { PENDING_LABEL, PRECISION_LABEL } from '../future/ids'

export const FUTURE_FILTER_LABEL = '미래 모습 있음'

function FutureBadge({ text }: { text: string | null }) {
  if (!text) return null
  const pending = text === PENDING_LABEL
  return (
    <span
      className={`shrink-0 rounded-full px-1.5 py-px text-xs font-semibold ${pending ? 'bg-ink/8 text-ink-muted' : 'bg-brand-sky/20 text-ink'}`}
      data-testid="project-future-badge"
      data-kind={pending ? 'pending' : 'ready'}
    >
      {text}
    </span>
  )
}

export function ProjectsTab({ projects }: { projects: MapProject[] }) {
  const selected = useMapStore((s) => s.selected)
  const future = useMapStore((s) => s.future)
  const projectKeys = useMapStore((s) => s.projectKeys)
  const [onlyFuture, setOnlyFuture] = useState(false)
  const ready = future.status === 'ready'
  const futureOf = (p: MapProject) => futureForExisting(future.file, projectKeys[p.feature_id])
  const rows = ready && onlyFuture ? projects.filter((p) => futureOf(p)?.kind === 'ready') : projects
  // 같은 곳이 아닌(또는 지금 지도에 없는) 미래 사업
  const extra = ready ? drawableProjects(future.file).filter((f) => !(isExistingLayerProject(f) && existingFeatureFor(f.id, projectKeys))) : []
  return (
    <div className="space-y-2">
      {ready && (
        <div className="flex flex-wrap gap-1" data-testid="project-future-filter-row">
          <button
            type="button"
            aria-pressed={onlyFuture}
            onClick={() => setOnlyFuture((v) => !v)}
            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${onlyFuture ? 'map-chip-on' : 'bg-white/60 hover:bg-white/80'}`}
            data-testid="project-future-filter"
          >
            {FUTURE_FILTER_LABEL}
          </button>
        </div>
      )}
      <ul className="space-y-2" aria-label={UI.projects.listLabel} data-testid="project-list">
        {rows.map((p) => {
          const on = selected?.kind === 'project' && selected.id === String(p.id)
          const counts = [
            [UI.projects.included, p.parcels.included],
            [UI.projects.possible, p.parcels.possible],
            [UI.projects.likely, p.parcels.likely],
          ].filter(([, n]) => (n as number) > 0)
          return (
            <li key={p.id}>
              <button
                type="button"
                data-testid={`project-card-${p.id}`}
                aria-pressed={on}
                onClick={() => selectProject(p)}
                className={`w-full space-y-1.5 rounded-xl bg-white/60 p-3 text-left hover:bg-white/80 ${on ? 'ring-2 ring-brand-indigo' : ''}`}
              >
                <div className="flex items-start gap-2">
                  <span className="flex-1 font-semibold leading-snug">{p.short_name}</span>
                  {p.unverified && (
                    <span className="rounded-full bg-layer-regulation/15 px-1.5 py-px text-xs font-semibold text-warn">
                      {UI.projects.unverified}
                    </span>
                  )}
                  <FutureBadge text={precisionOrPending(futureOf(p))} />
                </div>
                <div className="text-xs text-ink-muted">
                  {p.project_type_label} · {p.position_label}
                </div>
                <MiniStepper seq={p.stage_seq} total={p.stage_total} />
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {p.status_badges.map((b) => (
                    <span
                      key={b}
                      data-testid="project-status-badge"
                      className={`rounded-full px-2 py-0.5 font-semibold ${b === UI.project.statusOpen ? 'bg-brand-blue/12 text-ink' : 'bg-layer-regulation/15 text-warn'}`}
                    >
                      {b}
                    </span>
                  ))}
                  {p.deadline && (
                    <span className="text-ink-muted">
                      {UI.projects.deadline} {p.deadline.title} · <span className="tabular-nums">{p.deadline.d_day_label}</span>
                    </span>
                  )}
                </div>
                <div className="text-xs text-ink-muted">
                  {UI.projects.parcels}: {counts.map(([k, n]) => `${k} ${n}`).join(' · ')}
                </div>
              </button>
            </li>
          )
        })}
        {extra.map((f) => {
          const on = selected?.kind === 'future' && selected.id === f.id
          return (
            <li key={`future-${f.id}`}>
              <button
                type="button"
                data-testid={`project-future-card-${f.id}`}
                aria-pressed={on}
                onClick={() => selectFutureProject(f.id)}
                className={`w-full space-y-1 rounded-xl bg-white/60 p-3 text-left hover:bg-white/80 ${on ? 'ring-2 ring-brand-indigo' : ''}`}
              >
                <div className="flex items-start gap-2">
                  <span className="flex-1 font-semibold leading-snug">{f.name}</span>
                  <FutureBadge text={PRECISION_LABEL[f.precision]} />
                </div>
                <div className="text-xs text-ink-muted">
                  {f.kind} · {f.stage} · {f.review.status}
                </div>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
