/**
 * P50 D-1 신호등 무늬 타일(순수 — 캔버스 없이 화소를 계산한다). 정의는 src/config/fitPatterns.ts, 색은 lib/fitView fitStyle(colors.ts).
 * - 지도: map.addImage(id, { width, height, data }, { pixelRatio }) — 바탕 투명, 기기 픽셀 비율에 맞춰 선명하게.
 * - 범례 견본: 같은 화소를 BMP data URL로(캔버스·외부 파일 없음).
 * 스타일을 다시 만들면(배경 바꾸기) 빠진 그림을 다시 넣는다(ensurePatternImages).
 */
import { FIT_STATUSES, type FitStatus } from '../../../engine/fit'
import { fitStyle } from '../../../lib/fitView'
import { FIT_PATTERNS, hasPattern, patternImageId, type FitPattern } from '../../../config/fitPatterns'

export interface PatternTile {
  width: number
  height: number
  data: Uint8ClampedArray
  pixelRatio: number
}

const hex = (c: string): [number, number, number] => {
  const h = c.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}
const wrap = (v: number, t: number) => ((v % t) + t) % t
const near = (v: number, t: number) => {
  const u = wrap(v, t)
  return Math.min(u, t - u)
}

/** 한 점(CSS px)에서 무늬 선까지 거리(CSS px) */
export function patternDistance(p: FitPattern, x: number, y: number): number {
  const T = p.tile
  switch (p.kind) {
    case 'diagonal':
      return near(x + y, T) / Math.SQRT2
    case 'diamond':
      return Math.min(near(x + y, T), near(x - y, T)) / Math.SQRT2
    case 'stripes':
      // P51S D164 굵은 가로 줄무늬(선 0°, 간격 = tile)
      return near(y, T)
    case 'brick': {
      const h = T / 2
      const row = Math.floor(wrap(y, T) / h)
      const off = row % 2 === 0 ? 0 : T / 2
      return Math.min(near(y, h), near(x - off, T))
    }
    case 'dots': {
      // 칸 가운데 점(반지름 = line) — 거리는 점 테두리까지
      const dx = wrap(x, T) - T / 2
      const dy = wrap(y, T) - T / 2
      return Math.max(0, Math.hypot(dx, dy) - p.line)
    }
    case 'none':
      // P52 D173 무늬 없음(회색): 타일은 모두 투명 — 지도는 채움 색으로 그린다(areas/model.ts)
      return Infinity
  }
}

/** 타일 화소(RGBA). 선 안 = 색, 밖 = 투명, 가장자리 1px 부드럽게 */
export function patternTile(status: FitStatus, pixelRatio = 1): PatternTile {
  const p = FIT_PATTERNS[status]
  const r = Math.max(1, Math.min(3, Math.round(pixelRatio)))
  const n = p.tile * r
  const [cr, cg, cb] = hex(fitStyle(status).fill)
  const data = new Uint8ClampedArray(n * n * 4)
  // 점 무늬는 거리가 이미 점 테두리까지라 선 절반 대신 0.5(점 안 = 불투명)
  const half = p.kind === 'dots' ? 0.5 : p.line / 2
  for (let py = 0; py < n; py++)
    for (let px = 0; px < n; px++) {
      // 선이 화소 가운데를 지나게(1배에서도 흐려지지 않게) 화소 왼쪽 위 = 무늬 좌표
      const d = patternDistance(p, px / r, py / r)
      const a = Math.max(0, Math.min(1, half + 0.5 - d))
      const i = (py * n + px) * 4
      data[i] = cr
      data[i + 1] = cg
      data[i + 2] = cb
      data[i + 3] = Math.round(a * 255)
    }
  return { width: n, height: n, data, pixelRatio: r }
}

/** 화소 → 32비트 BMP data URL(범례 견본, 아래에서 위로 쓰는 BGRA) */
export function tileDataUrl(t: Pick<PatternTile, 'width' | 'height' | 'data'>): string {
  const { width: w, height: h, data } = t
  const header = 14 + 108
  const size = header + w * h * 4
  const b = new Uint8Array(size)
  const v = new DataView(b.buffer)
  b[0] = 0x42
  b[1] = 0x4d
  v.setUint32(2, size, true)
  v.setUint32(10, header, true)
  v.setUint32(14, 108, true) // BITMAPV4HEADER(알파 마스크)
  v.setInt32(18, w, true)
  v.setInt32(22, h, true)
  v.setUint16(26, 1, true)
  v.setUint16(28, 32, true)
  v.setUint32(30, 3, true) // BI_BITFIELDS
  v.setUint32(34, w * h * 4, true)
  v.setUint32(54, 0x00ff0000, true)
  v.setUint32(58, 0x0000ff00, true)
  v.setUint32(62, 0x000000ff, true)
  v.setUint32(66, 0xff000000, true)
  v.setUint32(70, 0x73524742, true) // 'sRGB'
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4
      const o = header + ((h - 1 - y) * w + x) * 4
      b[o] = data[s + 2]!
      b[o + 1] = data[s + 1]!
      b[o + 2] = data[s]!
      b[o + 3] = data[s + 3]!
    }
  let bin = ''
  for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]!)
  return `data:image/bmp;base64,${btoa(bin)}`
}

const swatchCache = new Map<FitStatus, string>()
/** 범례 견본용 data URL(1배, 메모) */
export function patternSwatchUrl(s: FitStatus): string {
  let u = swatchCache.get(s)
  if (!u) {
    u = tileDataUrl(patternTile(s, 1))
    swatchCache.set(s, u)
  }
  return u
}

type ImageMap = { hasImage(id: string): boolean; addImage(id: string, img: { width: number; height: number; data: Uint8ClampedArray }, o?: { pixelRatio?: number }): void }

/** 지도에 무늬 그림 다섯 개(없는 것만) */
export function ensurePatternImages(map: ImageMap, pixelRatio: number): void {
  for (const s of FIT_STATUSES) {
    const id = patternImageId(s)
    // P52 D173 회색은 무늬 그림이 없다(채움 색 + 점선 테두리)
    if (!hasPattern(s) || map.hasImage(id)) continue
    const t = patternTile(s, pixelRatio)
    map.addImage(id, { width: t.width, height: t.height, data: t.data }, { pixelRatio: t.pixelRatio })
  }
}
