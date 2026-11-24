/**
 * P45 D-2 상세 자리가 없던 고시(D2·D3·D4 계획서, 등록함 DI 3건 — 지도 선택 sel이 없음)를 고시 목록에서 누르면 근거 창을 그 문서로 연다
 * (근거 창 오른쪽 위에 "쉽게 말하면"). 쪽은 목록 항목의 쪽 → 문서가 가리키는 첫 쪽.
 */
import { docMeta, evidenceItemForDoc, gosiPlainLoader } from '../../../lib/pageImage'
import { useMapStore } from '../state/useMapStore'

export async function openDocEvidence(docId: string, page: number | null | undefined, label = ''): Promise<boolean> {
  try {
    const f = await gosiPlainLoader.load()
    const m = docMeta(f, docId)
    if (!m) return false
    useMapStore.getState().openEvidence([evidenceItemForDoc(m, page ?? m.first_page, label)], 0)
    return true
  } catch {
    return false
  }
}
