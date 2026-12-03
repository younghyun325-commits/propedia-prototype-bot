/**
 * 우측 인스펙터 (docs/map/PLAN.md P16). 따로 불러오는 청크 (App.tsx).
 * - 머리(스크롤해도 고정): 종류 배지 · 이름 · 기준일 · '확인 전' · 링크 복사 · 닫기(Esc)
 * - 탭(role=tablist, ←/→/Home/End): 개요 · 근거 · (사업만) 필지 · 이력
 * - 내용은 패널 안에서만 스크롤. 지도 이동 중(.map-moving)에도 그대로 둔다
 * 대상: 사업·규제·단지 = 정적 스냅샷 feature, 사업 필지·빈 곳 클릭 = P14 서버 함수 /api/parcel-at + 브라우저 조합(parcel/compose.ts)
 * P17 아파트 단지: sel=apt:{단지키} → /api/v1/map/feature/apartment/apt:{단지키} (탭 하나)
 * P18 생활 인프라: sel=school:·station:·bus:·poi: → 불러온 레이어의 원자료 값 (API 없음, 탭 하나)
 */
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { Link2, X } from 'lucide-react'
import { useFeature, type Badge as BadgeT, type EvidenceItem, type Feature, type FeatureKind } from '../api/feature'
import type { ParcelAt } from '../api/parcel'
import { UI } from '../copy/ui'
import { todayKst } from '../state/actions'
import { featureId, INFRA_SELECT_KINDS, isParcelLookup } from '../state/url'
import { useInfra } from '../infra/useInfra'
import type { InfraProps } from '../infra/data'
import { infraAsOf, PoiBody } from './PoiView'
import { useMapStore } from '../state/useMapStore'
import { EvidenceLine } from '../ui/EvidenceLine'
import { GlassPanel } from '../ui/GlassPanel'
import { Badge, Skeleton, dot } from './parts'
import { ApartmentView } from './ApartmentView'
import { appPointFor, useAppLayer } from '../state/appLayer'
import { ParcelView } from './ParcelView'
import { DashProjectBody, ProjectView } from './ProjectView'
import { RegulationView } from './RegulationView'
import { retryParcel, switchDongAndRetry } from '../parcel/useParcelLookup'
import FavoriteStar from '../../../components/FavoriteStar'
import Term from '../../../components/Term'
import { RegulationBadge } from '../../../components/RegulationSummary'
import { useNotices } from '../api/map'
import { regulationsLoader } from '../../../data/loadRegulations'
import { regulationById, type RegulationId } from '../../../data/regulations'
import { regulationIdForDoc } from '../../../config/regulationLinks'
import { regulationText, todaySeoulIso } from '../../../lib/regulationText'
import { PERMIT_HIGHLIGHT_NOTE, RegulationInfoView } from './RegulationInfoView'
import { RegulationImpactBlock } from './RegulationImpactBlock'
import { linkLabelOf } from '../../../config/mapStyles'
import { drawableProjects, futureForExisting, nearbyFutureProjects } from '../future/model'
import { Info } from 'lucide-react'
import Accordion from '../../../components/dash/Accordion'
import { PromoteScope } from '../../../components/dash/PromotableSections'
import TermText from '../../../components/TermText'
import { useDashMode } from '../../../lib/dashMode'
import { GosiPlainBox } from '../ui/GosiPlainBox'
import { DASH_EMPTY_LINES } from '../../../lib/dashCopy'
import ActionCard from '../../../components/dash/ActionCard'
import { useAnalysisStore } from '../../../store/analysis'
import { FLOW_COPY } from '../../../lib/interestCopy'
import { selectFutureProject } from '../future/select'
import { ORIGIN_PREVIOUS_COPY } from '../copy/originPrevious'
import { peekAreaFiles, pendingAreaFiles, type AreaFiles } from '../areas/loader'
import { AREA_SOURCE_TEXT, pickAreaSources } from '../../../lib/areaSource'

// P37 미래 사업 카드·'미래 모습' 섹션·"1km 안" 줄(미래 자료가 있을 때만 묶음을 받는다)
const FutureProjectCard = lazy(() => import('../future/FutureCard').then((m) => ({ default: m.FutureProjectCard })))
const FutureSection = lazy(() => import('../future/FutureCard').then((m) => ({ default: m.FutureSection })))
const FutureNearby = lazy(() => import('../future/FutureCard').then((m) => ({ default: m.FutureNearby })))

// P43 D 관심 단지 흐름 카드(① 단지 확인 ② 근처 중개사 ③ 대화 준비) — 관심 단지를 고를 때만 받는다
const InterestFlow = lazy(() => import('../../interest/InterestFlow'))

/** P43 D-1 ① 단지 확인 "계획된 사업": 단지 대표점이 그릴 미래 사업 구역 안(거리 0)일 때만 한 줄 + [사업 카드 보기] */
function PlannedProject({ p }: { p: { lon: number; lat: number } }) {
  const status = useMapStore((s) => s.future.status)
  const file = useMapStore((s) => s.future.file)
  if (status !== 'ready') return null
  const inside = nearbyFutureProjects([p.lon, p.lat], drawableProjects(file)).filter((x) => x.distanceM === 0)
  if (!inside.length) return null
  return (
    <div data-testid="flow-planned">
      {inside.map(({ project }) => (
        <ActionCard
          key={project.id}
          title={FLOW_COPY.planned}
          desc={FLOW_COPY.plannedInside(project.name)}
          action={{ label: FLOW_COPY.plannedOpen, onClick: () => selectFutureProject(project.id) }}
          testId={`flow-planned-${project.id}`}
        />
      ))}
    </div>
  )
}

/**
 * P38 F-2 대시보드 단지 인스펙터 + P43 D: 관심 단지면 흐름 카드 3장(① = 같은 카드의 flow 모양, 주변 미래 사업·실거래는 "더 보기" 안으로),
 * 아니면 지금 카드 그대로. 카드 머리 ☆로 담으면 그 자리에서 흐름 카드로 바뀐다(store favorites를 읽음).
 */
function DashComplexBody({ sel, origin }: { sel: { kind: string; id: string }; origin: boolean }) {
  const points = useAppLayer((s) => s.points)
  const noLocation = useAppLayer((s) => s.noLocation)
  const card = useAppLayer((s) => s.card)
  // P62 D238 위치 없는 단지도 카드는 연다(지도 이동·주변 사업은 없음)
  const p = appPointFor(points, sel, noLocation)
  const favKey = p ? `${p.assetType === 'officetel' ? 'officetel' : 'complex'}:${p.complexId}` : ''
  const isFav = useAnalysisStore((s) => !!favKey && s.favorites.some((f) => f.key === favKey))
  if (p && isFav) {
    const step1 = card(p, {
      flow: {
        planned: <PlannedProject p={p} />,
        more: (
          <>
            <DashFutureNearby sel={sel} />
            {origin && <DashOriginSection id={featureId(sel as never)} previous={p.originPrevious} />}
          </>
        ),
      },
    })
    return (
      <div className="min-h-0 flex-1 overflow-y-auto" data-testid="inspector-body" data-text-budget="interest-flow">
        <Suspense fallback={<Skeleton />}>
          <InterestFlow p={p} step1={step1} />
        </Suspense>
        <AreaSourceNote complexId={p.complexId} />
      </div>
    )
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto" data-testid="inspector-body" data-text-budget="inspector-complex">
      {/* P48 D133 카드 + 카드 밖 섹션(주변 미래 사업·실거래)을 한 묶음으로: 한 번에 하나만 펼치고 펼친 섹션은 카드 머리 아래로. 단지를 바꾸면 처음부터 */}
      <PromoteScope key={`${sel.kind}:${sel.id}`}>
        <AppCard sel={sel} />
        <DashFutureNearby sel={sel} />
        {origin && <DashOriginSection id={featureId(sel as never)} previous={p?.originPrevious} />}
      </PromoteScope>
      {p && <AreaSourceNote complexId={p.complexId} />}
    </div>
  )
}

/**
 * P50 D-5 단지 카드 출처 줄: 이 단지 지도 영역이 어느 기준인지(필지면 필지 수). 영역 파일은 줌 15에 들어갈 때 받은 것(같은 약속, 새 요청 없음 —
 * 단지를 고르면 줌 17로 가므로 이미 받아 있다). 아직 받지 않았으면 줄을 두지 않는다. 출처 줄이라 글자 예산 밖(data-role="name").
 */
function AreaSourceNote({ complexId }: { complexId: string }) {
  const [files, setFiles] = useState<AreaFiles | null>(() => peekAreaFiles())
  useEffect(() => {
    if (files) return
    let alive = true
    const p = pendingAreaFiles()
    if (p) void p.then((f) => alive && setFiles(f))
    return () => {
      alive = false
    }
  }, [files])
  if (!files) return null
  const pick = pickAreaSources(files.parcels, files.footprints).get(complexId)
  return (
    <p className="px-3 pb-2 pt-1 text-xs text-ink-muted" data-testid="inspector-area-source" data-role="name" data-source={pick?.source ?? 'none'}>
      <TermText text={AREA_SOURCE_TEXT.inspector(pick)} />
    </p>
  )
}

/** P37 D-2 지금 사업 카드 맨 위: 같은 곳 미래 사업이 있거나 자료 대기일 때만 */
function FutureSectionSlot({ featureId }: { featureId: string }) {
  const key = useMapStore((s) => s.projectKeys[featureId])
  const file = useMapStore((s) => s.future.file)
  if (!futureForExisting(file, key)) return null
  return (
    <Suspense fallback={null}>
      <FutureSection featureId={featureId} />
    </Suspense>
  )
}

/** P37 E-2 단지 인스펙터 "1km 안의 미래 사업"(그릴 미래 사업이 0건이면 숨김) */
function FutureNearbySlot({ sel }: { sel: { kind: string; id: string } }) {
  const status = useMapStore((s) => s.future.status)
  const p = appPointFor(useAppLayer((s) => s.points), sel)
  if (status !== 'ready' || !p) return null
  return (
    <Suspense fallback={null}>
      <FutureNearby point={[p.lon, p.lat]} />
    </Suspense>
  )
}

type HeadKind = FeatureKind | 'school' | 'station' | 'bus' | 'poi'
const TABS: Record<HeadKind, string[]> = {
  project: ['overview', 'evidence', 'parcels', 'nearby', 'history'],
  regulation: ['overview', 'evidence', 'history'],
  parcel: ['overview', 'evidence'],
  apartment: ['overview'],
  school: ['overview'],
  station: ['overview'],
  bus: ['overview'],
  poi: ['overview'],
}

type Head = { kind: HeadKind; title: string; subtitle: string | null; asOf: string; dataAsOf: string | null;
  badges: BadgeT[]; unverified: boolean; /** P30: 이름 자리를 글 대신 요소로(규제 이름 <Term> + 확인 전 배지) */ titleNode?: ReactNode }

function Header({ h }: { h: Head }) {
  const clear = useMapStore((s) => s.clearSelection)
  const setSearchHit = useMapStore((s) => s.setSearchHit)
  const [copied, setCopied] = useState<string | null>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(UI.inspector.copied)
    } catch {
      setCopied(UI.inspector.copyFailed)
    }
    window.setTimeout(() => setCopied(null), 2000)
  }
  const btn = 'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-white/80 focus-visible:outline-2 focus-visible:outline-brand-indigo'
  return (
    <header className="sticky top-0 z-10 space-y-1.5 border-b border-ink/10 bg-white/80 px-4 pt-3 pb-2" data-testid="inspector-header">
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1">
            <Badge text={UI.inspector.kind[h.kind] ?? h.kind} tone="brand" testId="inspector-kind" />
            {h.unverified && <Badge text={UI.inspector.unverified} tone="warn" testId="inspector-unverified" />}
          </div>
          <h2 className="mt-1 text-base leading-snug font-semibold" data-testid="inspector-title">{h.titleNode ?? h.title}</h2>
          {/* P48 첫 등장 규칙(P29): 머리 부제의 용어(예: 실거래)도 화면 첫 자리면 쉬운 설명 */}
          {h.subtitle && h.subtitle !== h.title && (
            <p className="text-xs text-ink-muted">
              <TermText text={h.subtitle} />
            </p>
          )}
        </div>
        <button type="button" className={btn} onClick={copy} aria-label={UI.inspector.copyLink} title={UI.inspector.copyLink} data-testid="inspector-copy">
          <Link2 size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => {
            clear()
            setSearchHit(null)
          }}
          aria-label={UI.inspector.close}
          title={UI.inspector.close}
          data-testid="inspector-close"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
        <span className="tabular-nums" data-testid="inspector-as-of">{UI.inspector.asOf} {dot(h.asOf)}</span>
        {h.dataAsOf && <span className="tabular-nums">· {UI.inspector.dataAsOf} {dot(h.dataAsOf)}</span>}
        {h.badges.filter((b) => b.text !== UI.inspector.kind[h.kind]).map((b) => (
          // P33: 필지 판정 배지는 고시 연결 선 이름(범례와 같음)으로 — 지도 쪽 묶음에서만 바꿔 페이지 묶음이 mapStyles를 싣지 않게
          <Badge key={b.text} text={b.inclusion ? linkLabelOf(b.inclusion, b.text) : b.text} tone={b.tone} terms />
        ))}
      </div>
      <p role="status" aria-live="polite" className="text-xs text-ink-muted" data-testid="inspector-copied">{copied ?? ''}</p>
    </header>
  )
}

function Tabs({ tabs, active, onChange, idBase }: { tabs: string[]; active: string; onChange: (t: string) => void; idBase: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.indexOf(active)
    let j = -1
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length
    else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') j = 0
    else if (e.key === 'End') j = tabs.length - 1
    if (j < 0) return
    e.preventDefault()
    onChange(tabs[j]!)
    refs.current[j]?.focus()
  }
  return (
    <div role="tablist" aria-label={UI.inspector.tabsLabel} className="no-scrollbar flex gap-1 overflow-x-auto px-4 pt-2" onKeyDown={onKey} data-testid="inspector-tabs">
      {tabs.map((t, i) => (
        <button
          key={t}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="button"
          role="tab"
          id={`${idBase}-tab-${t}`}
          aria-selected={active === t}
          aria-controls={`${idBase}-panel`}
          tabIndex={active === t ? 0 : -1}
          data-testid={`inspector-tab-${t}`}
          onClick={() => onChange(t)}
          className={`relative shrink-0 whitespace-nowrap px-2 pb-2 text-xs focus-visible:outline-2 focus-visible:outline-brand-indigo ${active === t ? 'font-semibold text-ink' : 'text-ink-muted hover:text-ink'}`}
        >
          {UI.inspector.tabs[t]}
          {active === t && <span aria-hidden="true" className="absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-brand-indigo" />}
        </button>
      ))}
    </div>
  )
}

function EvidenceTab({ items }: { items: EvidenceItem[] }) {
  if (!items.length) return <p className="text-xs text-ink-muted">{UI.inspector.evidenceEmpty}</p>
  return (
    <ol className="space-y-2" data-testid="inspector-evidence-list">
      {items.map((e, i) => (
        <li key={i} className="rounded-xl bg-white/65 p-2">
          <p className="text-xs font-semibold">{e.label}</p>
          {e.evidence && <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{e.evidence}</p>}
          <EvidenceLine source={e} evidence={e.evidence} items={items} label={e.label} />
        </li>
      ))}
    </ol>
  )
}

function Body({ kind, tab, feature, parcel, boundaryNote }: {
  kind: FeatureKind; tab: string; feature: Feature | null; parcel: ParcelAt | null; boundaryNote?: string | null
}) {
  const evidence = feature?.evidence ?? parcel?.evidence ?? []
  if (tab === 'evidence') return <EvidenceTab items={evidence} />
  if (kind === 'project' && feature?.kind === 'project') return <ProjectView f={feature} tab={tab} />
  if (kind === 'regulation' && feature?.kind === 'regulation') return <RegulationView f={feature} tab={tab} />
  if (kind === 'apartment' && feature?.kind === 'apartment') return <ApartmentView f={feature} />
  if (parcel) return <ParcelView d={parcel} boundaryNote={boundaryNote} />
  return null
}

function Shell({ head, kind, children }: { head: Head | null; kind: HeadKind | null; children: (tab: string) => React.ReactNode }) {
  const tabs = kind ? TABS[kind] : []
  const [tab, setTab] = useState('overview')
  const idBase = 'inspector'
  return (
    <>
      {head && <Header h={head} />}
      {kind && tabs.length > 1 && <Tabs tabs={tabs} active={tab} onChange={setTab} idBase={idBase} />}
      <div
        id={`${idBase}-panel`}
        role={kind && tabs.length > 1 ? 'tabpanel' : undefined}
        aria-labelledby={kind && tabs.length > 1 ? `${idBase}-tab-${tab}` : undefined}
        tabIndex={kind && tabs.length > 1 ? 0 : undefined}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 text-sm"
        data-testid="inspector-body"
        data-tab={tab}
      >
        {children(tab)}
      </div>
    </>
  )
}

function Message({ text, testId, retry }: { text: string; testId: string; retry?: () => void }) {
  return (
    <div className="space-y-2">
      <p role="alert" className="text-sm" data-testid={testId}>{text}</p>
      {retry && (
        <button type="button" onClick={retry} className="rounded-lg bg-white/70 px-2 py-1 text-xs hover:bg-white">
          {UI.inspector.retry}
        </button>
      )}
    </div>
  )
}

/** 빈 곳 클릭 필지 (store.parcel, /map/parcel-at) */
function ClickParcel() {
  const lookup = useMapStore((s) => s.parcel)
  const asOf = useMapStore((s) => s.asOf)
  const today = todayKst().replaceAll('.', '-')
  if (lookup.status === 'loading')
    return (
      <Shell head={null} kind={null}>
        {() => (
          <div data-testid="parcel-card" data-status="loading">
            <p role="status" className="text-ink-muted" data-testid="parcel-loading">{UI.parcel.loading}</p>
            <Skeleton />
          </div>
        )}
      </Shell>
    )
  if (lookup.status === 'error') {
    const retry = lookup.retry
    return (
      <Shell head={null} kind={null}>
        {() => (
          <div data-testid="parcel-card" data-status="error" className="space-y-3">
            <Message text={lookup.message} testId="parcel-message" />
            {/* P63-1 결정 C "다시 시도" */}
            {retry && (
              <button
                type="button"
                data-testid="parcel-retry"
                onClick={() => retryParcel(retry)}
                className="rounded-control bg-brand-indigo px-3 py-1.5 text-xs font-semibold text-white"
              >
                {UI.parcel.retry}
              </button>
            )}
          </div>
        )}
      </Shell>
    )
  }
  // P14: 고른 동 밖 — 조회하지 않고 동 바꾸기 버튼
  if (lookup.status === 'outside_dong') {
    const t = lookup.target
    const retry = lookup.retry
    return (
      <Shell head={null} kind={null}>
        {() => (
          <div data-testid="parcel-card" data-status="outside_dong" className="space-y-3 p-1">
            <p role="status" data-testid="parcel-message">{t ? UI.parcel.outsideDong : UI.parcel.outsideGu}</p>
            {t && (
              <button
                type="button"
                data-testid="parcel-switch-dong"
                onClick={() => switchDongAndRetry(t.bjd, retry)}
                className="rounded-control bg-brand-indigo px-3 py-1.5 text-xs font-semibold text-white"
              >
                {UI.parcel.switchDong(t.name ?? t.bjd)}
              </button>
            )}
          </div>
        )}
      </Shell>
    )
  }
  if (lookup.status !== 'done') return <Shell head={null} kind={null}>{() => <Skeleton />}</Shell>
  const d = lookup.data
  if (d.status !== 'ok')
    return (
      <Shell head={null} kind={null}>
        {() => <div data-testid="parcel-card" data-status={d.status}><Message text={UI.parcel.status[d.status] ?? UI.parcel.failed} testId="parcel-message" /></div>}
      </Shell>
    )
  const head: Head = {
    kind: 'parcel', title: d.jibun_address ?? d.pnu ?? '', subtitle: null, asOf: today, dataAsOf: d.as_of,
    badges: d.project_banner.map((b) => ({ text: linkLabelOf(b.inclusion, b.inclusion_label), tone: b.verified ? 'brand' : 'warn' })),
    unverified: d.project_banner.some((b) => !b.verified),
  }
  return (
    <div data-testid="parcel-card" data-status="ok" className="contents">
      <Shell key={d.pnu} head={head} kind="parcel">
        {(tab) => (
          <>
            {/* P63-1 결정 C: 실시간이 실패해 저장된 자료로 보여 줄 때 맨 위 */}
            {lookup.stored && (
              <p className="mb-2 rounded-xl bg-warn/10 p-2 text-xs" data-testid="parcel-stored-note" role="note">
                {UI.parcel.storedNote(lookup.stored.basis)} {UI.parcel.storedAreaNote}
              </p>
            )}
            {asOf && (
              <p className="mb-2 rounded-xl bg-brand-sky/15 p-2 text-xs" data-testid="parcel-live-note" role="note">
                {UI.time.liveNote}
              </p>
            )}
            {/* P14 C-2: 필지 카드 맨 위 별(지번만 저장, 토지 정보는 저장하지 않음) */}
            {d.pnu && (
              <div className="mb-2" data-testid="parcel-favorite">
                <FavoriteStar input={{ kind: 'parcel', id: d.pnu, bjd_code: d.pnu.slice(0, 10) }} name={d.jibun_address ?? d.pnu} />
              </div>
            )}
            <Body kind="parcel" tab={tab} feature={null} parcel={d} />
          </>
        )}
      </Shell>
    </div>
  )
}

function Selected({ kind, id }: { kind: FeatureKind; id: string }) {
  const dash = useDashMode()
  const q = useFeature(kind, id)
  if (q.isPending) return <Shell head={null} kind={null}>{() => <Skeleton />}</Shell>
  if (q.isError) {
    const nf = /찾을 수 없|밖입니다/.test(q.error.message)
    return (
      <Shell head={null} kind={null}>
        {() => <Message text={nf ? `${UI.inspector.notFound}: ${q.error.message}` : UI.inspector.error} testId="inspector-error"
          retry={nf ? undefined : () => void q.refetch()} />}
      </Shell>
    )
  }
  const f = q.data
  const head: Head = { kind, title: f.title, subtitle: f.subtitle, asOf: f.as_of, dataAsOf: f.data_as_of, badges: f.badges,
    unverified: f.unverified }
  // P19: 기준일에 첫 근거 문서가 아직 없는 사업 — 이름과 안내만 (단계·기한은 그날 기준으로 없음)
  if (f.shown === false)
    return (
      <Shell key={`${kind}:${id}:hidden`} head={head} kind={null}>
        {() => (
          <p className="rounded-xl bg-white/65 p-3 text-xs" data-testid="inspector-hidden" role="note">
            {f.shown_from ? UI.time.hiddenProject(dot(f.shown_from)) : f.note}
          </p>
        )}
      </Shell>
    )
  const parcel = f.kind === 'parcel' ? f.sections.parcel : null
  // P39 A-2 대시보드: 지금 지도 사업 카드도 P37 사업 카드 구조(머리 · '미래 모습' · 숫자 3칸 · 접힌 섹션). 탭은 섹션으로 바뀐다
  if (dash && f.kind === 'project')
    return (
      <Shell key={`${kind}:${id}:dash`} head={head} kind={null}>
        {() => (
          <div data-text-budget="inspector">
            <DashProjectBody
              f={f}
              futureSlot={<FutureSectionSlot featureId={`project:${id}`} />}
              evidence={<EvidenceTab items={f.evidence} />}
            />
          </div>
        )}
      </Shell>
    )
  return (
    <Shell key={`${kind}:${id}`} head={head} kind={kind}>
      {(tab) => (
        <>
          {f.kind === 'regulation' && f.published === false && (
            <p className="mb-2 rounded-xl bg-layer-regulation/12 p-2 text-xs" data-testid="inspector-not-published" role="note">
              {f.note ?? UI.time.regNotPublished}
            </p>
          )}
          {kind === 'project' && tab === 'overview' && <FutureSectionSlot featureId={`project:${id}`} />}
          {/* P45 D-2 대시보드 고시 상세(D5·D10 등 규제에 이어지지 않은 고시): 제목 바로 아래 "쉽게 말하면" */}
          {dash && f.kind === 'regulation' && tab === 'overview' && (
            <div className="mb-3">
              <GosiPlainBox docId={id} />
            </div>
          )}
          <Body kind={kind} tab={tab} feature={f} parcel={parcel} boundaryNote={parcel?.boundary_note} />
        </>
      )}
    </Shell>
  )
}

/** P30 E-4 세 규제(config/regulationLinks.ts)는 regulations.yaml 화면. 자료 파일 문구는 쓰지 않고 원문은 링크로만 */
function RegulationSelected({ docId, regId }: { docId: string; regId: RegulationId }) {
  const dash = useDashMode()
  const regs = regulationsLoader.useData()
  const notices = useNotices()
  const today = todaySeoulIso()
  if (regs.status === 'loading') return <Shell head={null} kind={null}>{() => <Skeleton />}</Shell>
  const reg = regulationById(regs.data, regId)
  if (!reg) return <Shell head={null} kind={null}>{() => <Message text={UI.inspector.error} testId="inspector-error" />}</Shell>
  const t = regulationText(reg, 'inspector', today)
  const originalUrl = notices.data?.items.find((n) => n.doc_id === docId)?.source.source_url ?? null
  const head: Head = {
    kind: 'regulation', title: reg.name, subtitle: null, asOf: today, dataAsOf: reg.asOf, badges: [], unverified: false,
    titleNode: (
      <>
        <Term id={reg.glossaryId}>{reg.name}</Term>
        <RegulationBadge text={t.badge} />
      </>
    ),
  }
  return (
    <Shell key={`regulation:${docId}`} head={head} kind={null}>
      {() => (
        <>
          {/* P45 D-2·D109 규제 칩 → 인스펙터: "쉽게 말하면" 자리에 regulationText 한 줄(대시보드) */}
          {dash && (
            <div className="mb-3">
              <GosiPlainBox docId={docId} />
            </div>
          )}
          <RegulationInfoView reg={reg} today={today} originalUrl={originalUrl}
          highlightNote={reg.id === 'land-permit-seoul-apt' ? PERMIT_HIGHLIGHT_NOTE : null}
          impact={<RegulationImpactBlock reg={reg} today={today} />} />
        </>
      )}
    </Shell>
  )
}

/** 생활 인프라 (P18): 학교·역·정류장·편의시설 — 불러온 레이어에서 찾는다 */
const INFRA_LAYER: Record<string, 'schools' | 'stations' | 'bus_stops' | 'pois'> = {
  school: 'schools', station: 'stations', bus: 'bus_stops', poi: 'pois',
}
function InfraSelected({ kind, fid }: { kind: 'school' | 'station' | 'bus' | 'poi'; fid: string }) {
  const infra = useInfra()
  const find = (id: string): InfraProps | undefined => {
    for (const fc of [infra.schools, infra.stations, infra.bus]) {
      const f = fc?.features.find((x) => x.properties.id === id)
      if (f) return f.properties
    }
    return infra.poiFeatures.find((x) => x.properties.id === id)?.properties
  }
  const p = find(fid)
  const loading = kind === 'bus' ? infra.busLoading || !infra.bus : kind === 'poi' ? infra.poiLoading || !infra.cats.length
    : kind === 'school' ? !infra.schools : !infra.stations
  if (!p) {
    if (loading && !infra.error) return <Shell head={null} kind={null}>{() => <Skeleton />}</Shell>
    return <Shell head={null} kind={null}>{() => <Message text={`${UI.poi.notLoaded}: ${fid}`} testId="inspector-error" />}</Shell>
  }
  const layer = infra.man[INFRA_LAYER[kind] ?? 'pois']
  const cat = p.kind === 'poi' ? infra.cats.find((c) => c.key === p.category) : undefined
  const subtitle = p.kind === 'poi' ? [cat?.label, p.sub_category].filter(Boolean).join(' · ')
    : p.kind === 'school' ? p.level : p.kind === 'station' ? p.lines.join(', ') : p.kind === 'bus_stop' ? p.stop_type : null
  const head: Head = {
    kind, title: p.name, subtitle: subtitle || null, asOf: infraAsOf(p.as_of), dataAsOf: null, badges: [], unverified: false,
  }
  return (
    <Shell key={fid} head={head} kind={kind}>
      {() => (
        <PoiBody p={p} layer={layer} routesLayer={layer?.routes} routes={infra.routes} cats={infra.cats} byId={find} />
      )}
    </Shell>
  )
}

/** P13: 이 앱 카드(추정 시세 범위·등급·전세가율·필요한 내 돈·관련 사업). 원본 단지 인스펙터 맨 위, 이 앱에만 있는 단지는 이것만 */
function AppCard({ sel }: { sel: { kind: string; id: string } }) {
  const points = useAppLayer((s) => s.points)
  const noLocation = useAppLayer((s) => s.noLocation)
  const card = useAppLayer((s) => s.card)
  const p = appPointFor(points, sel, noLocation)
  if (!p) return null
  return <div data-testid="app-card" className="border-b border-ink/10 p-4">{card(p)}</div>
}

/** P38 F-2 대시보드 단지 카드 아래 "1km 안 미래 사업 n곳"(접힌 섹션, 0건 숨김 규칙 P37 그대로 — 그릴 사업이 없으면 숨김) */
function DashFutureNearby({ sel }: { sel: { kind: string; id: string } }) {
  const status = useMapStore((s) => s.future.status)
  const file = useMapStore((s) => s.future.file)
  const p = appPointFor(useAppLayer((s) => s.points), sel)
  if (status !== 'ready' || !p) return null
  const n = nearbyFutureProjects([p.lon, p.lat], drawableProjects(file)).length
  return (
    <div className="px-4 pb-2">
      <Accordion title="주변 미래 사업" summary={`1km 안 ${n}곳`} testId="dash-sec-future" promote>
        <Suspense fallback={null}>
          <FutureNearby point={[p.lon, p.lat]} />
        </Suspense>
      </Accordion>
    </div>
  )
}

/** P38 F-2 대시보드: 원본 단지 화면(실거래·단지 정보, 머리·탭 포함)을 접힌 섹션 하나로 */
function DashOriginSection({ id, previous }: { id: string; previous?: { name: string; year: number } }) {
  // P49 A-2 원본 지도 기록이 같은 자리의 이전 단지(재건축 전)면 새 단지 기록으로 보이지 않고, 지우지 않은 채 접힌 줄 하나로만 남긴다
  if (previous)
    return (
      <div className="px-4 pb-4">
        <Accordion title="실거래·단지 정보" summary={ORIGIN_PREVIOUS_COPY.summary} testId="dash-sec-origin" promote>
          <p className="text-xs text-ink-muted" data-testid="origin-none">
            {ORIGIN_PREVIOUS_COPY.none}
          </p>
          <details className="mt-1 text-xs" data-testid="origin-previous">
            <summary className="cursor-pointer text-ink-sub" data-testid="origin-previous-head">
              {ORIGIN_PREVIOUS_COPY.head(previous.name, previous.year)}
            </summary>
            <p className="mt-1 text-ink-muted">{ORIGIN_PREVIOUS_COPY.note}</p>
            <div className="mt-1 flex max-h-[60vh] min-h-0 flex-col overflow-hidden">
              <Selected kind="apartment" id={id} />
            </div>
          </details>
        </Accordion>
      </div>
    )
  return (
    <div className="px-4 pb-4">
      <Accordion title="실거래·단지 정보" summary="원본 지도 자료" testId="dash-sec-origin" promote>
        <div className="flex max-h-[60vh] min-h-0 flex-col overflow-hidden">
          <Selected kind="apartment" id={id} />
        </div>
      </Accordion>
    </div>
  )
}
export default function Inspector({ style, bare = false }: { style: CSSProperties; bare?: boolean }) {
  const dash = useDashMode()
  const selected = useMapStore((s) => s.selected)
  const parcelStatus = useMapStore((s) => s.parcel.status)
  // 빈 곳 클릭·URL 복원 필지(sel=parcel:{PNU})는 /map/parcel-at 결과(store.parcel)로 보여 준다
  const clickMode = isParcelLookup(selected) || (parcelStatus !== 'idle' && !selected)
  // 선택이 바뀌면 내용 맨 위로
  const ref = useRef<HTMLElement>(null)
  const key = clickMode ? `click:${parcelStatus}` : selected ? featureId(selected) : 'none'
  useEffect(() => {
    ref.current?.querySelector('[data-testid=inspector-body]')?.scrollTo?.({ top: 0 })
  }, [key])
  return (
    <GlassPanel
      as={bare ? 'div' : 'aside'}
      ref={ref}
      id="map-inspector"
      data-testid="right-panel"
      data-selected={selected ? featureId(selected) : ''}
      aria-label={UI.inspector.title}
      // 하단 시트 안(bare)에서는 시트가 글래스이므로 글래스를 겹치지 않는다 (glass.css .glass-bare)
      className={bare ? 'glass-bare @container flex h-full min-h-0 flex-col overflow-hidden text-sm' : '@container absolute flex flex-col overflow-hidden text-sm'}
      style={style}
    >
      {clickMode ? (
        <ClickParcel />
      ) : selected ? (
        selected.kind === 'apt' && dash ? (
          <DashComplexBody sel={selected} origin />
        ) : selected.kind === 'cx' && dash ? (
          <DashComplexBody sel={selected} origin={false} />
        ) : selected.kind === 'apt' ? (
          <>
            <AppCard sel={selected} />
            <FutureNearbySlot sel={selected} />
            <Selected kind="apartment" id={featureId(selected)} />
          </>
        ) : selected.kind === 'cx' ? (
          <div className="min-h-0 flex-1 overflow-y-auto" data-testid="inspector-body">
            <AppCard sel={selected} />
            <FutureNearbySlot sel={selected} />
            <p className="px-4 pb-4 text-xs text-ink-muted">원본 지도에 없는 단지라 실거래 차트는 없어요(이 앱 자료만 보여요)</p>
          </div>
        ) : selected.kind === 'future' ? (
          <div className="contents" data-text-budget={dash ? 'inspector' : undefined}>
            <Suspense fallback={<Skeleton />}>
              <FutureProjectCard id={selected.id} />
            </Suspense>
          </div>
        ) : selected.kind === 'regulation' && regulationIdForDoc(selected.id) ? (
          <RegulationSelected docId={selected.id} regId={regulationIdForDoc(selected.id)!} />
        ) : (INFRA_SELECT_KINDS as readonly string[]).includes(selected.kind) ? (
          <InfraSelected kind={selected.kind as 'school' | 'station' | 'bus' | 'poi'} fid={featureId(selected)} />
        ) : (
          <Selected kind={selected.kind as FeatureKind} id={selected.id} />
        )
      ) : dash ? (
        // P38 F-2 대시보드 빈 상태 2줄(40자 예산). 옛 긴 안내(UI.inspector.none·noneHelp·parcel.clickHint·hint)는 (i) 안
        <div className="space-y-1 p-4" data-testid="inspector-empty" data-text-budget="inspector-empty">
          <h2 className="sr-only">{UI.inspector.title}</h2>
          <p className="flex items-center gap-1">
            {DASH_EMPTY_LINES[0]}
            <span
              className="text-ink-muted"
              title={[UI.inspector.none, UI.inspector.noneHelp, UI.parcel.clickHint, UI.inspector.hint].join(' ')}
              aria-label={[UI.inspector.none, UI.inspector.noneHelp, UI.parcel.clickHint, UI.inspector.hint].join(' ')}
              data-testid="inspector-empty-info"
            >
              <Info size={13} aria-hidden="true" />
            </span>
          </p>
          <p className="text-xs text-ink-muted">{DASH_EMPTY_LINES[1]}</p>
        </div>
      ) : (
        <div className="space-y-2 p-4" data-testid="inspector-empty">
          <h2 className="font-semibold">{UI.inspector.title}</h2>
          <p className="text-ink-muted">{UI.inspector.none}</p>
          <p className="text-xs text-ink-muted">{UI.inspector.noneHelp}</p>
          <p className="text-xs text-ink-muted">{UI.parcel.clickHint}</p>
          <p className="text-xs text-ink-muted">{UI.inspector.hint}</p>
        </div>
      )}
    </GlassPanel>
  )
}
