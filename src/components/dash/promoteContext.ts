/**
 * P48 C 섹션 올리기(D133) 묶음 상태 — 부품은 PromotableSections.tsx, 섹션은 Accordion(promote).
 */
import { createContext, useContext } from 'react'

export const PROMOTE_MOVE_MS = 200
export const PROMOTE_OPEN_MS = 150

export interface PromoteCtx {
  openKey: string | null
  toggle: (key: string, refocus: boolean) => void
  slot: HTMLElement | null
  setSlot: (el: HTMLElement | null) => void
  /** 섹션 요소 붙이기(on true)·떼기(그 요소일 때만 지움 — 자리를 옮겨 다시 그릴 때 새 요소를 지우지 않게) */
  register: (key: string, el: HTMLElement, on: boolean) => void
  /** 움직임을 쓸까(움직임 줄이기가 아니면) */
  motion: boolean
}
export const PromoteContext = createContext<PromoteCtx | null>(null)
export const usePromote = (): PromoteCtx | null => useContext(PromoteContext)

/** 바꾸기 전 위치(top) → 바꾼 뒤 위치의 차이로 FLIP(transform만) */
export function flip(el: HTMLElement, dy: number): void {
  if (!dy || typeof el.animate !== 'function') return
  el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], { duration: PROMOTE_MOVE_MS, easing: 'ease-out' })
}

/** 펼친 본문(opacity·transform만) */
export function fadeIn(el: HTMLElement): void {
  if (typeof el.animate !== 'function') return
  el.animate(
    [
      { opacity: 0, transform: 'translateY(-4px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ],
    { duration: PROMOTE_OPEN_MS, easing: 'ease-out' },
  )
}
