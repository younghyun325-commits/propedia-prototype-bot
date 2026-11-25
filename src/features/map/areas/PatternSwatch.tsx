/**
 * P50 D-5 범례 견본 네모(16×16): 지도와 같은 무늬 타일(patternImages, BMP data URL) + 신호등 색 테두리 2px. 글자 없는 그림(읽기 이름은 줄 글자가 맡음).
 */
import type { FitStatus } from '../../../engine/fit'
import { fitStyle } from '../../../lib/fitView'
import { FIT_PATTERNS } from '../../../config/fitPatterns'
import { patternSwatchUrl } from './patternImages'

export default function PatternSwatch({ status, size = 16 }: { status: FitStatus; size?: number }) {
  const p = FIT_PATTERNS[status]
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-[3px] bg-white"
      data-testid={`pattern-swatch-${status}`}
      data-pattern={p.kind}
      style={{
        width: size,
        height: size,
        border: `2px solid ${fitStyle(status).fill}`,
        backgroundImage: `url("${patternSwatchUrl(status)}")`,
        backgroundSize: `${p.tile}px ${p.tile}px`,
      }}
    />
  )
}
