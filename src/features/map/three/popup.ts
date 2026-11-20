/**
 * P35 E-1 건물 정보 카드 문구(순수 함수, tests/p35-popup). 높이는 파일에 있는 값 그대로(지어내지 않음).
 * floors(층수로 추정)는 층고 규칙(building.floor_height_m, 확인 전)을 규칙 파일에서 읽고, 카드에 "확인 전" 배지를 단다.
 */
import type { Rule } from '../../../data/types'
import type { BuildingFeatureProps } from '../../../data/buildingFiles'
import { getRule } from '../../../engine/rules'
import { noteRuleUse } from '../../../engine/ruleSpy'
import type { MarkRule } from '../../../lib/ruleMark'

export const FLOOR_HEIGHT_RULE = 'building.floor_height_m'
export const NO_HEIGHT_TEXT = '높이 자료가 없어요'
export const FLOORS_ESTIMATE_NOTE = '층수로 추정한 높이'
const SOURCE_NAME = { register: '건축물대장', gis: 'GIS건물통합정보' } as const

export interface PopupText {
  text: string
  /** "확인 전" 배지에 넘길 규칙(floors일 때만) */
  rules: MarkRule[]
}

const n1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('ko-KR')

export function buildingPopupText(p: Pick<BuildingFeatureProps, 'h' | 'floors' | 'height_basis'>, rules: readonly Rule[] | null, asOf: string): PopupText {
  const floors = p.floors ? ` · 지상 ${p.floors}층` : ''
  if (p.height_basis === 'none' || p.h === undefined) return { text: NO_HEIGHT_TEXT, rules: [] }
  if (p.height_basis === 'floors') {
    const r = rules ? getRule(rules, FLOOR_HEIGHT_RULE, asOf) : undefined
    if (r) noteRuleUse(r)
    const m = r && r.value && typeof (r.value as { m?: unknown }).m === 'number' ? (r.value as { m: number }).m : null
    const fh = m === null ? '층고 규칙 반영 안 됨' : `층고 ${n1(m)}m`
    return {
      text: `높이 약 ${n1(p.h)} m${floors} · ${FLOORS_ESTIMATE_NOTE}(${fh})`,
      rules: r ? [{ rule_key: r.rule_key, verified: r.verified, value_null: r.value === null }] : [],
    }
  }
  return { text: `높이 ${n1(p.h)} m${floors} · 근거: ${SOURCE_NAME[p.height_basis]}(${asOf})`, rules: [] }
}

/** P35 E-1 건물을 눌렀을 때: 단지 건물(지도에 단지 점이 있음) → 단지 인스펙터(2D와 같음), 그 밖 → 작은 카드 */
export function buildingClickAction<P extends { complexId: string }>(
  props: Pick<BuildingFeatureProps, 'complex_id'>,
  points: readonly P[],
): { type: 'inspector'; point: P } | { type: 'popup' } {
  const point = props.complex_id ? points.find((x) => x.complexId === props.complex_id) : undefined
  return point ? { type: 'inspector', point } : { type: 'popup' }
}

/** 카드 자리(순수): 누른 점 오른쪽 아래, 보이는 지도 영역(패널 여백 안)을 넘으면 왼쪽·위로 돌린다. 카드 크기는 넉넉히 어림(320×90) */
export const POPUP_BOX = { w: 320, h: 90, gap: 10 } as const
export function popupPosition(
  p: { x: number; y: number },
  area?: { w: number; h: number; insets: { top: number; right: number; bottom: number; left: number } },
): { left: number; top: number } {
  const g = POPUP_BOX.gap
  if (!area || !area.w || !area.h) return { left: p.x + g, top: p.y + g }
  const { w, h, insets: i } = area
  const right = w - i.right
  const bottom = h - i.bottom
  let left = p.x + g + POPUP_BOX.w > right ? p.x - g - POPUP_BOX.w : p.x + g
  let top = p.y + g + POPUP_BOX.h > bottom ? p.y - g - POPUP_BOX.h : p.y + g
  left = Math.max(i.left + 8, Math.min(left, right - POPUP_BOX.w - 8))
  top = Math.max(i.top + 8, Math.min(top, bottom - POPUP_BOX.h - 8))
  return { left: Math.round(left), top: Math.round(top) }
}
