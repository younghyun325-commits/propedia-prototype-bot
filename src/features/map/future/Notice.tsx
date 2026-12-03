/**
 * P37 C-2 계획 보기 고지(지도 아래 가운데, 계획 보기인 동안 늘 보임, 닫기 버튼 없음).
 * 검토 전 사업이 하나라도 보이면 "검토 전 자료 포함" 배지(관문 H-56 미리보기 조건).
 */
import type { FutureProjectOut } from '../../../data/future'
import { FUTURE_NOTICE, REVIEW_PENDING_BADGE } from './ids'
import { anyReviewPending } from './model'
import type { Insets } from '../map/insets'

export function FutureNotice({ projects, insets }: { projects: readonly Pick<FutureProjectOut, 'review'>[]; insets: Insets }) {
  return (
    <div
      role="note"
      data-testid="future-notice"
      // 범례(z-10)가 길게 펼쳐져도 고지가 가려지지 않게 그 위(z-20). 누르는 요소가 없어 지도 조작을 막지 않음(pointer-events-none)
      className="glass pointer-events-none absolute z-20 flex -translate-x-1/2 items-center gap-2 px-3 py-1.5 text-xs"
      style={{
        bottom: insets.bottom + 40,
        left: `calc(${insets.left}px + (100% - ${insets.left + insets.right}px) / 2)`,
        borderRadius: 999,
        maxWidth: `calc(100% - ${insets.left + insets.right + 16}px)`,
      }}
    >
      <span>{FUTURE_NOTICE}</span>
      {anyReviewPending(projects) && (
        <span className="shrink-0 whitespace-nowrap rounded-full bg-warn-bg px-2 py-0.5 font-semibold text-warn-text" data-testid="future-review-badge">
          {REVIEW_PENDING_BADGE}
        </span>
      )}
    </div>
  )
}
