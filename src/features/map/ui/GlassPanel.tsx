import { forwardRef, type ElementType, type ReactNode } from 'react'

type Props = {
  as?: ElementType
  /** 리퀴드 글래스 굴절 (원본 크롬 전용 효과). P13: 이 앱에서는 기본 글래스와 같게 그린다 */
  liquid?: boolean
  className?: string
  children?: ReactNode
  [key: string]: unknown
}

/**
 * 기본 blur 글래스 카드(src/features/map/map.css .glass).
 * P13 React 18: 원본(React 19)은 ref를 일반 prop으로 받았다. 여기서는 forwardRef로 받는다(Inspector·EvidenceModal).
 */
export const GlassPanel = forwardRef<HTMLElement, Props>(function GlassPanel(
  { as = 'div', liquid = false, className = '', children, ...rest },
  ref,
) {
  const Tag = as as ElementType
  const cls = ['glass', liquid ? 'glass-liquid' : '', className].filter(Boolean).join(' ')
  return (
    <Tag ref={ref} className={cls} {...rest}>
      {children}
    </Tag>
  )
})
