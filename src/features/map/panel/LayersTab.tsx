/**
 * 레이어 탭 (P14 3-1·3-2). 그룹 접기·펼치기·그룹 전체 토글, 행마다 체크박스·색 칩·이름·건수·'확인 전'·정보 툴팁·투명도.
 * 건수·원천·기준일은 모두 /api/v1/map/manifest에서 읽는다 (숫자를 코드에 적지 않음).
 */
import { useEffect, useRef, useState } from 'react'
import { STATIC_GROUPS, ymLabel } from '../state/dates'
import { ChevronDown, ChevronRight, Info, SlidersHorizontal } from 'lucide-react'
import { REF_GEO_LAYER_IDS, REF_LAYERS_OFF_SHORT, type Manifest, type ManifestLayer } from '../api/map'
import { UI } from '../copy/ui'
import { BASEMAP_ORDER, BASEMAPS } from '../map/basemaps'
import { zoomBlocked } from '../map/reference'
import { useMapStore } from '../state/useMapStore'
import { PANEL_LAYER_IDS, type PanelLayerId } from '../state/url'
import { Tooltip } from '../ui/Floating'
import { LayerSwatch, type SwatchKind } from './LayerSwatch'
import { ChipSwatch, InfraZoomHint, infraSwatchIcon, PoiCategoryRows, SchoolLevelRows, SchoolSwatch, TriCheckbox } from './InfraRows'
import { ZoomHint } from './ZoomHint'
import { POI_KEYS, clickAll, triAll } from '../infra/poiSelect'
import type { InfraLayer } from '../infra/data'
import { useAppLayer } from '../state/appLayer'
import { GOSI_LINK_STYLE } from '../../../config/mapStyles'
import { ZoningLegend } from './ZoningLegend'
import { showPreparing } from '../three/viewState'
import { BUILDINGS_PREPARING } from '../three/ids'
import { useDashMode } from '../../../lib/dashMode'
import { DASH_OVERLAP_LABEL } from '../../../lib/dashCopy'
import { INTEREST_COPY } from '../../../lib/interestCopy'
import { useUiPrefs } from '../../../store/uiPrefs'
import { useAutoLayerState } from '../../../lib/autoLayerSession'
import { AUTO_LAYERS_COPY } from '../../../config/autoLayers'
import { WMS_DEFS, WMS_SOURCE_LINE, isWmsId, wmsLayersEnabled, type WmsId } from '../map/wmsLayers'
import { WMS_CHECKING_TEXT, WMS_PENDING_TEXT, ensureWmsProbe, retryWmsProbe, useWmsProbe } from '../map/wmsProbe'
import { WMS_FAILED_TEXT, WMS_RETRY_TEXT, useWmsStatus } from '../state/wmsStatus'

/**
 * P35 C-1 3D 건물 자료가 없을 때(배포 미리보기 등 — 동별 건물 파일은 H-54 확인 전이라 배포하지 않음) 한 줄.
 * 자료가 있으면 아무것도 그리지 않는다(지도 오른쪽 위 [2D | 3D] 버튼으로 바꾼다).
 */
export function Buildings3dRow() {
  const av = useMapStore((s) => s.buildings)
  const webgl2 = useMapStore((s) => s.webgl2)
  const bjd = useAppLayer((s) => s.bjd)
  if (!showPreparing(av, bjd, webgl2 === true)) return null
  return (
    <p className="rounded-xl bg-white/60 px-3 py-2 text-xs text-ink-muted" role="note" data-testid="buildings-3d-preparing">
      {BUILDINGS_PREPARING}
    </p>
  )
}

/** P17 B-5 이 앱이 더한 레이어: 초등학교 통학구역(참고, 기본 꺼짐) */
function AppZoneRow() {
  const z = useAppLayer((s) => s.zoneLayer)
  if (!z) return null
  return (
    <div className="rounded-xl bg-white/60 px-3 py-2" data-testid="layer-app-zones">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={z.on} onChange={z.toggle} data-testid="layer-app-zones-toggle" />
        <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[#2f7d6d]" aria-hidden="true" />
        <span>초등학교 통학구역</span>
        <span className="rounded-full bg-ink/8 px-1.5 py-px text-xs text-ink-muted">참고</span>
      </label>
      <p className="mt-1 text-xs text-ink-muted">
        실제 배정은 교육지원청에 확인해야 해요 · {z.source}
      </p>
    </div>
  )
}

const isPanelId = (s: string): s is PanelLayerId => (PANEL_LAYER_IDS as readonly string[]).includes(s)
const TREE_GROUPS = ['basemap', 'propedia', 'reference', 'market', 'infra'] as const

function swatchOf(l: ManifestLayer): SwatchKind {
  if (l.id === 'projects') return 'project'
  if (l.id.startsWith('impact')) return 'impact'
  if (l.id === 'parcels') return 'parcel'
  if (l.id.startsWith('regulation')) return 'regulation'
  if (l.id === 'apartments' && l.status === 'ready') return 'apartment'
  // P33 세 구역은 지도와 같은 상수 그림(지구단위계획구역은 WMS 준비 중이어도 모양을 먼저 보여 줌)
  if (l.id === 'ref-seoulplan') return 'zone-urbanProject'
  if (l.id === 'ref-uije') return 'zone-deemedZone'
  if (l.id === 'ref-district') return 'zone-districtUnit'
  if (l.ref) return l.kind === 'raster' ? 'raster' : 'reference'
  if (l.status !== 'ready') return l.kind === 'symbol' ? 'symbol' : l.kind === 'raster' ? 'raster' : 'pending'
  return 'pending'
}

function Badge({ children, tone = 'muted' }: { children: React.ReactNode; tone?: 'warn' | 'muted' }) {
  return (
    <span
      className={`rounded-full px-1.5 py-px text-xs font-semibold whitespace-nowrap ${
        tone === 'warn' ? 'bg-layer-regulation/15 text-warn' : 'bg-ink/8 text-ink-muted'
      }`}
    >
      {children}
    </span>
  )
}

function InfoTip({ l }: { l: ManifestLayer }) {
  const rows: [string, string | null][] = [
    [UI.layers.infoSource, l.source],
    [UI.layers.infoAsOf, l.as_of],
    [UI.layers.infoLicense, l.license],
    [UI.layers.infoPages, l.source_pages.length ? l.source_pages.join(', ') : null],
  ]
  return (
    <Tooltip
      testId={`layer-info-${l.id}`}
      content={
        <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-ink-muted">{k}</dt>
              <dd>{v ?? UI.layers.none}</dd>
            </div>
          ))}
          {l.note && <dd className="col-span-2 mt-1 text-ink-muted">{l.note}</dd>}
          {(l as InfraLayer).excluded && Object.keys((l as InfraLayer).excluded!).length > 0 && (
            <dd className="col-span-2 text-ink-muted">
              {UI.infra.excluded(Object.entries((l as InfraLayer).excluded!).map(([k, n]) => `${k} ${n}`).join(', '))}
            </dd>
          )}
        </dl>
      }
    >
      {(p) => (
        <button
          type="button"
          {...p}
          aria-label={`${l.name} ${UI.layers.info}`}
          className="rounded p-0.5 text-ink-muted hover:text-ink"
        >
          <Info size={14} aria-hidden="true" />
        </button>
      )}
    </Tooltip>
  )
}

function LayerRow({ l }: { l: ManifestLayer }) {
  const panelId = isPanelId(l.id) ? l.id : null
  const state = useMapStore((s) => (panelId ? s.layers[panelId] : null))
  const setVisible = useMapStore((s) => s.setLayerVisible)
  const setOpacity = useMapStore((s) => s.setLayerOpacity)
  const poiTri = useMapStore((s) => (l.id === 'pois' ? triAll(s.poi) : null))
  const zoom = useMapStore((s) => s.zoom)
  const asOf = useMapStore((s) => s.asOf)
  const [open, setOpen] = useState(false)
  // P33 D 용도지역 색인: 레이어를 켜면 바로 아래에. 지도 그림(WMS)이 아직 준비 중이라 '색인 보기'로도 연다
  const [zoningOpen, setZoningOpen] = useState(false)
  // P48 D131 단지를 골라 자동으로 켠 레이어 표시(글자)
  const autoOn = useAutoLayerState((s) => s.active && (s.autoLayers.includes(l.id) || (l.id === 'pois' && s.autoPoi.length > 0)))
  const enabled = l.status === 'ready' && panelId !== null
  const blockedAt = zoomBlocked(l.id, zoom)
  const inputId = `layer-${l.id}`
  return (
    <li
      role="treeitem"
      aria-level={2}
      aria-selected={false}
      aria-disabled={!enabled || undefined}
      aria-expanded={enabled ? open : undefined}
      data-testid={`layer-row-${l.id}`}
      className={`py-1 ${enabled ? '' : 'opacity-70'}`}
    >
      <div className="flex items-center gap-2">
        {poiTri !== null ? (
          // 편의시설 (P19-1): 6분류 모두 = 체크, 일부 = 일부 선택, 없음 = 빈칸. 일부·빈칸 → 모두 켜기, 체크 → 모두 끄기
          <TriCheckbox id={inputId} tri={poiTri} disabled={!enabled} testId={`layer-toggle-${l.id}`} className="h-4 w-4"
            onToggle={() => useMapStore.getState().setPoi(clickAll(useMapStore.getState().poi))} />
        ) : (
          <input
            id={inputId}
            type="checkbox"
            data-testid={`layer-toggle-${l.id}`}
            checked={!!state?.visible}
            disabled={!enabled}
            onChange={(e) => panelId && setVisible(panelId, e.target.checked)}
            className="h-4 w-4 shrink-0 accent-brand-indigo"
          />
        )}
        <label htmlFor={inputId} className="flex min-w-0 flex-1 items-center gap-2">
          <span className="flex shrink-0">
            {l.id === 'pois' && l.status === 'ready' ? (
              <PoiLegend opacity={state ? Math.max(0.15, state.opacity / 100) : 1} />
            ) : l.id === 'schools' && l.status === 'ready' ? (
              <span style={{ opacity: state ? Math.max(0.15, state.opacity / 100) : 1 }}>
                <SchoolSwatch />
              </span>
            ) : l.group === 'infra' && l.status === 'ready' && infraSwatchIcon(l.id) ? (
              <span className="flex w-7 justify-center" style={{ opacity: state ? Math.max(0.15, state.opacity / 100) : 1 }}>
                <ChipSwatch icon={infraSwatchIcon(l.id)!} />
              </span>
            ) : (
              <LayerSwatch kind={swatchOf(l)} opacity={state ? state.opacity / 100 : 1} />
            )}
          </span>
          <span className="leading-tight break-keep">{l.name}</span>
        </label>
        {l.status === 'ready' && l.count !== null && (
          <span className="text-xs text-ink-muted tabular-nums" data-testid={`layer-count-${l.id}`}>
            {UI.layers.count(l.count)}
          </span>
        )}
        {l.status === 'ready' && l.unverified && <Badge tone="warn">{UI.layers.unverified}</Badge>}
        {l.status === 'ready' && l.badge && <Badge>{l.badge}</Badge>}
        {l.status === 'not_adopted' && <Badge tone="warn">{UI.layers.notAdopted}</Badge>}
        {l.status === 'pending' && (
          <span className="flex flex-col items-end gap-0.5">
            <Badge>{UI.layers.pending(l.available_from ?? '')}</Badge>
            {l.badge && <Badge>{l.badge}</Badge>}
          </span>
        )}
        <InfoTip l={l} />
        {enabled && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={`${l.name} ${UI.layers.opacity} ${open ? UI.layers.collapse : UI.layers.expand}`}
            aria-expanded={open}
            data-testid={`layer-expand-${l.id}`}
            className="rounded p-0.5 text-ink-muted hover:text-ink"
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      {autoOn && (
        <p className="mt-0.5 ml-6 text-xs text-brand-indigo" data-testid={`layer-auto-${l.id}`}>
          {AUTO_LAYERS_COPY.autoMark}
        </p>
      )}
      {enabled && open && state && panelId && (
        <label className="mt-1 ml-6 flex items-center gap-2 text-xs text-ink-muted">
          {UI.layers.opacity}
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={state.opacity}
            data-testid={`layer-opacity-${l.id}`}
            onChange={(e) => setOpacity(panelId, Number(e.target.value))}
            className="flex-1 accent-brand-indigo"
          />
          <span className="w-9 text-right tabular-nums">{state.opacity}%</span>
        </label>
      )}
      {l.id === 'ref-zoning' && !state?.visible && (
        <button
          type="button"
          className="mt-1 ml-6 whitespace-nowrap rounded-control px-1.5 py-0.5 text-xs font-semibold text-primary-ink hover:bg-white"
          aria-expanded={zoningOpen}
          onClick={() => setZoningOpen((v) => !v)}
          data-testid="zoning-legend-toggle"
        >
          {zoningOpen ? '색인 접기' : '색인 보기'}
        </button>
      )}
      {l.id === 'ref-zoning' && (state?.visible || zoningOpen) && <ZoningLegend />}
      {l.id === 'impact500' && <p className="mt-1 ml-6 text-xs text-ink-muted">{UI.layers.impactNote}</p>}
      {l.id === 'apartments' && l.status === 'ready' && (
        <p className="mt-1 ml-6 text-xs text-ink-muted" data-testid="apartment-legend-note">
          {l.note ?? UI.apartment.layerNote}
          {l.boundary_note ? ` · ${l.boundary_note}` : ''}
        </p>
      )}
      {enabled && blockedAt !== null && <ZoomHint minZoom={blockedAt} testId={`layer-zoomhint-${l.id}`} />}
      {/* P51 공식 참고 WMS 3종(준비됐을 때): 한 줄 설명 · 출처 · 연속 실패면 그 줄에 안내 + [다시 시도](D153) */}
      {isWmsId(l.id) && l.status === 'ready' && <WmsRowNotes id={l.id} visible={!!state?.visible} />}
      {/* P51R D157 실행 때 시험 그림 결과: 시험 중 "확인 중…", 실패 "브이월드 연결 확인 중이에요(준비 중)" + [다시 시도](사유는 보이지 않음) */}
      {isWmsId(l.id) && l.status === 'pending' && <WmsProbeNote id={l.id} />}
      {/* P63-1 결정 D: 서울시 두 참고 레이어는 이용 조건 때문에 막힘 — 체크 칸 옆 ⓘ 말고도 줄 아래 한 줄로 까닭 */}
      {(REF_GEO_LAYER_IDS as readonly string[]).includes(l.id) && l.status === 'pending' && (
        <p className="mt-1 ml-6 text-xs text-ink-muted" data-testid={`layer-ref-off-${l.id}`}>
          {REF_LAYERS_OFF_SHORT}
        </p>
      )}
      {asOf && l.status === 'ready' && (STATIC_GROUPS as readonly string[]).includes(l.group) && (
        <p className="mt-1 ml-6 text-xs text-ink-muted" data-testid={`layer-static-${l.id}`}>{UI.time.staticNote(ymLabel(l.as_of))}</p>
      )}
      {l.group === 'infra' && l.status === 'ready' && <InfraZoomHint l={l as InfraLayer} />}
      {l.id === 'schools' && l.status === 'ready' && <SchoolLevelRows />}
      {l.id === 'pois' && l.status === 'ready' && <PoiCategoryRows l={l as InfraLayer} />}
      {l.id === 'parcels' && l.count_by_judgment && (
        // P33 고시 연결 선 3종(지도와 같은 상수): 포함 = 실선, 포함될 수 있음 = 점선, 참고 = 가는 점선
        <ul className="mt-1 ml-6 space-y-0.5 text-xs text-ink-muted" data-testid="parcel-legend">
          {(
            [
              ['included', 'parcel', l.count_by_judgment.included],
              ['maybe', 'parcel-likely', l.count_by_judgment.likely],
              ['reference', 'parcel-reference', l.count_by_judgment.possible],
            ] as const
          ).map(([k, kind, n]) => (
            <li key={k} className="flex items-center gap-1.5" data-testid={`parcel-legend-${k}`}>
              <LayerSwatch kind={kind} />
              <span className="flex-1">{GOSI_LINK_STYLE[k].label}</span>
              <span className="tabular-nums">{UI.layers.count(n)}</span>
            </li>
          ))}
          <li>{GOSI_LINK_STYLE.maybe.note}</li>
        </ul>
      )}
    </li>
  )
}

/** 편의시설 범례 (P19-1): 켠 분류 아이콘만. 모두 꺼져 있으면 대표 아이콘 하나 */
/** P51R WMS 줄 아래(준비 중일 때): 시험 중이면 "확인 중…", 시험이 실패했으면 안내 + [다시 시도](세 레이어 같은 시험) */
function WmsProbeNote({ id }: { id: WmsId }) {
  const probe = useWmsProbe((s) => s.state)
  if (!wmsLayersEnabled()) return null
  if (probe !== 'pending')
    return (
      <p className="mt-1 ml-6 text-xs text-ink-muted" role="status" data-testid={`wms-checking-${id}`}>
        {WMS_CHECKING_TEXT}
      </p>
    )
  return (
    <p className="mt-1 ml-6 flex flex-wrap items-center gap-1 text-xs text-ink-muted" role="status" data-testid={`wms-pending-${id}`}>
      {WMS_PENDING_TEXT}
      <button
        type="button"
        className="rounded-control border border-primary-border px-2 py-0.5 font-semibold text-primary-ink"
        onClick={() => void retryWmsProbe()}
        data-testid={`wms-probe-retry-${id}`}
      >
        {WMS_RETRY_TEXT}
      </button>
    </p>
  )
}

/** P51 WMS 줄 아래: 한 줄 설명·출처, 실패하면 안내 + 다시 시도(그 레이어만) */
function WmsRowNotes({ id, visible }: { id: WmsId; visible: boolean }) {
  const failed = useWmsStatus((s) => s.failed[id])
  const retry = useWmsStatus((s) => s.retry)
  return (
    <div className="mt-1 ml-6 space-y-0.5 text-xs text-ink-muted" data-testid={`wms-notes-${id}`}>
      {visible && failed && (
        <p className="flex flex-wrap items-center gap-1 text-warn" role="status" data-testid={`wms-failed-${id}`}>
          {WMS_FAILED_TEXT}
          <button type="button" className="rounded-control border border-primary-border px-2 py-0.5 font-semibold text-primary-ink" onClick={() => retry(id)} data-testid={`wms-retry-${id}`}>
            {WMS_RETRY_TEXT}
          </button>
        </p>
      )}
      <p>{WMS_DEFS[id].legend}</p>
      <p data-testid={`wms-source-${id}`}>{WMS_SOURCE_LINE}</p>
    </div>
  )
}

function PoiLegend({ opacity }: { opacity: number }) {
  const sel = useMapStore((s) => s.poi)
  const on = POI_KEYS.filter((k) => k in sel)
  return (
    <span className="flex min-w-7 justify-center -space-x-1.5" style={{ opacity }} data-testid="poi-legend" data-on={on.join(',')}>
      {(on.length ? on : ['convenience']).map((k) => <ChipSwatch key={k} icon={k} small={on.length > 1} />)}
    </span>
  )
}

function GroupCheckbox({ ids, name }: { ids: PanelLayerId[]; name: string }) {
  const layers = useMapStore((s) => s.layers)
  const setMany = useMapStore((s) => s.setLayersVisible)
  const ref = useRef<HTMLInputElement>(null)
  const on = ids.filter((id) => layers[id].visible).length
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = on > 0 && on < ids.length
  }, [on, ids.length])
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={UI.layers.groupToggle(name)}
      data-testid="group-toggle"
      disabled={ids.length === 0}
      checked={ids.length > 0 && on === ids.length}
      onChange={() => setMany(ids, on !== ids.length)}
      className="h-4 w-4 accent-brand-indigo"
    />
  )
}

function BasemapRows() {
  const basemap = useMapStore((s) => s.basemap)
  const setBasemap = useMapStore((s) => s.setBasemap)
  return (
    <>
      {BASEMAP_ORDER.map((id) => (
        <li key={id} role="treeitem" aria-level={2} aria-selected={basemap === id} className="py-1">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="basemap"
              data-basemap-option={id}
              checked={basemap === id}
              onChange={() => setBasemap(id)}
              className="h-4 w-4 accent-brand-indigo"
            />
            {BASEMAPS[id].label}
          </label>
        </li>
      ))}
    </>
  )
}


/** 그룹 줄 '켜진 수'(대시보드) */
function GroupOnCount({ ids, basemap }: { ids: PanelLayerId[]; basemap: boolean }) {
  const layers = useMapStore((s) => s.layers)
  if (basemap) return null
  const on = ids.filter((id) => layers[id].visible).length
  return (
    <span className="ml-auto text-xs font-normal text-ink-muted tabular-nums" data-testid="layer-group-on" data-budget-item>
      {on}
    </span>
  )
}

/** P48 D131 "단지를 고르면 관련 레이어 켜기"(대시보드, 기본 켬, uiPrefs autoLayers) + 설명 한 줄 */
function AutoLayersSwitch() {
  const on = useUiPrefs((s) => s.autoLayers)
  return (
    <div className="rounded-xl bg-white/60 px-3 py-2" data-testid="auto-layers">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-describedby="auto-layers-help"
        data-testid="auto-layers-switch"
        onClick={() => useUiPrefs.getState().setAutoLayers(!on)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="min-w-0">{AUTO_LAYERS_COPY.switch}</span>
        <span aria-hidden="true" className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? 'bg-brand-indigo' : 'bg-ink/25'}`}>
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-4.5' : 'left-0.5'}`} />
        </span>
      </button>
      <p id="auto-layers-help" className="mt-1 text-xs text-ink-muted" data-testid="auto-layers-help">
        {AUTO_LAYERS_COPY.help}
      </p>
    </div>
  )
}

/** P48 단지 선택 중 공식 참고 레이어를 하나도 켜지 못했을 때(지금은 늘): 묶음 머리 바로 아래 작은 글. 준비 중 레이어를 켜는 척하지 않는다 */
function NoOfficialNote() {
  const show = useAutoLayerState((s) => s.active && s.officialReady === 0)
  const on = useUiPrefs((s) => s.autoLayers)
  if (!show || !on) return null
  return (
    <p className="mt-0.5 ml-7 text-xs font-normal text-ink-muted" data-testid="auto-layers-no-official">
      {AUTO_LAYERS_COPY.noOfficial}
    </p>
  )
}

/** P43 C-3 "관심 단지만 보기"(대시보드, 기본 끔, 화면 메모리만): 켜면 지도 핀을 관심 단지만 */
function InterestOnlySwitch() {
  const on = useAppLayer((s) => s.interestOnly)
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      data-testid="interest-only-switch"
      title={INTEREST_COPY.onlyLayerHelp}
      onClick={() => useAppLayer.setState({ interestOnly: !on })}
      className="flex w-full items-center justify-between gap-2 rounded-xl bg-white/60 px-3 py-2 text-left"
    >
      <span className="min-w-0">{INTEREST_COPY.onlyLayer}</span>
      <span aria-hidden="true" className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? 'bg-brand-indigo' : 'bg-ink/25'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-4.5' : 'left-0.5'}`} />
      </span>
    </button>
  )
}

export function LayersTab({ manifest }: { manifest: Manifest }) {
  const dash = useDashMode()
  const overlap = useMapStore((s) => s.overlap)
  const setOverlap = useMapStore((s) => s.setOverlap)
  // P38 F-1 대시보드: 상위 그룹만 보이고 모두 접힌 채 시작(그룹을 펼쳐야 세부 레이어·설명)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => (dash ? Object.fromEntries(TREE_GROUPS.map((g) => [g, true])) : {}))
  const groupName = Object.fromEntries(manifest.groups.map((g) => [g.id, g.name]))
  // P51R D157 공식 참고 묶음을 처음 그릴 때 WMS 시험 그림 1장(세션당 한 번, 스위치가 꺼져 있으면 안 함)
  useEffect(() => {
    void ensureWmsProbe()
  }, [])

  return (
    <div className="space-y-3">
      <button
        type="button"
        role="switch"
        aria-checked={overlap}
        data-testid="overlap-switch"
        title={UI.layers.overlapHelp}
        onClick={() => setOverlap(!overlap)}
        className="flex w-full items-center justify-between gap-2 rounded-xl bg-white/60 px-3 py-2 text-left"
      >
        <span className="flex min-w-0 items-center gap-1">
          {dash ? DASH_OVERLAP_LABEL : UI.layers.overlap}
          {dash && (
            <span className="text-ink-muted" aria-label={UI.layers.overlapHelp} title={UI.layers.overlapHelp} data-testid="overlap-info">
              <Info size={13} aria-hidden="true" />
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${overlap ? 'bg-brand-indigo' : 'bg-ink/25'}`}
        >
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${overlap ? 'left-4.5' : 'left-0.5'}`}
          />
        </span>
      </button>
      {dash && <InterestOnlySwitch />}
      {dash && <AutoLayersSwitch />}

      <AppZoneRow />
      <Buildings3dRow />
      <ul role="tree" aria-label={UI.layers.treeLabel} data-testid="layer-tree" className="space-y-2">
        {TREE_GROUPS.map((g) => {
          const rows = manifest.layers.filter((l) => l.group === g)
          const toggleable = rows.filter((l) => l.status === 'ready' && isPanelId(l.id)).map((l) => l.id as PanelLayerId)
          const isOpen = !collapsed[g]
          const name = groupName[g] ?? g
          return (
            <li key={g} role="treeitem" aria-level={1} aria-expanded={isOpen} aria-selected={false} aria-label={name}
              data-testid={`layer-group-${g}`}>
              <div className="flex items-center gap-2 font-semibold">
                <button
                  type="button"
                  onClick={() => setCollapsed((c) => ({ ...c, [g]: isOpen }))}
                  aria-label={`${name} ${isOpen ? UI.layers.collapse : UI.layers.expand}`}
                  className="rounded p-0.5 text-ink-muted hover:text-ink"
                >
                  {isOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                </button>
                {g !== 'basemap' && <GroupCheckbox ids={toggleable} name={name} />}
                {/* P38 대시보드 그룹 줄 제목 12자 예산: 'Propedia ' 접두는 떼고(전체 이름은 title) */}
                <span data-role={dash ? 'title' : undefined} title={dash ? name : undefined}>
                  {dash ? name.replace(/^Propedia\s+/, '') : name}
                </span>
                {dash && <GroupOnCount ids={toggleable} basemap={g === 'basemap'} />}
              </div>
              {dash && g === 'reference' && <NoOfficialNote />}
              {isOpen && (
                <ul role="group" className="mt-1 ml-5">
                  {g === 'basemap' ? <BasemapRows /> : rows.map((l) => <LayerRow key={l.id} l={l} />)}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
