/**
 * P37 미래 사업 고르기·이동(지도 덩어리·라벨, 사업 목록, 단지 인스펙터 "1km 안" 목록이 같이 쓴다).
 * - 지금 지도 사업과 같은 곳(도형 출처 propedia_projects, id = project_key)이면 그 사업 카드를 열고 '미래 모습' 섹션을 펼친다(새 결정 4).
 * - 아니면 sel=future:{id} 사업 카드.
 * - 관련 고시: 좌측 '고시' 탭으로 바꾸고 그 피드 카드로 스크롤·포커스.
 */
import { useMapStore } from '../state/useMapStore'
import { parseSelected } from '../state/url'
import type { FutureProjectOut } from '../../../data/future'
import { drawableProjects, isExistingLayerProject } from './model'

/** project_key → 지금 지도 사업 도형 id(project:1). 없으면 null */
export function existingFeatureFor(projectKey: string, projectKeys: Readonly<Record<string, string>>): string | null {
  return Object.entries(projectKeys).find(([, k]) => k === projectKey)?.[0] ?? null
}

export function selectFutureProject(id: string): void {
  const st = useMapStore.getState()
  const p = drawableProjects(st.future.file).find((x) => x.id === id)
  const fid = p && isExistingLayerProject(p) ? existingFeatureFor(id, st.projectKeys) : null
  if (fid) {
    st.select(parseSelected(fid))
    st.setFutureSectionOpen(true)
  } else st.select({ kind: 'future', id })
}

/** 구역 범위(경위도 상자) */
export function zoneBbox(p: Pick<FutureProjectOut, 'zone'>): [number, number, number, number] | null {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const poly of p.zone) for (const r of poly) for (const [x = 0, y = 0] of r) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  return Number.isFinite(x0) ? [x0, y0, x1, y1] : null
}

/** [지도에서 계획 보기]: 보기 시점을 '계획'으로 바꾸고 그 사업 구역으로 이동 */
export function showPlanOnMap(p: Pick<FutureProjectOut, 'zone'>): void {
  const st = useMapStore.getState()
  st.setFutureView('plan')
  const b = zoneBbox(p)
  if (b) st.requestView({ type: 'bbox', bbox: b })
}

/** 관련 고시 → 좌측 '고시' 탭의 그 피드 카드로(탭을 바꾸고 그려진 뒤 스크롤·포커스) */
export function goToFeedItem(docId: string): void {
  const st = useMapStore.getState()
  st.setPanelTab('notices')
  let tries = 0
  const find = () => {
    const el = document.querySelector<HTMLElement>(`[data-testid="feed-card"][data-doc="${CSS.escape(docId)}"]`)
    if (el) {
      el.scrollIntoView?.({ block: 'center' })
      el.querySelector<HTMLElement>('button')?.focus()
    } else if (++tries < 20) setTimeout(find, 100)
  }
  setTimeout(find, 0)
}
