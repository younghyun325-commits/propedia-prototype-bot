/**
 * A05-0 A-2 `/list` 유형 탭(아파트 · 오피스텔) 처음 탭 — 순수 함수(D297).
 * 하드 필터가 아니라 **보기 설정**이다(같은 listupRun 결과를 type으로 거를 뿐 — D277 '확인된 값만 필터'와 부딪히지 않음).
 *  1. 매물 유형이 확인됨이고 하나뿐이면 그 탭(다른 탭은 숨기고 "…은 조건에서 뺐어요" 한 줄)
 *  2. 매물 유형이 확인 안 됐고(또는 비었고) 가구가 1인이면 오피스텔 탭(INF-02 추론과 같은 방향, 탭 위 "1인 가구라 오피스텔부터 보여 드려요 · 바꾸기")
 *  3. 그 밖에는 아파트 탭
 */
import type { IntakeFields } from '../../domain/intakeStored';

export type ListTab = 'apt' | 'officetel';

export interface DefaultTab {
  tab: ListTab;
  /** 규칙 1 — 확인된 매물 유형에 없는 탭(숨김) */
  hidden: ListTab | null;
  /** 규칙 2 — 1인 가구라 오피스텔부터 */
  reason: 'confirmed_type' | 'single_household' | 'default';
}

export function defaultTab(fields: IntakeFields): DefaultTab {
  const t = fields.property_types;
  if (t?.confirmed && Array.isArray(t.value) && t.value.length === 1) {
    const tab: ListTab = t.value[0] === 'officetel' ? 'officetel' : 'apt';
    return { tab, hidden: tab === 'apt' ? 'officetel' : 'apt', reason: 'confirmed_type' };
  }
  const typesConfirmed = !!t?.confirmed && Array.isArray(t.value) && t.value.length > 0;
  if (!typesConfirmed && fields.household?.value?.kind === 'single') return { tab: 'officetel', hidden: null, reason: 'single_household' };
  return { tab: 'apt', hidden: null, reason: 'default' };
}
