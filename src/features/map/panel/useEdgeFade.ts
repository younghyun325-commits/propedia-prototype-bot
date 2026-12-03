/**
 * P28.2 가로 칩·탭 줄의 흐린 가장자리(LeftPanel에서 옮김, P30 규제 칩 줄도 같이 씀).
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { TAB_FADE_PX, fadeEdges, fadeMask } from './tabFade'

/** 탭 줄이 패널 폭보다 넓을 때 실제로 가려진 쪽 가장자리만 흐리게(P28.2, fadeEdges).
 *  흐림은 탭 줄 자체의 mask라 덮는 요소가 없어 가장자리 밑 탭도 그대로 눌린다(pointer-events를 막는 층 없음).
 *  스크롤·탭 줄 크기(창·패널 폭)·탭 크기(글자 배율) 변화 때 다시 잰다. */
export function useEdgeFade<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [edge, setEdge] = useState({ left: false, right: false })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const on = () => {
      const next = fadeEdges(el)
      setEdge((v) => (v.left === next.left && v.right === next.right ? v : next))
    }
    on()
    el.addEventListener('scroll', on, { passive: true })
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(on)
    if (ro) {
      ro.observe(el)
      for (const c of Array.from(el.children)) ro.observe(c)
    }
    return () => {
      el.removeEventListener('scroll', on)
      ro?.disconnect()
    }
  }, [])
  const mask = fadeMask(edge)
  const style: CSSProperties & Record<'--tab-fade', string> = {
    '--tab-fade': `${TAB_FADE_PX}px`,
    scrollPaddingInline: `${TAB_FADE_PX}px`,
    ...(mask ? { maskImage: mask, WebkitMaskImage: mask } : {}),
  }
  return { ref, edge, style }
}
