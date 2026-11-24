/**
 * 사업 보기 (P16). 값은 /api/v1/map/feature/project/{id} = progress() 결과 그대로.
 * 개요: 단계 스테퍼 · 상태 · 지금/다음 단계 · 기한 · 남은 기간 문구 · 고시 수치 / 필지: 사업 필지 / 이력: 관련 고시
 */
import { useState, type ReactNode } from 'react'
import type { ProjectFeature } from '../api/feature'
import StatTile from '../../../components/dash/StatTile'
import Accordion from '../../../components/dash/Accordion'
import { NO_DATA, projectSectionSummaries, projectStats } from './projectCardModel'
import TermText from '../../../components/TermText'

/** P39 A-5 원본 사업 문구의 사전 용어를 쉬운 설명으로(첫 등장만 밑줄, lib/termRegistry). 글이 없으면 그대로 */
const t = (s: string | null | undefined) => (s ? <TermText text={s} /> : s)
import { UI } from '../copy/ui'
import { linkLabelOf } from '../../../config/mapStyles'
import { LinkSwatch } from '../panel/LayerSwatch'
import { GOSI_LINK_STYLE } from '../../../config/mapStyles'
import { useMapStore } from '../state/useMapStore'
import { EvidenceLine } from '../ui/EvidenceLine'
import { GosiPlainBox } from '../ui/GosiPlainBox'
import { Stepper } from '../ui/Stepper'
import { Badge, Card, KV, Section, dot, fmtValue } from './parts'
import { HistoryList } from './HistoryList'

/**
 * P39 A-2 고시 수치를 2열(항목·값) 세로 목록으로(대시보드 사업 카드). 값·출처는 표와 같고 칸 폭이 좁아도 페이지가 가로로 넘치지 않는다.
 * 3열 표(항목 | 값(줄바꿈 없음) | 출처)는 인스펙터 400px에서 긴 값·출처가 겹치면 칸 밖으로 나가서 바꿨다.
 */
function FactsList({ f }: { f: ProjectFeature }) {
  const p = f.sections.progress
  return (
    <dl className="space-y-1 text-xs" data-testid="project-facts" data-layout="list">
      {p.facts.map((x, i) => (
        <div key={i} className="border-t border-ink/8 pt-1">
          <dt className="text-ink-muted">{t(x.label)}</dt>
          <dd className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="font-semibold tabular-nums break-words">{fmtValue(x.value, x.unit)}</span>
            <EvidenceLine source={x.source} evidence={x.evidence} items={f.evidence} label={x.label} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function Overview({ f, compact = false }: { f: ProjectFeature; compact?: boolean }) {
  const { progress: p, stepper, status_badges, boundary } = f.sections
  const ev = f.evidence
  const [methodOpen, setMethodOpen] = useState(false)
  return (
    <div className="space-y-4">
      <Card testId="project-stepper">
        <Stepper stages={p.stages} currentSeq={stepper.current_seq} positionLabel={stepper.position_label}
          remaining={stepper.remaining_stages} nextTitle={stepper.next_title} />
        <EvidenceLine source={p.stage_basis.source} evidence={p.stage_basis.evidence} items={ev} label={UI.project.stageBasis} className="mt-1" />
      </Card>
      {/* P45 D-2 대시보드 사업 카드(compact): "현재 단계 근거" 아래 그 문서의 "쉽게 말하면". 카드 기본 상태(접힌 '개요')에 넣으면
          인스펙터 160자 예산을 넘어(180자) 근거 줄과 같은 접힌 섹션 안에 둔다 */}
      {compact && p.stage_basis.source?.doc_id && <GosiPlainBox docId={p.stage_basis.source.doc_id} />}

      {(status_badges.length > 0 || p.sub_status || p.stage_note) && (
        <Section title={UI.project.status}>
          <div className="flex flex-wrap gap-1" data-testid="project-status-badges">
            {status_badges.map((b) => (
              <Badge key={b} text={b} tone={b === UI.project.statusOpen ? 'info' : 'warn'} />
            ))}
          </div>
          <dl className="grid grid-cols-1 @[420px]:grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            {p.sub_status && <KV k={UI.project.subStatus} testId="project-sub-status">{t(p.sub_status)}</KV>}
            {p.stage_note && <KV k={UI.project.stageNote} testId="project-stage-note">{t(p.stage_note)}</KV>}
          </dl>
        </Section>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Card>
          <p className="text-xs text-ink-muted">{UI.project.current}</p>
          <p className="font-semibold" data-testid="project-current">{p.current.title}</p>
          {p.current.issuer && <p className="text-xs text-ink-muted">{UI.project.issuer} {p.current.issuer}</p>}
          <p className="mt-1 text-xs">{t(p.current.owner_actions ?? p.current.owner_actions_note)}</p>
          <p className="mt-1"><Badge text={p.current.template_status} tone="warn" /></p>
        </Card>
        <Card>
          <p className="text-xs text-ink-muted">{UI.project.next}</p>
          <p className="font-semibold" data-testid="project-next">{p.next?.title ?? '—'}</p>
          {p.next && <p className="mt-1 text-xs">{t(p.next.owner_actions ?? p.next.owner_actions_note)}</p>}
        </Card>
      </div>

      <Section title={UI.project.deadline}>
        {p.deadlines.length ? (
          p.deadlines.map((d) => (
            <Card key={`${d.kind}-${d.due_on}`} testId="project-deadline">
              <div className="flex items-start gap-2">
                <p className="flex-1 font-semibold">{t(d.title)}</p>
                <span data-testid="deadline-dday" className="tabular-nums">
                  <Badge text={d.d_day_label} tone={d.status === 'open' ? 'info' : 'muted'} />
                </span>
              </div>
              <dl className="mt-1 grid grid-cols-1 @[420px]:grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                <KV k={UI.project.period}><span className="tabular-nums">{dot(d.starts_on)} ~ {dot(d.due_on)}</span></KV>
                {d.how_to_submit && <KV k={UI.project.howToSubmit}>{t(d.how_to_submit)}</KV>}
                {d.places.length > 0 && <KV k={UI.project.places}>{t(d.places.join(', '))}</KV>}
              </dl>
              <EvidenceLine source={d.source} items={ev} label={d.title} className="mt-1" />
            </Card>
          ))
        ) : (
          <p className="text-xs text-ink-muted">{UI.project.deadlineNone}</p>
        )}
      </Section>

      <Section title={UI.project.remaining}>
        <p className="text-sm" data-testid="project-remaining">{t(p.remaining.note)}</p>
        <button type="button" className="text-xs text-ink-muted underline underline-offset-2" aria-expanded={methodOpen}
          onClick={() => setMethodOpen(!methodOpen)}>
          {UI.project.method}
        </button>
        {methodOpen && <p className="text-xs text-ink-muted">{t(p.remaining.method_note)}</p>}
      </Section>

      <Section title={UI.project.facts}>
        {p.facts.length && compact ? (
          <FactsList f={f} />
        ) : p.facts.length ? (
          <table className="w-full text-xs" data-testid="project-facts">
            <thead className="sr-only">
              <tr><th>{UI.project.factLabel}</th><th>{UI.project.factValue}</th><th>{UI.project.factSource}</th></tr>
            </thead>
            <tbody>
              {p.facts.map((x, i) => (
                <tr key={i} className="border-t border-ink/8 align-top">
                  <td className="py-1 pr-2 text-ink-muted">{x.label}</td>
                  <td className="py-1 pr-1 text-right font-semibold tabular-nums whitespace-nowrap">{fmtValue(x.value, x.unit)}</td>
                  <td className="py-1 text-right"><EvidenceLine source={x.source} evidence={x.evidence} items={ev} label={x.label} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-xs text-ink-muted">{UI.project.factsEmpty}</p>
        )}
        <p className="text-xs text-ink-muted">{t(p.facts_note)}</p>
      </Section>

      {boundary && (
        <Section title={UI.project.boundary}>
          <p className="text-xs">{t(boundary.label)}</p>
          <EvidenceLine source={boundary.source} items={ev} label={boundary.label} testId="boundary-evidence" />
        </Section>
      )}
    </div>
  )
}

export function Parcels({ f }: { f: ProjectFeature }) {
  const setSearchHit = useMapStore((s) => s.setSearchHit)
  const focused = useMapStore((s) => s.searchHit?.pnu ?? null)
  const rows = f.sections.parcels
  if (!rows.length) return <p className="text-xs text-ink-muted">{UI.project.parcelsEmpty}</p>
  return (
    <div className="space-y-2">
      <p className="text-xs text-ink-muted">{t(UI.project.parcelsHint)}</p>
      {/* P33 고시 연결 선 3종(지도·레이어 범례와 같은 상수) */}
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted" data-testid="project-link-legend">
        {(['included', 'maybe', 'reference'] as const).map((k) => (
          <span key={k} className="flex items-center gap-1 whitespace-nowrap">
            <LinkSwatch link={k} color="var(--color-brand-indigo)" />
            {GOSI_LINK_STYLE[k].label}
          </span>
        ))}
      </p>
      <p className="text-xs text-ink-muted">{t(GOSI_LINK_STYLE.maybe.note)}</p>
      <ul className="space-y-1" data-testid="project-parcels">
        {rows.map((r) => (
          <li key={r.pnu}>
            <div className={`flex items-start gap-2 rounded-lg px-2 py-1.5 ${focused === r.pnu ? 'bg-brand-indigo/10 ring-1 ring-brand-indigo' : 'bg-white/60'}`}>
              <span
                aria-hidden="true"
                className={`mt-2 inline-block w-4 shrink-0 border-t-2 border-brand-indigo ${r.inclusion === 'likely' ? 'border-dashed' : ''}`}
              />
              <button
                type="button"
                data-testid="project-parcel-row"
                data-pnu={r.pnu}
                aria-pressed={focused === r.pnu}
                onClick={() => setSearchHit({ label: r.name, pnu: r.pnu, point: null })}
                className="min-w-0 flex-1 text-left text-xs focus-visible:outline-2 focus-visible:outline-brand-indigo"
              >
                <span className="font-semibold">{r.name}</span> · {linkLabelOf(r.inclusion, r.inclusion_label)}
                {!r.verified && (
                  <span className="ml-1 text-warn">
                    {UI.project.humanUnchecked}{r.review_id ? ` (${UI.project.review(r.review_id)})` : ''}
                  </span>
                )}
                <span className="block text-xs text-ink-muted">{r.basis_label}</span>
              </button>
              <EvidenceLine source={r.source} items={f.evidence} label={r.basis_label} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** 영향권 안 단지 (P17): 250m·500m 구분, 이름·준공연도·최근 거래일만 (집계 없음). 행 → 그 단지 선택 */
export function Nearby({ f, scrollable = false }: { f: ProjectFeature; scrollable?: boolean }) {
  const n = f.sections.nearby_apartments ?? { '250': [], '500': [] }
  const layerOn = useMapStore((s) => s.layers.apartments.visible)
  const pick = (id: string) => {
    const s = useMapStore.getState()
    s.setLayerVisible('apartments', true)
    s.select({ kind: 'apt', id: id.replace(/^apt:/, '') })
  }
  return (
    <div className="space-y-4" data-testid="project-nearby">
      <p className="text-xs text-ink-muted">{t(UI.nearbyApartments.note)}</p>
      {!layerOn && <p className="text-xs text-ink-muted">{t(UI.nearbyApartments.layerOff)}</p>}
      {(['250', '500'] as const).map((m) => (
        <Section key={m} title={UI.nearbyApartments.title(Number(m))} testId={`project-nearby-${m}`}
          aside={<span className="text-xs text-ink-muted tabular-nums">{n[m].length}</span>}>
          {n[m].length ? (
            <ScrollBox on={scrollable} label={UI.nearbyApartments.title(Number(m))}>
            <table className="w-full border-collapse text-xs">
              <thead className="text-left text-ink-muted">
                <tr>
                  <th scope="col" className="py-1 font-medium">{UI.nearbyApartments.cols.name}</th>
                  <th scope="col" className="py-1 font-medium">{UI.nearbyApartments.cols.year}</th>
                  <th scope="col" className="py-1 font-medium">{UI.nearbyApartments.cols.last}</th>
                </tr>
              </thead>
              <tbody>
                {n[m].map((a) => (
                  <tr key={a.id} className="cursor-pointer border-t border-ink/10 hover:bg-white/70" onClick={() => pick(a.id)}
                    data-testid="project-nearby-row">
                    <td className="py-1">
                      <button type="button" className="text-left hover:underline" onClick={(e) => { e.stopPropagation(); pick(a.id) }}>
                        {a.name}
                      </button>
                    </td>
                    <td className="py-1 tabular-nums">{a.build_year ?? '—'}</td>
                    <td className="py-1 tabular-nums">{a.last_trade_date ? dot(a.last_trade_date) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </ScrollBox>
          ) : (
            <p className="text-xs text-ink-muted">{UI.nearbyApartments.none}</p>
          )}
        </Section>
      ))}
    </div>
  )
}

/** P39 A-2 넓은 표는 이 상자 안에서만 가로로 넘긴다(페이지 가로 넘침 0). 키보드로 닿게 tabIndex=0 + 이름 */
function ScrollBox({ on, label, children }: { on: boolean; label: string; children: ReactNode }) {
  if (!on) return <>{children}</>
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label} data-testid="project-scroll-box">
      {children}
    </div>
  )
}

/**
 * P39 A-2 대시보드 사업 카드 본문(P37 미래 사업 카드와 같은 구조): (머리는 인스펙터 Header) · '미래 모습' 섹션(D45, 머리 바로 아래) ·
 * 숫자 3칸(단계·구역 면적·고시 날짜, 값이 없으면 "자료 없음") · 접힌 섹션(개요·근거·사업 필지·주변 단지·이력 — 지금 탭 순서 그대로).
 * 기존 문구·숫자는 지우지 않았다(펼치면 그대로). 고시 수치는 2열 세로 목록, 주변 단지 표는 섹션 안 가로 스크롤.
 */
export function DashProjectBody({ f, futureSlot, evidence }: { f: ProjectFeature; futureSlot: ReactNode; evidence: ReactNode }) {
  const st = projectStats(f)
  const s = projectSectionSummaries(f)
  return (
    <div className="space-y-2" data-testid="dash-project-card">
      {futureSlot}
      <div className="grid grid-cols-3 gap-1.5" data-testid="dash-project-stats">
        <StatTile label="단계" value={st.stage ?? NO_DATA} tone={st.stage ? 'default' : 'muted'} testId="dash-project-stage" />
        <StatTile label="구역 면적" value={st.area ?? NO_DATA} tone={st.area ? 'default' : 'muted'} testId="dash-project-area" />
        <StatTile label="고시 날짜" value={st.date ?? NO_DATA} tone={st.date ? 'default' : 'muted'} testId="dash-project-date" />
      </div>
      <div className="space-y-1" data-testid="dash-project-sections">
        <Accordion title={UI.inspector.tabs.overview ?? '개요'} summary={s.overview} testId="dash-project-sec-overview">
          <Overview f={f} compact />
        </Accordion>
        <Accordion title={UI.inspector.tabs.evidence ?? '근거'} summary={s.evidence} testId="dash-project-sec-evidence">
          {evidence}
        </Accordion>
        <Accordion title={UI.inspector.tabs.parcels ?? '필지'} summary={s.parcels} testId="dash-project-sec-parcels">
          <Parcels f={f} />
        </Accordion>
        <Accordion title={UI.inspector.tabs.nearby ?? '주변 단지'} summary={s.nearby} testId="dash-project-sec-nearby">
          <Nearby f={f} scrollable />
        </Accordion>
        <Accordion title={UI.inspector.tabs.history ?? '이력'} summary={s.history} testId="dash-project-sec-history">
          <HistoryList rows={f.sections.history} items={f.evidence} />
        </Accordion>
      </div>
    </div>
  )
}

export function ProjectView({ f, tab }: { f: ProjectFeature; tab: string }) {
  if (tab === 'parcels') return <Parcels f={f} />
  if (tab === 'nearby') return <Nearby f={f} />
  if (tab === 'history') return <HistoryList rows={f.sections.history} items={f.evidence} />
  return <Overview f={f} />
}

