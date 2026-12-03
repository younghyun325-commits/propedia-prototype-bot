/**
 * P30 F 토지거래허가 판정에 쓰는 PNU 목록(같은 출처 정적 파일): 아파트 = complexes.json pnu ∪ 원본 지도 단지 신고 PNU(apartments.geojson),
 * 오피스텔 = officetels-complexes.json pnu. 셋 다 S13이 이미 받는 파일이라 새 요청이 늘지 않는다.
 */
import { useMemo } from 'react'
import { gangnamLoaders } from '../../../data/loadGangnam'
import { permitPnuSets } from '../../../lib/landPermit'
import { useApartmentLayer } from '../market/apartments'

export function usePermitSets(enabled = true): { apartment: Set<string>; officetel: Set<string> } | null {
  const cx = gangnamLoaders.complexes.useData(enabled)
  const of = gangnamLoaders.officetelComplexes.useData(enabled)
  const apt = useApartmentLayer(enabled)
  return useMemo(() => {
    if (!cx.data || !of.data || !apt.data) return null
    return permitPnuSets(cx.data.complexes, apt.data.features.map((f) => f.properties.pnus ?? []), of.data.complexes)
  }, [cx.data, of.data, apt.data])
}
