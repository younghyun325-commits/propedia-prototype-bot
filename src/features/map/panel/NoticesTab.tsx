/**
 * P13 좌측 '고시' 탭: 원본 상단 바의 서울·구 고시 칩(useNotices)을 목록으로 옮기고, 그 아래 고시 피드(FeedTab).
 * 원문 쪽 이미지는 이 앱에 없다(page_image null → "원문 이미지는 이 앱에 없음").
 * P30 E-3: 세 규제(서울 전역 아파트 토지거래허가구역·조정대상지역·투기과열지구, config/regulationLinks.ts)는
 * 자료 파일 문구 대신 regulations.yaml 문구(regulationText)로 보이고, 항목을 한 번 누르면 인스펙터 규제 화면이 바로 열린다.
 */
import { useNotices, type Notice as NoticeItem } from '../api/map'
import { UI } from '../copy/ui'
import { useMapStore } from '../state/useMapStore'
import { openRegulationInspector } from '../state/regulationNav'
import { FeedTab } from './FeedTab'
import { regulationsLoader } from '../../../data/loadRegulations'
import { regulationById } from '../../../data/regulations'
import { regulationIdForDoc } from '../../../config/regulationLinks'
import { todaySeoulIso } from '../../../lib/regulationText'
import RegulationSummary from '../../../components/RegulationSummary'

export const NO_PAGE_IMAGE = '원문 이미지는 이 앱에 없음'

function LegacyNotice({ n }: { n: NoticeItem }) {
  const select = useMapStore((s) => s.select)
  return (
    <div className="rounded-control bg-white/60 p-2 text-xs" data-testid="notice-chip">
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
  )
}

export function NoticesTab() {
  const { data, isPending, isError, error } = useNotices()
  const regs = regulationsLoader.useData()
  const selected = useMapStore((s) => (s.selected?.kind === 'regulation' ? s.selected.id : null))
  const today = todaySeoulIso()
  return (
    <div className="space-y-4">
      <section aria-label={UI.topbar.noticesLabel} data-testid="notice-list" className="space-y-2">
        <h3 className="text-xs font-semibold text-ink-muted">{UI.topbar.noticesLabel}</h3>
        {isPending && <p role="status" className="text-ink-muted">{UI.left.loading}</p>}
        {isError && <p role="alert">{UI.left.loadError} ({error.message})</p>}
        {(data?.items ?? []).map((n) => {
          const rid = regulationIdForDoc(n.doc_id)
          const reg = rid ? regulationById(regs.data, rid) : null
          if (!rid) return <LegacyNotice key={n.item_key} n={n} />
          // 연결된 규제: 자료를 받기 전에는 원래 문구를 보이지 않고 자리만 둔다
          return (
            <button
              key={n.item_key}
              type="button"
              data-testid="notice-chip"
              data-doc={n.doc_id}
              aria-pressed={selected === n.doc_id}
              onClick={() => openRegulationInspector(n.doc_id)}
              className={`block w-full rounded-control p-2 text-left focus-visible:outline-2 focus-visible:outline-brand-indigo ${selected === n.doc_id ? 'bg-white ring-2 ring-brand-indigo' : 'bg-white/60 hover:bg-white/90'}`}
            >
              {reg ? (
                <RegulationSummary reg={reg} variant="panel" today={today} pressable />
              ) : (
                <span className="text-xs text-ink-muted">{UI.left.loading}</span>
              )}
            </button>
          )
        })}
      </section>
      <FeedTab />
    </div>
  )
}
