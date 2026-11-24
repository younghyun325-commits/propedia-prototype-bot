/**
 * P48 C 단지 카드 섹션 맨 위로 올리기(D133). 카드(PromoteScope) 안에서 `promote`를 단 접히는 섹션(Accordion)은 **한 번에 하나만** 펼치고,
 * 펼친 섹션은 카드 머리 바로 아래 자리(PromoteSlot)로 올라가며, 접거나 다른 섹션을 펼치면 원래 자리로 돌아간다.
 * "더 보기" 안 세부 섹션도 같다(올라가도 "더 보기"는 펼친 채 제자리, 접으면 "더 보기" 안 제자리로).
 *
 * - 애니메이션: FLIP(바꾸기 전 위치 → 바꾼 뒤 위치의 차이만큼 transform으로 되돌렸다가 0으로) 200ms, 펼친 본문은 opacity·transform 150ms.
 *   layout 속성(top·height)은 움직이지 않는다. 움직임 줄이기(OS prefers-reduced-motion — 앱 설정에는 따로 칸이 없음)면 애니메이션 없이 바로.
 * - 포커스는 누른 섹션 머리에 그대로(자리를 옮겨 다시 그려도 그 머리로 돌려놓음). aria-expanded만, 순서가 바뀌었다는 읽기 알림은 하지 않는다.
 * - 펼치면 인스펙터 스크롤이 카드 맨 위로 간다. 열린 섹션은 저장하지 않는다(P44 규칙).
 * - 바깥 묶음(PromoteScope)이 있으면 안쪽 PromoteScope는 그대로 지나간다(인스펙터 = 카드 + 카드 밖 섹션을 한 묶음으로).
 */
import { useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { prefersReducedMotion } from '../../features/map/ui/motion'
import { PromoteContext, flip, type PromoteCtx } from './promoteContext'
import { recheckAllTerms } from '../../lib/termRegistry'

function Group({ children }: { children: ReactNode }) {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const els = useRef(new Map<string, HTMLElement>())
  const before = useRef<Map<string, number> | null>(null)
  const pending = useRef<{ focus: string | null; scroll: boolean }>({ focus: null, scroll: false })
  const [motion] = useState(() => !prefersReducedMotion())
  const register = useCallback((key: string, el: HTMLElement, on: boolean) => {
    if (on) els.current.set(key, el)
    else if (els.current.get(key) === el) els.current.delete(key)
  }, [])
  const toggle = useCallback((key: string, refocus: boolean) => {
    before.current = prefersReducedMotion() ? null : new Map([...els.current].map(([k, el]) => [k, el.getBoundingClientRect().top]))
    setOpenKey((cur) => {
      const opening = cur !== key
      pending.current = { focus: refocus ? key : null, scroll: opening }
      return opening ? key : null
    })
  }, [])
  useLayoutEffect(() => {
    const prev = before.current
    before.current = null
    const reduced = prefersReducedMotion()
    if (prev && !reduced) for (const [k, el] of els.current) if (el.isConnected && prev.has(k)) flip(el, prev.get(k)! - el.getBoundingClientRect().top)
    const { focus, scroll } = pending.current
    pending.current = { focus: null, scroll: false }
    // 자리를 옮기면 문서 순서가 바뀐다 — 쉬운 설명 첫 등장(P29·P39)을 다시 판정
    recheckAllTerms()
    if (focus) els.current.get(focus)?.querySelector<HTMLElement>('[data-promote-head]')?.focus({ preventScroll: true })
    if (scroll && slot) {
      const scroller = slot.closest<HTMLElement>('[data-testid="inspector-body"]')
      const card = slot.closest<HTMLElement>('[data-testid="app-card-body"]') ?? slot
      if (scroller) {
        const top = Math.max(0, scroller.scrollTop + (card.getBoundingClientRect().top - scroller.getBoundingClientRect().top))
        if (typeof scroller.scrollTo === 'function') scroller.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
        else scroller.scrollTop = top
      }
    }
  }, [openKey, slot])
  const value = useMemo<PromoteCtx>(() => ({ openKey, toggle, slot, setSlot, register, motion }), [openKey, toggle, slot, register, motion])
  return <PromoteContext.Provider value={value}>{children}</PromoteContext.Provider>
}

/** 섹션 묶음(카드). 바깥 묶음이 있으면 그대로 지나간다 */
export function PromoteScope({ children }: { children: ReactNode }) {
  const outer = useContext(PromoteContext)
  return outer ? <>{children}</> : <Group>{children}</Group>
}

/** 올라간 섹션이 놓이는 자리(카드 머리 바로 아래) */
export function PromoteSlot() {
  const g = useContext(PromoteContext)
  const setSlot = g?.setSlot
  const ref = useCallback((el: HTMLDivElement | null) => setSlot?.(el), [setSlot])
  if (!g) return null
  return <div ref={ref} className="empty:hidden" data-testid="promote-slot" data-motion={g.motion ? 'on' : 'reduced'} />
}
