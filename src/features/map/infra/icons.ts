/**
 * 생활 인프라 칩 이미지. P18: 흰 원형 칩 + lucide 아이콘 한 가지 색 → P33 E: 둥근 사각 칩(단지 핀의 둥근 원과 모양으로 구분)을
 * 무지개 색(src/config/infraColors.ts, 목록 순서 = 색 순서)으로 채우고 그림은 흰색/검정, 노랑·주황은 진한 테두리 1px.
 * 학교는 level(초·중·고)마다 칩이 따로다. 스타일에 글꼴이 없으므로 이름·개수는 HTML 마커로 그린다.
 * lucide-react 아이콘을 떨어진 DOM에 그려 SVG를 얻고, 캔버스에 칩과 함께 그려 map.addImage로 넣는다.
 */
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { BookOpen, Bus, Coffee, Hospital, Pill, School, ShoppingCart, Store, TrainFront, type LucideIcon } from 'lucide-react'
import { INK_DARK } from '../../../config/colors'
import { INFRA_ROW_KEYS, infraColorOf } from '../../../config/infraColors'

export const INK = '#1f2328'
type IconC = LucideIcon

/** 칩 id → 아이콘 (편의시설 분류 key는 seed/poi_categories.yaml과 같다) */
export const ICON_OF: Record<string, IconC> = {
  school: School, 'school-elementary': School, 'school-middle': School, 'school-high': School, station: TrainFront, bus: Bus,
  supermarket: ShoppingCart, convenience: Store, medical: Hospital, pharmacy: Pill, cafe: Coffee, academy: BookOpen,
}

/** 칩: 바탕 색(fill)·그림 색(ink)·테두리 색·굵기. color 키가 없으면 예전 흰 칩(학교 level 모름) */
export type Chip = { id: string; icon: string; size: number; border: number; fill: string; ink: string; stroke: string }
const chipOf = (id: string, icon: string, size: number, border?: number, stroke?: string): Chip => {
  const c = infraColorOf(icon)
  return { id, icon, size, border: border ?? c?.borderWidth ?? 1.5, fill: c?.fill ?? '#ffffff', ink: c?.ink ?? INK, stroke: stroke ?? c?.border ?? INK }
}
/** 학교(초·중·고)·역·편의시설 26px, 버스정류장은 작게 18px. 중앙차로 정류장은 진한 테두리를 굵게, 노선 선택 정류장은 크게 + 굵은 흰 테두리 */
export const CHIPS: Chip[] = [
  ...INFRA_ROW_KEYS.filter((k) => k !== 'bus').map((k) => chipOf(`chip-${k}`, k, 26)),
  chipOf('chip-school', 'school', 26),
  chipOf('chip-bus', 'bus', 18),
  chipOf('chip-bus-central', 'bus', 18, 2.5, INK_DARK),
  chipOf('chip-bus-route', 'bus', 26, 3, '#ffffff'),
]
export const CHIP_IDS = new Set(CHIPS.map((c) => c.id))
const RATIO = 2

function svgOf(Icon: IconC, px: number, color: string): string {
  const host = document.createElement('div')
  const root = createRoot(host)
  flushSync(() => root.render(createElement(Icon, { size: px, color, strokeWidth: 2 })))
  const svg = host.innerHTML
  root.unmount()
  return svg
}

function loadImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const img = new Image()
    img.onload = () => ok(img)
    img.onerror = () => fail(new Error('아이콘 그림을 만들지 못했습니다'))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}

/** 칩 하나 → ImageData (pixelRatio 2) */
export async function chipImage(c: Chip): Promise<ImageData> {
  const S = Math.round(c.size * RATIO)
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const g = canvas.getContext('2d')!
  const b = c.border * RATIO
  // 둥근 사각(모서리 반지름 = 한 변의 25%)
  const x0 = b / 2 + 0.5
  const w = S - b - 1
  g.beginPath()
  g.roundRect(x0, x0, w, w, w * 0.25)
  g.fillStyle = c.fill
  g.fill()
  g.lineWidth = b
  g.strokeStyle = c.stroke
  g.stroke()
  const iconPx = Math.round(S * 0.56)
  const img = await loadImage(svgOf(ICON_OF[c.icon] ?? School, iconPx, c.ink))
  g.drawImage(img, (S - iconPx) / 2, (S - iconPx) / 2, iconPx, iconPx)
  return g.getImageData(0, 0, S, S)
}

let cache: Promise<Map<string, ImageData>> | null = null
/** 모든 칩 (한 번만 만든다) */
export function chipImages(): Promise<Map<string, ImageData>> {
  cache ??= Promise.all(CHIPS.map(async (c) => [c.id, await chipImage(c)] as const)).then((xs) => new Map(xs))
  return cache
}

type MapLike = { hasImage(id: string): boolean; addImage(id: string, img: ImageData, o: { pixelRatio: number }): void }
/** 지도에 칩을 넣는다 (스타일이 바뀌어 빠진 것만) */
export function addChips(map: MapLike, imgs: Map<string, ImageData>, only?: string): void {
  for (const [id, img] of imgs) if ((!only || only === id) && !map.hasImage(id)) map.addImage(id, img, { pixelRatio: RATIO })
}
