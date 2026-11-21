/**
 * P30 D-2 자료 항목(문서 id·항목 키) → regulations.yaml 규제 id. 연결은 이 파일 한 곳에서만 정한다.
 * 연결된 항목은 화면이 자료 파일의 원래 문구(short_title·title·summary·target_note 등) 대신 regulationText 문구를 보여 준다.
 * 자료 파일(notices·feed·feature/regulation·parcel-context·gosi)은 고치지 않는다. 원문은 "원문 보기" 링크로만.
 */
import type { RegulationId } from '../data/regulations';

/** 문서 id → 규제 id */
export const REGULATION_DOC_LINKS: Readonly<Record<string, RegulationId>> = {
  // D6: 국토교통부공고 제2025-1219호 "토지거래허가구역 지정: 서울 전역 아파트"(notices·gosi 제목, 효력 2025-10-20~2026-12-31)
  D6: 'land-permit-seoul-apt',
  // D7: 국토교통부공고 제2025-1223호 "조정대상지역 지정"(notices·gosi 제목 "조정대상지역 지정: 서울 25개 구")
  D7: 'adjusted-area',
  // D8: 국토교통부 보도참고자료(2026-06-30) "투기과열지구 지정 현황: 서울 25개 구"
  D8: 'overheated-district',
  // 연결하지 않는 것: D5(압구정 아파트지구 토지거래허가구역 재지정 — 서울 전역 지정과 다른 동 단위 지정),
  // D10(대치동 개발행위허가 제한). 이 둘은 원래 화면 그대로.
};

/**
 * P38 C-3 대시보드 상단 바 규제 칩 짧은 이름(합계 20자 예산, D49). 긴 이름·범위·기간·출처·기준일은 누르면 나오는 팝오버에서 regulationText로.
 * 이름표일 뿐 규제 사실(범위·기간)을 담지 않는다. 용어 사전의 다른 이름(토허구역)·TERMS.md 짧은 이름 표와 같다.
 */
export const REGULATION_SHORT_NAME: Readonly<Record<RegulationId, string>> = {
  'land-permit-seoul-apt': '토허구역',
  'adjusted-area': '조정대상',
  'overheated-district': '투기과열',
};

/** S13 지도 위 규제 칩 순서(E-1) */
export const REGULATION_CHIP_ORDER: readonly RegulationId[] = ['land-permit-seoul-apt', 'adjusted-area', 'overheated-district'];

/** 같은 문서의 항목 키(D6-01 등). 항목 키는 '{문서 id}-nn' 형식 */
export function regulationIdForItem(itemKey: string | null | undefined): RegulationId | null {
  if (!itemKey) return null;
  return regulationIdForDoc(itemKey.split('-')[0]);
}

export function regulationIdForDoc(docId: string | null | undefined): RegulationId | null {
  if (!docId) return null;
  return REGULATION_DOC_LINKS[docId] ?? null;
}

/** 규제 id → 지도 선택(sel=regulation:{문서 id}). 칩·고시 탭이 같은 인스펙터 화면을 연다 */
export function docIdForRegulation(id: RegulationId): string {
  const hit = Object.entries(REGULATION_DOC_LINKS).find(([, v]) => v === id);
  if (!hit) throw new Error(`regulationLinks: ${id}에 연결된 문서가 없어요`);
  return hit[0];
}
