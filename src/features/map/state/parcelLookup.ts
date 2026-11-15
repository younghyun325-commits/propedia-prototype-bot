/**
 * 지도 클릭 필지 조회 (원본 P15-3-3). P13: 실시간 토지 정보 조회(/api/v1/map/parcel-at·parcel)는 P14에서 한다.
 * 지금은 네트워크 요청 없이 "필지 정보는 다음 업데이트에서 볼 수 있어요"만 보여 준다.
 */
import { UI } from '../copy/ui'
import { useMapStore } from './useMapStore'

function later(): Promise<void> {
  const st = useMapStore.getState()
  useMapStore.setState({ parcel: { status: 'error', reqId: st.parcel.reqId + 1, message: UI.parcel.later }, rightOpen: true, selected: null })
  return Promise.resolve()
}

export function lookupParcelAt(_lat: number, _lon: number): Promise<void> {
  void _lat
  void _lon
  return later()
}

export function lookupParcelByPnu(_pnu: string): Promise<void> {
  void _pnu
  return later()
}

export function cancelParcelLookup(): void {}
