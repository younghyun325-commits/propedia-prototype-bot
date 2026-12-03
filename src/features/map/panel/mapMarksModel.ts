/** P33 C-1 '지도 위 표시' 범례 계산(순수 함수) */
import type { GosiLinkKey, ZoneKey } from '../../../config/mapStyles'
import { REF_ZONE } from '../map/reference'
import type { PanelLayerId } from '../state/url'

const ZONE_LAYERS: readonly { id: PanelLayerId; zone: ZoneKey }[] = [
  { id: 'ref-seoulplan', zone: REF_ZONE['ref-seoulplan'] },
  { id: 'ref-uije', zone: REF_ZONE['ref-uije'] },
  { id: 'ref-district', zone: 'districtUnit' },
]
export const LINKS: readonly GosiLinkKey[] = ['included', 'maybe', 'reference']

/** 켜져 있고(store) 자료가 준비된(manifest ready) 레이어만 */
export function shownMarks(
  layers: Record<string, { visible: boolean } | undefined>,
  ready: (id: string) => boolean,
): { zones: { id: PanelLayerId; zone: ZoneKey }[]; links: boolean } {
  return {
    zones: ZONE_LAYERS.filter((z) => layers[z.id]?.visible && ready(z.id)),
    links: !!layers.parcels?.visible && ready('parcels'),
  }
}

