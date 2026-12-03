/** P33 F-2 '지도 위 표시' 범례의 버스 노선 줄: 선(노선 색 + 흰 외곽)·방향 화살표·회차 지점, 직선 연결이면 안내 한 줄 */
import { BUS_ROUTE_STYLE, ROUTE_BASIS } from '../infra/routeLine'

export function BusRouteLegendRow() {
  const st = BUS_ROUTE_STYLE
  return (
    <li data-testid="map-marks-bus">
      <span className="flex items-center gap-1.5">
        <svg width="28" height="16" viewBox="0 0 28 16" aria-hidden="true" data-swatch="bus-route" data-width={st.width}>
          <line x1="2" y1="8" x2="26" y2="8" stroke={st.casing} strokeWidth={st.width + 2 * st.casingWidth} strokeLinecap="round" />
          <line x1="2" y1="8" x2="26" y2="8" stroke={st.color} strokeWidth={st.width} strokeLinecap="round" />
          <path d="M12 5 L17 8 L12 11 Z" fill={st.casing} />
        </svg>
        <span className="text-ink">버스 노선(화살표 = 가는 방향)</span>
      </span>
      <span className="flex items-center gap-1.5">
        <svg width="28" height="16" viewBox="0 0 28 16" aria-hidden="true" data-swatch="bus-turn">
          <circle cx="14" cy="8" r={st.turnRadius} fill={st.casing} stroke={st.color} strokeWidth={st.turnStroke} />
        </svg>
        <span className="text-ink">방향이 바뀌는 곳(회차, 강남구 안 정류장 기준)</span>
      </span>
      {ROUTE_BASIS.current === 'straight' && <p className="text-ink-muted" data-testid="map-marks-bus-straight">{ROUTE_BASIS.straightNote}</p>}
    </li>
  )
}
