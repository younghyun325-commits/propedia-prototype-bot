/**
 * P39 F-1·F-2 동 배지(강남구 전체, 줌 14 미만) 규칙 — 순수 함수. 숫자는 domain/dongCounts.ts selectDongCounts 결과만 쓴다(다시 세지 않음).
 * - 자리: 동 도형 안쪽 대표점(map/geo.ts labelPoint — 무게중심이 도형 밖으로 나가는 동도 안쪽 점, geo.test가 14개 동 검사).
 * - 크기: 숫자와 상관없이 같다(config/dash.ts DASH.badge) — 크기·색 진하기로 많고 적음을 나타내지 않는다(choropleth 없음).
 * - 겹치면 겹친 배지만 이름을 빼고 숫자만(compact). 그래도 겹치면 overlaps로 알린다(화면 검사가 보고).
 * - 조건이 없으면 "단지 n"만(D-2).
 */
import { FIT_TEXT } from '../../../engine/fit'
import type { DongCount, DongCounts } from '../../../domain/dongCounts'
import { ageShort } from '../../../lib/ageView'
import type { AgeThresholds, AgeClass } from '../../../engine/age'

/** V5(D51) 줌 14 미만 = 동 배지, 14 이상 = 단지 핀 */
export const DONG_BADGE_MAX_ZOOM = 14

/** 강남구 전체이고 줌이 14 미만이면 배지(동 범위·옛 흐름에서는 쓰지 않음) */
export function badgeModeOn(dash: boolean, bjd: string | null, zoom: number | null): boolean {
  return dash && !bjd && (zoom ?? 0) < DONG_BADGE_MAX_ZOOM
}

/** 배지·목록에 보이는 색(조건 비교: 초록·파랑·노랑(P46 D117) / 건물 나이: 나이 3단계) */
export function shownCats(mode: DongCounts['mode']): string[] {
  return mode === 'age' ? ['young', 'remodel', 'rebuild'] : ['green', 'blue', 'yellow']
}

/** 색 이름(범례·용어 사전 표기 그대로 — 조건 비교 FIT_TEXT, 건물 나이 ageShort) */
export function catName(cat: string, mode: DongCounts['mode'], th: AgeThresholds | null): string {
  return mode === 'age' ? ageShort(cat as AgeClass, th) : FIT_TEXT[cat as keyof typeof FIT_TEXT]
}

export interface DongBadgeView {
  code: string
  name: string
  /** 조건이 없으면 [] — "단지 n"만 */
  parts: { cat: string; n: number }[]
  total: number
  /** 읽어 줄 이름("역삼동, 조건에 맞아요 3곳, 확인이 필요해요 5곳") */
  aria: string
}

export function dongBadgeView(
  code: string,
  name: string,
  c: DongCount | undefined,
  mode: DongCounts['mode'],
  filled: boolean,
  th: AgeThresholds | null,
): DongBadgeView {
  const total = c?.total ?? 0
  if (!filled) return { code, name, parts: [], total, aria: `${name}, 단지 ${total}곳` }
  // P46 파랑은 0이면 배지에서 뺀다(배지 크기 고정 — 동별 탭 칸에는 늘 보임)
  const parts = shownCats(mode)
    .map((cat) => ({ cat, n: c?.[cat] ?? 0 }))
    .filter((p) => p.cat !== 'blue' || p.n > 0)
  return { code, name, parts, total, aria: [name, ...parts.map((p) => `${catName(p.cat, mode, th)} ${p.n}곳`)].join(', ') }
}

export interface BadgeBox {
  code: string
  x: number
  y: number
  w: number
  h: number
}

const hit = (a: BadgeBox, b: BadgeBox) => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h

/**
 * 겹침 정리: 처음 크기(이름 포함)로 겹치는 배지는 숫자만(compactW). 숫자만으로도 겹치는 쌍은 overlaps에 남긴다(숨기지 않음 — 누를 수 있어야 함).
 */
export function placeDongBadges(boxes: readonly BadgeBox[], compactW: number, compactH?: number): { compact: Set<string>; overlaps: [string, string][] } {
  const compact = new Set<string>()
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++)
      if (hit(boxes[i]!, boxes[j]!)) {
        compact.add(boxes[i]!.code)
        compact.add(boxes[j]!.code)
      }
  const small = boxes.map((b) => (compact.has(b.code) ? { ...b, w: compactW, h: compactH ?? b.h } : b))
  const overlaps: [string, string][] = []
  for (let i = 0; i < small.length; i++)
    for (let j = i + 1; j < small.length; j++) if (hit(small[i]!, small[j]!)) overlaps.push([small[i]!.code, small[j]!.code])
  return { compact, overlaps }
}
