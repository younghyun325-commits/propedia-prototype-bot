/**
 * P29 G 줌 조건 안내: "줌 N 이상에서 표시" 대신 "지도를 조금 더 확대하면 보여요" + [여기까지 확대].
 * 버튼은 그 레이어가 보이는 가장 작은 줌까지 지금 중심을 둔 채 부드럽게 확대한다(MapView viewRequest 'zoom' → easeTo).
 * 이미 보이는 줌이면 부른 쪽이 그리지 않는다(minZoom ≤ 지금 줌이면 null). 줌 숫자는 화면에 쓰지 않는다.
 */
import { UI } from '../copy/ui'
import { useMapStore } from '../state/useMapStore'

export function ZoomHint({ minZoom, testId }: { minZoom: number; testId: string }) {
  const zoom = useMapStore((s) => s.zoom)
  const requestView = useMapStore((s) => s.requestView)
  if (zoom !== null && zoom >= minZoom) return null
  return (
    <p className="mt-1 ml-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted" data-testid={testId}>
      <span>{UI.infra.zoomHint}</span>
      <button
        type="button"
        onClick={() => requestView({ type: 'zoom', zoom: minZoom })}
        className="shrink-0 whitespace-nowrap rounded border border-border bg-white px-1.5 py-0.5 text-xs text-ink hover:bg-surface"
        data-testid={`${testId}-zoomto`}
      >
        {UI.infra.zoomTo}
      </button>
    </p>
  )
}
