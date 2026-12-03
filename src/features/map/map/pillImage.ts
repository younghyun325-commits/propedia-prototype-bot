/**
 * P52 D167 유리 상자 그림(브라우저). 배경 흐림(backdrop-filter) 없이 반투명 흰 바탕 + 위쪽 빛 반사 + 얇은 테두리 + 그림자로 유리처럼 보이게,
 * 캔버스에 그려 map.addImage로 넣는다(기기 픽셀 비율만큼 크게 그리고 pixelRatio를 준다). HTML 마커를 쓰지 않는다.
 * 무엇을 그릴지는 fitPills.ts(순수)가 정하고, 여기는 그리기만 한다.
 */
import { GLASS, PILL_BOX, pillSlots, parsePillImageId, type GlassVariant, type PillSlot } from './fitPills'

const REDUCED_TRANSPARENCY = '(prefers-reduced-transparency: reduce)'

/** 화면 검사용 디버그 매개변수(debug=1&rt=1). 주소 정리가 지우기 전에 이 묶음을 받을 때 한 번 읽는다 */
const RT_DEBUG = (() => {
  try {
    const q = new URLSearchParams(window.location.search)
    return q.get('debug') === '1' && q.get('rt') === '1'
  } catch {
    return false
  }
})()

/** "투명도 줄이기" 설정. 디버그 매개변수(debug=1&rt=1)로도 켤 수 있다(브라우저가 이 설정을 흉내 내지 못할 때) */
export function reducedTransparency(): boolean {
  try {
    if (RT_DEBUG) return true
    return typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_TRANSPARENCY).matches
  } catch {
    return false
  }
}

/** 설정이 바뀌면 알림(그림을 다시 넣게). 돌려준 함수로 끊는다 */
export function onReducedTransparencyChange(fn: () => void): () => void {
  try {
    if (typeof window.matchMedia !== 'function') return () => {}
    const mq = window.matchMedia(REDUCED_TRANSPARENCY)
    mq.addEventListener?.('change', fn)
    return () => mq.removeEventListener?.('change', fn)
  } catch {
    return () => {}
  }
}

function fontFamily(): string {
  try {
    return getComputedStyle(document.body).fontFamily || 'sans-serif'
  } catch {
    return 'sans-serif'
  }
}

/** 둥근 알약 경로(모서리 반지름 = 높이의 절반) */
function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const r = h / 2
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2)
  ctx.lineTo(x + r, y + h)
  ctx.arc(x + r, y + r, r, Math.PI / 2, (Math.PI * 3) / 2)
  ctx.closePath()
}

export interface PillPicture {
  width: number
  height: number
  data: Uint8ClampedArray
  pixelRatio: number
}

/** 칸 → 유리 상자 그림. 칸이 없으면 null */
export function drawPill(slots: readonly PillSlot[], variant: GlassVariant, scale: number, dpr: number): PillPicture | null {
  if (!slots.length) return null
  const g = GLASS[variant]
  const B = PILL_BOX
  const pr = Math.max(1, Math.min(3, Math.round(dpr * 2) / 2))
  const fs = B.font * scale
  const font = `600 ${fs}px ${fontFamily()}`
  const measure = document.createElement('canvas').getContext('2d')
  if (!measure) return null
  measure.font = font
  const dot = B.dot * scale
  const widths = slots.map((s) => dot + B.dotGap + measure.measureText(String(s.n)).width)
  const inner = widths.reduce((a, b) => a + b, 0) + B.slotGap * scale * (slots.length - 1)
  const h = Math.round(B.lineHeight * scale + B.padding[0] + B.padding[2])
  const w = Math.round(inner + B.padding[1] + B.padding[3])
  // 그림자·바깥 테두리가 잘리지 않게 둘레 여백
  const m = Math.ceil(g.shadow.blur + g.shadow.dy + 2)
  const cw = (w + m * 2) * pr
  const ch = (h + m * 2) * pr
  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.scale(pr, pr)
  const x = m
  const y = m
  // 그림자(바탕을 한 번 그려 그림자만 남기고, 바탕은 다시 그린다 — 반투명 바탕 밑으로 그림자가 비치지 않게 바깥만)
  ctx.save()
  ctx.shadowColor = `rgba(0,0,0,${g.shadow.alpha})`
  ctx.shadowBlur = g.shadow.blur
  ctx.shadowOffsetY = g.shadow.dy
  pill(ctx, x, y, w, h)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.restore()
  ctx.save()
  pill(ctx, x, y, w, h)
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fill()
  ctx.restore()
  // 바깥 테두리 1px(검정 옅게) → 바탕 → 빛 반사 → 안 테두리 1px(흰색)
  ctx.save()
  pill(ctx, x - 0.5, y - 0.5, w + 1, h + 1)
  ctx.strokeStyle = `rgba(0,0,0,${g.outerBorder})`
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  pill(ctx, x, y, w, h)
  ctx.fillStyle = `rgba(255,255,255,${g.bgOpacity})`
  ctx.fill()
  if (g.highlight) {
    ctx.save()
    pill(ctx, x, y, w, h)
    ctx.clip()
    const grad = ctx.createLinearGradient(0, y, 0, y + h / 2)
    grad.addColorStop(0, `rgba(255,255,255,${g.highlight[0]})`)
    grad.addColorStop(1, `rgba(255,255,255,${g.highlight[1]})`)
    ctx.fillStyle = grad
    ctx.fillRect(x, y, w, h / 2)
    ctx.restore()
  }
  pill(ctx, x + 0.5, y + 0.5, w - 1, h - 1)
  ctx.strokeStyle = `rgba(255,255,255,${g.border})`
  ctx.lineWidth = 1
  ctx.stroke()
  // 칸: 점 + 숫자
  ctx.font = font
  ctx.textBaseline = 'middle'
  let cx = x + B.padding[3]
  const cy = y + h / 2
  slots.forEach((s, i) => {
    const r = dot / 2
    ctx.beginPath()
    ctx.arc(cx + r, cy, s.empty ? r - 0.75 : r, 0, Math.PI * 2)
    if (s.empty) {
      ctx.strokeStyle = s.dotColor
      ctx.lineWidth = 1.5
      ctx.stroke()
    } else {
      ctx.fillStyle = s.dotColor
      ctx.fill()
    }
    ctx.fillStyle = s.numColor
    ctx.fillText(String(s.n), cx + dot + B.dotGap, cy + 0.5)
    cx += widths[i]! + B.slotGap * scale
  })
  const img = ctx.getImageData(0, 0, cw, ch)
  return { width: cw, height: ch, data: img.data, pixelRatio: pr }
}

/** 그림 이름 하나를 그려 지도에 넣는다(이미 있으면 그대로). 이름이 유리 상자 것이 아니면 false */
export function addPillImage(map: { hasImage(id: string): boolean; addImage(id: string, img: { width: number; height: number; data: Uint8ClampedArray }, opts: { pixelRatio: number }): void }, id: string): boolean {
  const p = parsePillImageId(id)
  if (!p) return false
  if (map.hasImage(id)) return true
  const slots = pillSlots({ green: p.g, blue: p.b, yellow: p.y }, p.blueOn)
  const pic = drawPill(slots, p.variant, p.scale, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
  if (!pic) return true
  map.addImage(id, { width: pic.width, height: pic.height, data: pic.data }, { pixelRatio: pic.pixelRatio })
  return true
}
