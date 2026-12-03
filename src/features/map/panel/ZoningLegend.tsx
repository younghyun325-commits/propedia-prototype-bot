/**
 * P33 D 용도지역 색인(요청 11): 색 네모 + 이름 + 한 줄 쉬운 설명(검토 전). 강남구에 있는 종류만(src/config/zoningExplain.ts).
 * 지도에서 거의 같은 색인 종류는 그 사실을 한 줄로 적는다(색만으로 나누지 않게).
 */
import { ZONING_LEGEND, ZONING_LEGEND_SOURCE } from '../../../config/zoningExplain'
import { sameColorAs } from '../../../lib/zoningView'
import { TERM_DRAFT_NOTE } from '../../../lib/termCopy'
import Term from '../../../components/Term'

export function ZoningLegend() {
  return (
    <div className="mt-1 ml-6 rounded-lg bg-white/70 px-2 py-1.5 text-xs" data-testid="zoning-legend">
      <p className="font-semibold text-ink">
        <Term id="zoning">용도지역</Term> 색인
      </p>
      <p className="text-ink-muted">강남구에 있는 종류만 보여요. 색은 브이월드 지도 색이에요({ZONING_LEGEND_SOURCE.checkedOn} 확인).</p>
      <ul className="mt-1 space-y-1">
        {ZONING_LEGEND.map((z) => {
          const same = sameColorAs(z.name)
          return (
            <li key={z.name} className="flex items-start gap-1.5" data-testid="zoning-legend-row" data-color={z.color}>
              <span
                aria-hidden="true"
                className="mt-0.5 inline-block h-3 w-4 shrink-0 rounded-sm border border-ink/30"
                style={{ backgroundColor: z.color }}
              />
              <span className="min-w-0">
                <span className="font-semibold text-ink" data-proper-noun="">{z.name}</span>
                <span className="block text-ink-sub">{z.explain}</span>
                {same.length > 0 && <span className="block text-ink-muted">지도에서 {same.join('·')}과 거의 같은 색이에요</span>}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-1 text-ink-muted" data-testid="zoning-legend-draft">{TERM_DRAFT_NOTE}</p>
    </div>
  )
}
