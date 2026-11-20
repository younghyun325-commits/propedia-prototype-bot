/**
 * P30 E-2·E-3 규제 칩·고시 탭 규제 항목을 한 번 누르면 바로 인스펙터 규제 화면(sel=regulation:{문서 id})을 연다.
 * 중간 팝업·"인스펙터에서 보기" 단계가 없다. 인스펙터가 접혀 있으면 펴고, 같은 칩을 다시 눌러도 닫지 않는다.
 */
import { useUiPrefs } from '../../../store/uiPrefs'
import { useMapStore } from './useMapStore'

export function openRegulationInspector(docId: string): void {
  const st = useMapStore.getState()
  const same = st.selected?.kind === 'regulation' && st.selected.id === docId
  if (!same) st.select({ kind: 'regulation', id: docId })
  else if (!st.rightOpen) useMapStore.setState({ rightOpen: true })
  if (useUiPrefs.getState().collapsed.mapRight) useUiPrefs.getState().setCollapsed('mapRight', false)
}
