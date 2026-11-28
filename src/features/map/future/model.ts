/**
 * P37 미래 사업 화면 규칙(순수 함수, tests/p37-future-layers·p37-demolish·p37-nearby·p37-project-card).
 *
 * | 레이어          | 대상                    | 보이는 때                 | 모양 |
 * | future-fill     | A 구역·B 동 덩어리      | 3D + 계획 보기            | fill-extrusion, FUTURE_STYLE.fill 0.45, 높이 = 빌드 결과 height_m |
 * | future-outline  | A 구역 경계·B 동 바닥   | 계획 보기(2D·3D)          | 점선 FUTURE_STYLE.line |
 * | future-label    | 사업마다 하나(HTML 마커) | 계획 보기(2D·3D)          | A "계획 최고 n층" · B "계획 n층" (+ " · 검토 전") |
 * | bld-demolish    | 사람이 확인한 demolish  | 3D + 계획 보기            | building3d.demolish 0.25(지금 건물 레이어 4개는 이 id를 뺀다) |
 * 높이는 빌드 결과를 그대로 쓴다(층수 × 층고를 화면에서 다시 계산하지 않음). rights_hold 사업은 그리지 않는다(H-06 결론 전).
 */
import type { LayerSpecification } from 'maplibre-gl'
import { FUTURE_STYLE, dashPaint } from '../../../config/mapStyles'
import { PROJECT_STAGES, type ProjectKind } from '../../../domain/projectStages'
import type { FutureBuildingProps, FutureNumber, FutureProjectOut, FutureProjectsFile } from '../../../data/future'
import type { FloorsSource, MassingBuildingProps, MassingFile, PlanStage } from '../../../data/massing'
import { EXISTING_PROJECTS_SOURCE, FUTURE_LAYERS, FUTURE_SOURCE, NEARBY_M, type FutureView } from './ids'

/** 미래 덩어리 자리: 지금 건물 위, 선(동 경계·통학구역) 아래 */
export const FUTURE_FILL_BEFORE = ['focus-dong-line', 'app-zone-line'] as const
/** 미래 점선 자리: 선 무리 위, 단지 핀 아래(핀·라벨이 가려지지 않게) */
export const FUTURE_OUTLINE_BEFORE = ['app-cx-cluster', 'app-cx-circle'] as const

export function futureLayers(): LayerSpecification[] {
  const dash = dashPaint(FUTURE_STYLE.shape)
  return [
    {
      id: FUTURE_LAYERS.fill,
      type: 'fill-extrusion',
      source: FUTURE_SOURCE,
      paint: {
        'fill-extrusion-color': FUTURE_STYLE.fill,
        'fill-extrusion-opacity': FUTURE_STYLE.fillOpacity,
        'fill-extrusion-height': ['get', 'height_m'],
        'fill-extrusion-base': 0,
      },
    } as LayerSpecification,
    {
      id: FUTURE_LAYERS.outline,
      type: 'line',
      source: FUTURE_SOURCE,
      paint: { 'line-color': FUTURE_STYLE.line, 'line-width': FUTURE_STYLE.lineWidth, ...(dash ? { 'line-dasharray': dash } : {}) },
    } as LayerSpecification,
  ]
}

/** 보기 시점 → 레이어 보이기(지금 = 모두 숨김, 계획 2D = 점선만, 계획 3D = 덩어리 + 점선). 라벨은 계획 보기면 2D·3D 모두 */
export function futureVisibility(view: FutureView, is3d: boolean): { fill: boolean; outline: boolean; labels: boolean; demolish: boolean } {
  const plan = view === 'plan'
  return { fill: plan && is3d, outline: plan, labels: plan, demolish: plan && is3d }
}

/** 그릴 사업: 권리 보류(공공누리 4유형 + H-06 확인 전)는 빼고 */
export function drawableProjects(file: Pick<FutureProjectsFile, 'projects'> | null | undefined): FutureProjectOut[] {
  return (file?.projects ?? []).filter((p) => !p.rights_hold)
}

/** 도형에서도 권리 보류 사업을 뺀다 */
export function drawableFeatures<G>(
  fc: { type: 'FeatureCollection'; features: { properties: FutureBuildingProps; geometry: G }[] },
): { type: 'FeatureCollection'; features: { properties: FutureBuildingProps; geometry: G }[] } {
  return { type: 'FeatureCollection', features: fc.features.filter((f) => !f.properties.rights_hold) }
}

/** 사업 높이 중 가장 높은 층(A = 최고 층수, B = 최고 동 층수) */
export function topFloors(p: Pick<FutureProjectOut, 'heights'>): FutureNumber | null {
  return p.heights.reduce<FutureNumber | null>((a, h) => (!a || h.floors.value > a.value ? h.floors : a), null)
}

export function labelText(p: Pick<FutureProjectOut, 'precision' | 'heights' | 'review'>): string {
  const n = topFloors(p)?.value
  const base = n === undefined ? '계획' : p.precision === 'A' ? `계획 최고 ${n}층` : `계획 ${n}층`
  return p.review.status === '검토 전' ? `${base} · 검토 전` : base
}

type Ring = number[][]
/** 다각형 무리의 넓이 중심(가장 큰 다각형 바깥 고리) — 라벨 자리 */
export function zoneCenter(zone: readonly (readonly Ring[])[]): [number, number] | null {
  let best: { a: number; c: [number, number] } | null = null
  for (const poly of zone) {
    const r = poly[0]
    if (!r || r.length < 4) continue
    let a = 0
    let cx = 0
    let cy = 0
    for (let i = 0; i < r.length - 1; i++) {
      const [x0 = 0, y0 = 0] = r[i]!
      const [x1 = 0, y1 = 0] = r[i + 1]!
      const k = x0 * y1 - x1 * y0
      a += k
      cx += (x0 + x1) * k
      cy += (y0 + y1) * k
    }
    if (Math.abs(a) < 1e-14) continue
    const c: [number, number] = [cx / (3 * a), cy / (3 * a)]
    if (!best || Math.abs(a) > best.a) best = { a: Math.abs(a), c }
  }
  return best?.c ?? null
}

export interface FutureLabel {
  id: string
  text: string
  at: [number, number]
}
/** 이름 앞 대괄호 표식(가상 예시 모드의 가상 사업 이름 접두)을 라벨에도 붙인다 — 접두 글자는 코드에 쓰지 않고 이름에서 가져온다 */
const bracketPrefix = (name: string): string => /^\[[^\]]{1,8}\]/.exec(name)?.[0] ?? ''

export function projectLabels(projects: readonly FutureProjectOut[]): FutureLabel[] {
  return projects.flatMap((p) => {
    const at = zoneCenter(p.zone)
    const pre = bracketPrefix(p.name)
    return at ? [{ id: p.id, text: pre ? `${pre} ${labelText(p)}` : labelText(p), at }] : []
  })
}

/** 계획 보기에서 흐리게 할 지금 건물(사람이 확인한 demolish만 — 자동 후보는 쓰지 않음) */
export function demolishIds(projects: readonly Pick<FutureProjectOut, 'demolish'>[]): string[] {
  return [...new Set(projects.flatMap((p) => p.demolish))].sort()
}

export const anyReviewPending = (projects: readonly Pick<FutureProjectOut, 'review'>[]): boolean => projects.some((p) => p.review.status === '검토 전')

// ── 거리("1km 안", 새 결정 2) ─────────────────────────────

const M_PER_DEG_LAT = 111_320
function inRing(x: number, y: number, r: Ring): boolean {
  let inside = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi = 0, yi = 0] = r[i]!
    const [xj = 0, yj = 0] = r[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/** 점(경위도)에서 구역 경계까지 최단 거리(m). 점이 구역 안이면 0. 점 위도에서 평면으로 펴서 잰다(1km 안팎 오차 0.1% 안) */
export function distanceToZoneM(point: readonly [number, number], zone: readonly (readonly Ring[])[]): number | null {
  const [lon, lat] = point
  const kx = M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180)
  const ky = M_PER_DEG_LAT
  let best = Infinity
  for (const poly of zone) {
    const outer = poly[0]
    if (!outer) continue
    if (inRing(lon, lat, outer) && !poly.slice(1).some((h) => inRing(lon, lat, h))) return 0
    for (const r of poly)
      for (let i = 0; i < r.length - 1; i++) {
        const [ax = 0, ay = 0] = r[i]!
        const [bx = 0, by = 0] = r[i + 1]!
        best = Math.min(best, segDist(lon * kx, lat * ky, ax * kx, ay * ky, bx * kx, by * ky))
      }
  }
  return Number.isFinite(best) ? best : null
}

export interface NearbyFuture {
  project: FutureProjectOut
  /** m, 10m 단위 반올림(표시용) */
  distanceM: number
}
/** 단지 대표점에서 1km(NEARBY_M, 경계 포함) 안의 미래 사업, 가까운 순 */
export function nearbyFutureProjects(point: readonly [number, number], projects: readonly FutureProjectOut[], limitM = NEARBY_M): NearbyFuture[] {
  return projects
    .map((p) => ({ project: p, d: distanceToZoneM(point, p.zone) }))
    .filter((x): x is { project: FutureProjectOut; d: number } => x.d !== null && x.d <= limitM)
    .sort((a, b) => a.d - b.d || (a.project.id < b.project.id ? -1 : 1))
    .map((x) => ({ project: x.project, distanceM: Math.round(x.d / 10) * 10 }))
}

// ── 카드 ─────────────────────────────

/** 원문 쪽 링크: 주소가 PDF면 #page=n을 붙인 링크, 아니면 주소(있으면)와 "원문 n쪽" 글 */
export function pageLink(url: string | null, page: number): { href: string | null; pageText: string; pdf: boolean } {
  const pageText = `원문 ${page}쪽`
  if (!url) return { href: null, pageText, pdf: false }
  const pdf = /\.pdf($|[?#])/i.test(url)
  return { href: pdf ? `${url.split('#')[0]}#page=${page}` : url, pageText, pdf }
}

export type StageState = 'done' | 'current' | 'todo'
/** 단계 줄: 목록(projectStages.ts) 이름 그대로, 지나온 단계·지금·남은 단계 */
export function stageLine(kind: string, index: number): { name: string; state: StageState }[] {
  const list = PROJECT_STAGES[kind as ProjectKind] ?? []
  return list.map((s, i) => ({ name: s.name, state: i < index ? 'done' : i === index ? 'current' : 'todo' }))
}

// ── P60 계획 모형(동별 3D) 화면 규칙(tests/p60-massing-screen). 불러오기는 future/massing.ts(FutureLayer 묶음만) ─────────────
//
// | 레이어               | 대상                         | 보이는 때            | 모양 |
// | future-massing-fill  | 모형 동(탑·저층부·시설)      | 3D + 계획 보기       | fill-extrusion(지금 건물과 같은 레이어 종류·같은 조명), 높이 height · 바닥 base_height, 색 FUTURE_STYLE.fill 반투명(투명도 줄이기면 불투명) |
// | future-massing-line  | 모형 동 바닥 테두리          | 계획 보기(2D·3D)     | 실선 FUTURE_STYLE.line(흑백에서도 지금 건물과 구분) |
// 모형이 있는 사업은 육면체(future-fill)를 그리지 않고 구역 점선만 남긴다. 구역 안 지금 건물(hide_existing)은 계획 보기에서 숨긴다. 모형이 없으면 지금 그대로(LOD0).
// 판정(신호등)·충족률·목적별 순서에는 쓰지 않는다(D171).

export const MASSING_SOURCE = 'future-massing'
export const MASSING_LAYERS = { fill: 'future-massing-fill', line: 'future-massing-line' } as const

/** 화면 문구(한 곳) */
export const MASSING_COPY = {
  cardNote: '계획 도면을 보고 만든 추정 모형이에요. 실제와 다를 수 있어요.',
  badge: '추정·확인 전',
  /** P60-2: 사업 카드 200자 한도 때문에 '모형 출처' → '출처'(은마 카드 202 → 200자) */
  sourcesTitle: '출처',
  /** P60-2 1-4 배치도 세대수가 고시와 다를 때(배치도가 고시보다 앞선 안일 수 있음) */
  preNotice: '배치도는 고시 이전 안일 수 있어요.',
  floorsSource: { notice: '고시', site_plan: '배치도 표기', rendering_estimate: '조감도로 어림', unknown: '층수 자료 없음' } satisfies Record<FloorsSource, string>,
  /** P61-1 D234 계획 단계 한 줄(출처 줄 앞). notice·approved는 지금 문구 그대로라 줄 없음 */
  planStage: {
    concept: '구상 단계의 예시 배치예요. 크게 바뀔 수 있어요.',
    notice: null,
    approved: null,
    unknown: '계획 단계를 확인하지 못했어요.',
  } satisfies Record<PlanStage, string | null>,
} as const

/** P61-1 2-2 이름이 없을 때: 탑 = 동 번호 확인 전, 저층부·시설 = 부대시설(기록 안 임시 id "u1" 등은 화면에 쓰지 않는다) */
export const MASSING_NAME_COPY = { towerNoLabel: '동 번호 확인 전', facilityNoLabel: '부대시설' } as const

/** 동 이름: 탑은 label + "동"(없으면 동 번호 확인 전), 저층부·시설은 label 그대로(없으면 부대시설) */
export function massingBuildingName(p: Pick<MassingBuildingProps, 'part' | 'label'>): string {
  if (p.part === 'tower') return p.label ? `${p.label}동` : MASSING_NAME_COPY.towerNoLabel
  return p.label ?? MASSING_NAME_COPY.facilityNoLabel
}

/** 동 누름 글: "101동 · 약 49층 (고시)" · "동 번호 확인 전 · 약 49층 (조감도로 어림)" · "어린이집 · 약 1층 (…)" — 층수는 저층부 위 탑이면 저층부 층까지 더한 꼭대기 층 */
export function massingPopupText(p: Pick<MassingBuildingProps, 'part' | 'label' | 'floors' | 'base_floors' | 'floors_source'>): string {
  return `${massingBuildingName(p)} · 약 ${p.base_floors + p.floors}층 (${MASSING_COPY.floorsSource[p.floors_source]})`
}

export function massingLayers(opaque: boolean): LayerSpecification[] {
  return [
    {
      id: MASSING_LAYERS.fill,
      type: 'fill-extrusion',
      source: MASSING_SOURCE,
      paint: {
        'fill-extrusion-color': FUTURE_STYLE.fill,
        'fill-extrusion-opacity': opaque ? 1 : FUTURE_STYLE.fillOpacity,
        'fill-extrusion-height': ['get', 'height'],
        'fill-extrusion-base': ['get', 'base_height'],
      },
    } as LayerSpecification,
    {
      id: MASSING_LAYERS.line,
      type: 'line',
      source: MASSING_SOURCE,
      paint: { 'line-color': FUTURE_STYLE.line, 'line-width': FUTURE_STYLE.lineWidth },
    } as LayerSpecification,
  ]
}

/** 보이기: 덩어리는 3D + 계획 보기, 바닥 테두리는 계획 보기(2D·3D) */
export function massingVisibility(plan: boolean, is3d: boolean): { fill: boolean; line: boolean } {
  return { fill: plan && is3d, line: plan }
}

/** 육면체(future-fill)에서 모형이 있는 사업을 뺀다(없으면 필터 없음) */
export function boxFilterExcluding(projects: readonly string[]): unknown[] | null {
  return projects.length ? ['!', ['in', ['get', 'project_id'], ['literal', [...projects].sort()]]] : null
}

/** 계획 보기에서 숨길 지금 건물 id(받은 모형의 hide_existing 합) */
export function massingHiddenIds(files: readonly Pick<MassingFile, 'hide_existing'>[]): string[] {
  return [...new Set(files.flatMap((f) => f.hide_existing))].sort()
}

/** 모형 동 모두를 소스 하나로(사업마다 promoteId fid) */
export function massingCollection(files: readonly MassingFile[]): { type: 'FeatureCollection'; features: MassingFile['features'] } {
  return { type: 'FeatureCollection', features: [...files].sort((a, b) => (a.project < b.project ? -1 : 1)).flatMap((f) => f.features) }
}

const ringCentroid = (r: readonly number[][]): [number, number] => {
  const pts = r.length > 1 && r[0]![0] === r[r.length - 1]![0] && r[0]![1] === r[r.length - 1]![1] ? r.slice(0, -1) : r
  return [pts.reduce((s, q) => s + q[0]!, 0) / pts.length, pts.reduce((s, q) => s + q[1]!, 0) / pts.length]
}

/** "계획 최고 n층" 라벨 자리 = 가장 높은 동 바닥 가운데(같은 높이면 동 번호 순 첫째) */
export function tallestBuilding(f: Pick<MassingFile, 'features'>): { id: string; floors: number; at: [number, number] } | null {
  let best: { id: string; floors: number; at: [number, number] } | null = null
  for (const ft of f.features) {
    const n = ft.properties.base_floors + ft.properties.floors
    if (!best || n > best.floors || (n === best.floors && ft.properties.id < best.id)) best = { id: ft.properties.id, floors: n, at: ringCentroid(ft.geometry.coordinates[0]!) }
  }
  return best
}

/** 상자 [서, 남, 동, 북]가 화면 범위와 겹치는가 */
export function bboxInView(b: readonly [number, number, number, number], v: { west: number; south: number; east: number; north: number }): boolean {
  return b[0] <= v.east && b[2] >= v.west && b[1] <= v.north && b[3] >= v.south
}

/** 지금 지도 사업(propedia_projects)과 같은 곳인가(새 결정 4: 도형 출처가 그 레이어 + id = project_key) */
export function isExistingLayerProject(p: { geometry_source: string }): boolean {
  return p.geometry_source === EXISTING_PROJECTS_SOURCE
}
/** 지금 지도 사업 project_key → 그 미래 사업(또는 자료 대기). 없으면 null */
export function futureForExisting(
  file: Pick<FutureProjectsFile, 'projects' | 'pending'> | null | undefined,
  projectKey: string | null | undefined,
): { kind: 'ready'; project: FutureProjectOut } | { kind: 'pending'; id: string; missing: string[] } | null {
  if (!file || !projectKey) return null
  const p = file.projects.find((x) => x.id === projectKey && isExistingLayerProject(x) && !x.rights_hold)
  if (p) return { kind: 'ready', project: p }
  const q = file.pending.find((x) => x.id === projectKey && isExistingLayerProject(x))
  return q ? { kind: 'pending', id: q.id, missing: q.missing } : null
}
