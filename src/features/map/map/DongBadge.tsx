/**
 * P39 F-1 동 배지 하나(지도 HTML 마커 안 button). 내용은 dongBadges.ts dongBadgeView 결과(= selectDongCounts) 그대로.
 * 크기는 숫자와 상관없이 같고(map.css .map-dong-badge), 누르면 동 들어가기, 키보드로 닿는다(button + aria-label).
 * 마우스를 올리거나 포커스하면 '동별' 목록의 그 줄도 강조(appLayer.hoverDong).
 */
import { useAppLayer } from '../state/appLayer'
import { enterDong } from '../state/mapScope'
import type { DongBadgeView } from './dongBadges'

export function DongBadge({ b, compact, hovered, colorOf }: { b: DongBadgeView; compact: boolean; hovered: boolean; colorOf: (cat: string) => string }) {
  const leave = () => {
    if (useAppLayer.getState().hoverDong === b.code) useAppLayer.setState({ hoverDong: null })
  }
  return (
    <button
      type="button"
      className={`map-dong-badge${compact ? ' map-dong-badge--compact' : ''}${hovered ? ' map-dong-badge--hover' : ''}`}
      data-testid="dong-badge"
      data-bjd={b.code}
      data-compact={compact ? '1' : '0'}
      data-total={b.total}
      aria-label={b.aria}
      title={b.aria}
      onClick={() => enterDong(b.code)}
      onMouseEnter={() => useAppLayer.setState({ hoverDong: b.code })}
      onMouseLeave={leave}
      onFocus={() => useAppLayer.setState({ hoverDong: b.code })}
      onBlur={leave}
    >
      {!compact && (
        <span className="map-dong-badge__name" aria-hidden="true">
          {b.name}
        </span>
      )}
      <span className="map-dong-badge__nums" aria-hidden="true">
        {b.parts.length
          ? b.parts.map((p) => (
              <span key={p.cat} data-cat={p.cat} data-count={p.n}>
                <span className="map-dong-badge__dot" style={{ background: colorOf(p.cat) }} />
                {p.n}
              </span>
            ))
          : `단지 ${b.total}`}
      </span>
    </button>
  )
}
