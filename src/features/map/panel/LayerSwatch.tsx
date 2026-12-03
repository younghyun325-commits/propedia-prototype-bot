/**
 * 레이어 색 칩: 지도 스타일과 같은 모양 (면·선·빗금·점선). 색은 tokens.css 변수.
 * P33: 세 구역(zone-*)과 고시 연결 선(parcel·parcel-likely·parcel-reference)은 지도와 같은 상수(src/config/mapStyles.ts)에서 그린다.
 */
import { GOSI_LINK_STYLE, REGULATION_FILL_OFF, ZONE_STYLE, dashPx, type GosiLinkKey, type ZoneKey } from '../../../config/mapStyles'

export type SwatchKind =
  | 'project' | 'impact' | 'parcel' | 'parcel-likely' | 'parcel-reference' | 'regulation' | 'reference' | 'apartment' | 'pending' | 'symbol' | 'raster'
  | 'zone-urbanProject' | 'zone-deemedZone' | 'zone-districtUnit'

const SW = { width: 28, height: 16 } as const

/** 구역 네모(지도와 같은 테두리 색·굵기·선 모양·채움·빗금) */
export function ZoneSwatch({ zone, opacity = 1 }: { zone: ZoneKey; opacity?: number }) {
  const z = ZONE_STYLE[zone]
  const pid = `sw-zone-hatch-${zone}`
  return (
    <svg width={SW.width} height={SW.height} viewBox="0 0 28 16" aria-hidden="true" style={{ opacity: Math.max(0.15, opacity) }}
      data-swatch={`zone-${zone}`} data-stroke={z.stroke} data-width={z.width} data-dash={dashPx(z.shape, z.width) ?? ''}>
      {z.hatch && (
        <defs>
          <pattern id={pid} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform={`rotate(${-z.hatch.angle})`}>
            <rect width="1.6" height="5" fill={z.hatch.color} fillOpacity={z.hatch.alpha} />
          </pattern>
        </defs>
      )}
      {z.fill && z.fillOpacity > 0 && <rect x="1" y="1" width="26" height="14" rx="2" fill={z.fill} fillOpacity={z.fillOpacity} />}
      {z.hatch && <rect x="1" y="1" width="26" height="14" rx="2" fill={`url(#${pid})`} />}
      <rect x="1" y="1" width="26" height="14" rx="2" fill="none" stroke={z.stroke} strokeWidth={z.width} strokeDasharray={dashPx(z.shape, z.width)} />
    </svg>
  )
}

/** 고시 연결 선(지도와 같은 굵기·선 모양) */
export function LinkSwatch({ link, color = 'var(--color-layer-project)', opacity = 1 }: { link: GosiLinkKey; color?: string; opacity?: number }) {
  const st = GOSI_LINK_STYLE[link]
  return (
    <svg width={SW.width} height={SW.height} viewBox="0 0 28 16" aria-hidden="true" style={{ opacity: Math.max(0.15, opacity) }}
      data-swatch={`link-${link}`} data-width={st.width} data-dash={dashPx(st.shape, st.width) ?? ''}>
      <rect x="2" y="2" width="24" height="12" fill="none" stroke={color} strokeWidth={st.width} strokeDasharray={dashPx(st.shape, st.width)} />
    </svg>
  )
}

const PROJECT = 'var(--color-layer-project)'
const REG = 'var(--color-layer-regulation)'
const REG_LINE = 'var(--color-layer-regulation-line)'
const MUTED = 'var(--color-ink-muted)'
const REF = 'var(--color-layer-ref)'
const APT = 'var(--color-layer-apartment)'

export function LayerSwatch({ kind, opacity = 1 }: { kind: SwatchKind; opacity?: number }) {
  if (kind.startsWith('zone-')) return <ZoneSwatch zone={kind.slice(5) as ZoneKey} opacity={opacity} />
  if (kind === 'parcel') return <LinkSwatch link="included" opacity={opacity} />
  if (kind === 'parcel-likely') return <LinkSwatch link="maybe" opacity={opacity} />
  if (kind === 'parcel-reference') return <LinkSwatch link="reference" opacity={opacity} />
  const common = { width: 28, height: 16, viewBox: '0 0 28 16', 'aria-hidden': true as const, style: { opacity: Math.max(0.15, opacity) } }
  switch (kind) {
    case 'project':
      return (
        <svg {...common}>
          <rect x="1" y="1" width="26" height="14" rx="2" fill={PROJECT} fillOpacity="0.32" stroke={PROJECT} strokeWidth="2" />
        </svg>
      )
    case 'impact':
      return (
        <svg {...common}>
          <rect x="1" y="1" width="26" height="14" rx="2" fill={PROJECT} fillOpacity="0.08" stroke={PROJECT} strokeWidth="1.5" strokeDasharray="4 3" />
        </svg>
      )
    case 'regulation':
      // P50 D145 지도처럼 채우기 없이 테두리만
      if (REGULATION_FILL_OFF)
        return (
          <svg {...common} data-fill="off">
            <rect x="1" y="1" width="26" height="14" rx="2" fill="none" stroke={REG_LINE} strokeWidth="2" />
          </svg>
        )
      return (
        <svg {...common}>
          <defs>
            <pattern id="sw-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <rect width="2" height="5" fill={REG} />
            </pattern>
          </defs>
          <rect x="1" y="1" width="26" height="14" rx="2" fill="url(#sw-hatch)" stroke={REG_LINE} strokeWidth="2" />
        </svg>
      )
    case 'reference': // 공식 참고: 회색 점선 외곽선 + 면 8% (P15)
      return (
        <svg {...common}>
          <rect x="1" y="1" width="26" height="14" rx="2" fill={REF} fillOpacity="0.08" stroke={REF} strokeWidth="1.25" strokeDasharray="3 3" />
        </svg>
      )
    case 'apartment': // 아파트 단지 (P17): 면 28% + 외곽선 1px
      return (
        <svg {...common}>
          <rect x="1" y="1" width="26" height="14" rx="2" fill={APT} fillOpacity="0.28" stroke={APT} strokeWidth="1" />
        </svg>
      )
    case 'symbol':
      return (
        <svg {...common}>
          <circle cx="14" cy="8" r="6" fill="white" stroke={MUTED} strokeWidth="1.5" strokeDasharray="2 2" />
        </svg>
      )
    case 'raster':
    case 'pending':
    default:
      return (
        <svg {...common}>
          <rect x="1" y="1" width="26" height="14" rx="2" fill="none" stroke={MUTED} strokeWidth="1.25" strokeDasharray="2 2" />
        </svg>
      )
  }
}
