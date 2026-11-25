/**
 * P52 D166·D167 멀리 보기(줌 15 미만) 단지 묶음 유리 상자 — 순수 규칙(그리기는 pillImage.ts, 지도 넣기는 MapView).
 *
 * - 칸은 초록 → 파랑 → 노랑 고정. 0인 칸은 지우지 않고 속 빈 점 ○ + 옅은 회색 숫자(칸 위치로 색을 읽게).
 * - 파랑 칸은 파랑 판정이 가능할 때만(lib/fitStore selectBlueOn — "대출 더해 보기"로 대출을 더해 판정한 결과가 있을 때). 아니면 칸 자체가 없다.
 * - 세 칸이 모두 0이면 상자를 그리지 않는다. 빨강·회색 수는 상자에 넣지 않는다(묶음 자료에서 빼서 — fitPins splitFarPins).
 * - 스타일에 글꼴(glyphs)이 없어(외부 CDN 금지) 기호 층 글자를 쓸 수 없다 → 상자 전체(점·숫자·유리 바탕)를 캔버스 그림 한 장으로 만들어
 *   기호 층(symbol)의 icon-image로 그린다. 그림 이름이 칸 수를 담아 같은 수는 같은 그림을 다시 쓴다(styleimagemissing으로 처음 필요할 때 만든다).
 * - 순위·점수가 아니다: 화면 글자는 색 점과 숫자뿐이고, 겹칠 때 남는 순서(symbol-sort-key)는 표시 순서일 뿐이다.
 */
import { fitStyle } from '../../../lib/fitView'
import { contrastRatio, over } from '../../../lib/colorCheck'

/** 이 줌 미만이 '멀리 보기'(묶음·유리 상자, 빨강·회색 핀 숨김). P50 영역(줌 15 이상)과 같은 경계 */
export const FAR_BELOW_ZOOM = 15

export type PillCat = 'green' | 'blue' | 'yellow'
export const PILL_ORDER: readonly PillCat[] = ['green', 'blue', 'yellow']

/** 숫자 색(진한 회색)·0인 칸 색(옅은 회색) */
export const PILL_INK = '#1f2328'
export const PILL_EMPTY = '#9aa0a6'

/** 바탕 종류: 기본·회색 지도 / 위성·하이브리드 / 투명도 줄이기 */
export type GlassVariant = 'normal' | 'photo' | 'solid'

export interface GlassStyle {
  /** 흰 바탕 불투명도 */
  bgOpacity: number
  /** 위쪽 절반 빛 반사(위 → 가운데 흰색 불투명도) */
  highlight: readonly [number, number] | null
  /** 테두리 1px 흰색 불투명도, 그 바깥 1px 검정 불투명도 */
  border: number
  outerBorder: number
  /** 그림자: 아래로 px, 흐림 px, 검정 불투명도 */
  shadow: { dy: number; blur: number; alpha: number }
}

export const GLASS: Readonly<Record<GlassVariant, GlassStyle>> = {
  normal: { bgOpacity: 0.72, highlight: [0.55, 0], border: 0.9, outerBorder: 0.08, shadow: { dy: 2, blur: 6, alpha: 0.14 } },
  photo: { bgOpacity: 0.86, highlight: [0.55, 0], border: 0.9, outerBorder: 0.08, shadow: { dy: 2, blur: 6, alpha: 0.14 } },
  solid: { bgOpacity: 1, highlight: null, border: 0.9, outerBorder: 0.08, shadow: { dy: 2, blur: 6, alpha: 0.14 } },
}

/** 상자 안 여백 [위, 오른쪽, 아래, 왼쪽] px, 점 지름, 점과 숫자 사이, 칸 사이(공백 두 칸 너비) */
export const PILL_BOX = { padding: [4, 10, 4, 10] as const, dot: 8, dotGap: 3, slotGap: 8, font: 13, lineHeight: 16 }

export function glassVariant(basemap: string, reducedTransparency: boolean): GlassVariant {
  if (reducedTransparency) return 'solid'
  return basemap === 'satellite' || basemap === 'hybrid' ? 'photo' : 'normal'
}

export interface PillSlot {
  cat: PillCat
  n: number
  empty: boolean
  /** 점 모양(● 채움 / ○ 속 빔) */
  dot: '●' | '○'
  dotColor: string
  numColor: string
}

/** 묶음 하나의 칸(초록 → 파랑 → 노랑, 파랑은 blueOn일 때만). 세 칸 모두 0이면 [](상자 없음) */
export function pillSlots(counts: Partial<Record<PillCat, number>>, blueOn: boolean): PillSlot[] {
  const cats = PILL_ORDER.filter((c) => c !== 'blue' || blueOn)
  const n = (c: PillCat) => Math.max(0, Math.floor(Number(counts[c] ?? 0)) || 0)
  if (cats.every((c) => n(c) === 0)) return []
  return cats.map((cat) => {
    const v = n(cat)
    const empty = v === 0
    return { cat, n: v, empty, dot: empty ? '○' : '●', dotColor: empty ? PILL_EMPTY : fitStyle(cat).fill, numColor: empty ? PILL_EMPTY : PILL_INK }
  })
}

/** 읽기용 한 줄(보고·테스트). 예: "● 2  ○ 0  ● 5" — 칸 사이 공백 두 칸, 10 이상도 숫자 그대로 */
export const pillText = (slots: readonly PillSlot[]): string => slots.map((s) => `${s.dot} ${s.n}`).join('  ')

export const PILL_IMAGE_PREFIX = 'fit-pill|'

/** 그림 이름: fit-pill|초록|파랑|노랑|파랑칸(1/0)|바탕|글자 배율 */
export function pillImageId(g: number, b: number, y: number, blueOn: boolean, variant: GlassVariant, scale: number): string {
  return `${PILL_IMAGE_PREFIX}${g}|${blueOn ? b : 0}|${y}|${blueOn ? 1 : 0}|${variant}|${scale}`
}

export function parsePillImageId(id: string): { g: number; b: number; y: number; blueOn: boolean; variant: GlassVariant; scale: number } | null {
  if (!id.startsWith(PILL_IMAGE_PREFIX)) return null
  const [g, b, y, on, variant, scale] = id.slice(PILL_IMAGE_PREFIX.length).split('|')
  if (variant !== 'normal' && variant !== 'photo' && variant !== 'solid') return null
  const nums = [g, b, y, scale].map(Number)
  if (nums.some((v) => !Number.isFinite(v) || v < 0)) return null
  return { g: nums[0]!, b: nums[1]!, y: nums[2]!, blueOn: on === '1', variant, scale: nums[3]! }
}

/** 기호 층 icon-image 식(묶음 속성 green·blue·yellow → 그림 이름). 파랑 칸이 없으면 파랑 자리는 0 */
export function pillIconExpr(blueOn: boolean, variant: GlassVariant, scale: number): unknown[] {
  const n = (k: string) => ['to-string', ['get', k]]
  return ['concat', PILL_IMAGE_PREFIX, n('green'), '|', blueOn ? n('blue') : '0', '|', n('yellow'), '|', blueOn ? '1' : '0', '|', variant, '|', String(scale)]
}

/** 상자를 그리는 묶음: 세 칸(파랑은 blueOn일 때만)의 합이 0보다 큼 */
export function pillFilter(blueOn: boolean): unknown[] {
  return ['all', ['has', 'point_count'], ['>', ['+', ['get', 'green'], blueOn ? ['get', 'blue'] : 0, ['get', 'yellow']], 0]]
}

/** 겹칠 때 남는 순서: 초록이 많은 묶음 → 노랑이 많은 묶음(작은 값이 먼저 놓인다). 화면 표시 순서일 뿐 순위 표시가 아니다 */
export const PILL_SORT_KEY: unknown[] = ['-', 0, ['+', ['*', ['get', 'green'], 10000], ['get', 'yellow']]]

/** 숫자 대비: 유리 바탕(흰색 bgOpacity)을 검정·흰색 위에 겹쳤을 때 숫자 색과의 대비(둘 다 4.5 이상이어야 함) */
export function pillContrast(variant: GlassVariant): { onBlack: number; onWhite: number } {
  const a = GLASS[variant].bgOpacity
  return { onBlack: contrastRatio(over('#ffffff', a, '#000000'), PILL_INK), onWhite: contrastRatio(over('#ffffff', a, '#ffffff'), PILL_INK) }
}
