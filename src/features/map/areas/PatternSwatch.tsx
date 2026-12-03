/**
 * P50 D-5 범례 견본 네모(16×16): 지도와 같은 무늬 타일(patternImages, BMP data URL) + 신호등 색 테두리 2px. 글자 없는 그림(읽기 이름은 줄 글자가 맡음).
 * P52 D173 회색(무늬 없음)은 지도와 같이 아주 옅은 회색 채움(GRAY_AREA.fillOpacity) + 점선 테두리.
 */
import type { FitStatus } from '../../../engine/fit'
import { fitStyle } from '../../../lib/fitView'
import { FIT_PATTERNS, GRAY_AREA, hasPattern } from '../../../config/fitPatterns'
import { patternSwatchUrl } from './patternImages'

/** #rrggbb → rgba(…, a) */
const rgba = (hex: string, a: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`

export default function PatternSwatch({ status, size = 16 }: { status: FitStatus; size?: number }) {
  const p = FIT_PATTERNS[status]
  const fill = fitStyle(status).fill
  const patterned = hasPattern(status)
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-[3px] bg-white"
      data-testid={`pattern-swatch-${status}`}
      data-pattern={p.kind}
      style={
        patterned
          ? {
              width: size,
              height: size,
              border: `2px solid ${fill}`,
              backgroundImage: `url("${patternSwatchUrl(status)}")`,
              backgroundSize: `${p.tile}px ${p.tile}px`,
            }
          : { width: size, height: size, border: `2px dashed ${fill}`, backgroundColor: rgba(fill, GRAY_AREA.fillOpacity) }
      }
    />
  )
}
