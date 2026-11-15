/**
 * P13 좌측 '고시' 탭: 원본 상단 바의 서울·구 고시 칩(useNotices)을 목록으로 옮기고, 그 아래 고시 피드(FeedTab).
 * 원문 쪽 이미지는 이 앱에 없다(page_image null → "원문 이미지는 이 앱에 없음").
 */
import { useNotices } from '../api/map'
import { UI } from '../copy/ui'
import { useMapStore } from '../state/useMapStore'
import { FeedTab } from './FeedTab'

export const NO_PAGE_IMAGE = '원문 이미지는 이 앱에 없음'

export function NoticesTab() {
  const { data, isPending, isError, error } = useNotices()
  const select = useMapStore((s) => s.select)
  return (
    <div className="space-y-4">
      <section aria-label={UI.topbar.noticesLabel} data-testid="notice-list" className="space-y-2">
        <h3 className="text-xs font-semibold text-ink-muted">{UI.topbar.noticesLabel}</h3>
        {isPending && <p role="status" className="text-ink-muted">{UI.left.loading}</p>}
        {isError && <p role="alert">{UI.left.loadError} ({error.message})</p>}
        {(data?.items ?? []).map((n) => (
          <div key={n.item_key} className="rounded-control bg-white/60 p-2 text-xs" data-testid="notice-chip">
            <p className="font-semibold">{n.short_title}</p>
            <p>
              <span className="text-ink-muted">{UI.topbar.kind}</span> {n.kind_label}
            </p>
            <p>
              <span className="text-ink-muted">{UI.topbar.effective}</span>{' '}
              {n.effective_label ? `${n.effective_label} (${n.effective_status_label})` : UI.topbar.noEffective}
            </p>
            <p>
              <span className="text-ink-muted">{UI.topbar.evidence}</span> {n.source.doc_id} · p{n.source.pdf_page} ·{' '}
              <span className="text-ink-muted">{NO_PAGE_IMAGE}</span>
            </p>
            <button
              type="button"
              data-testid="notice-open-inspector"
              onClick={() => select({ kind: 'regulation', id: n.doc_id })}
              className="mt-1 h-7 rounded-control bg-white/80 px-2 font-semibold text-brand-indigo hover:bg-white"
            >
              {UI.notices.openInspector}
            </button>
          </div>
        ))}
      </section>
      <FeedTab />
    </div>
  )
}
