/**
 * P38 지도 대시보드 문구·작은 순수 함수 한 곳(컴포넌트 파일이 컴포넌트만 내보내게 — react-refresh 규칙).
 * 문구는 쉬운 말 규칙(1-2)·금지어 검사(wording.ts) 대상이다.
 */
import type { MapLeftTab } from '../features/map/state/url';

/**
 * E SourceBadge 출처 종류·화면 이름(쉬운 말). 'AI가 채움'·'답에서 정함'은 P40·P41에서 쓴다. user_stated는 label로 덮어쓴다("질문 3개에서 고름").
 * P39 A-4 출처 이름은 이 표 하나 — 조건 칩(lib/conditionChips SOURCE_LABEL)도 이 값을 그대로 쓴다(옛 'AI가 추측'·'AI 대화에서 내가 말함'은 없앰).
 */
export type SourceBadgeKind = 'user_edited' | 'llm_inferred' | 'answer_rule' | 'derived' | 'default' | 'user_stated';
export const SOURCE_BADGE_LABEL: Record<SourceBadgeKind, string> = {
  user_edited: '내가 입력',
  llm_inferred: 'AI가 채움',
  answer_rule: '답에서 정함',
  derived: '자료로 계산',
  default: '기본값',
  user_stated: '내가 말함',
};
/** 잠금 표시(조건 칩·SourceBadge 같은 이름) */
export const LOCKED_LABEL = '고정';

/** C-2 첫 방문 안내 카드 */
export const FIRST_VISIT_TITLE = '내게 맞는 단지를 색으로 보기';
export const FIRST_VISIT_DESC = '조건을 채우면 단지 색이 바뀌어요';

/** F-2 인스펙터 빈 상태 2줄 */
export const DASH_EMPTY_LINES = ['지도에서 단지나 사업을 눌러 보세요', 'Esc로 선택 해제'] as const;

/** F-1 레이어 겹침 스위치 짧은 이름(긴 뜻은 (i) 안 — UI.layers.overlapHelp) */
export const DASH_OVERLAP_LABEL = '영향권 진하게';

/** F-1 사업·고시 탭 [사업 | 고시] */
export type DashProjectsView = 'projects' | 'notices';
export const DASH_PROJECTS_VIEW_LABEL: Record<DashProjectsView, string> = { projects: '사업', notices: '고시' };

/**
 * F-1 대시보드 왼쪽 탭: 동별(P39, 기본) / 사업·고시 / 레이어. 관심(P43)은 그때 더한다 — 빈 탭은 두지 않는다.
 * '동별'은 옛 '이 동' 탭 자리(MapLeftTab 'dong')를 쓴다 — 지도 store 기본 탭이 'dong'이라 대시보드 기본이 동별.
 */
export const DASH_LEFT_TABS = ['dong', 'projects', 'layers'] as const satisfies readonly MapLeftTab[];
export type DashLeftTab = (typeof DASH_LEFT_TABS)[number];
export const DASH_TAB_LABEL: Record<DashLeftTab, string> = { dong: '동별', projects: '사업·고시', layers: '레이어' };
/** 대시보드에 없는 탭(즐겨찾기·고시)을 고르면 보이는 탭(고시 → 사업·고시의 [고시]) */
export function dashTabOf(t: MapLeftTab): DashLeftTab {
  return t === 'layers' ? 'layers' : t === 'dong' ? 'dong' : 'projects';
}

/**
 * C-3 채운 조건 수 = 사람이(또는 P41부터 AI가) 채운 조건 칩 수(P31 칩 바와 같은 칩 목록).
 * 기본값·자료로 계산(derived — 가격 기준은 입력이 없어도 늘 계산된다)은 세지 않는다. 0이면 '조건이 비었음'(첫 방문 카드).
 */
export const FILLED_SOURCES: readonly string[] = ['user_edited', 'user_stated', 'llm_inferred'];
export function filledConditionCount(chips: readonly { source: string }[]): number {
  return chips.filter((c) => FILLED_SOURCES.includes(c.source)).length;
}

/** D-3 [조건에 반영] 대응표: 조달 결과 → '내 조건' 칸(같은 뜻). 출처 '자료로 계산'(derived), 근거 "조달 가능한 금액 조회 결과" */
export const APPLY_FIELD_MAP = [
  { key: 'funding.totalAssetsMan', from: '보유 자산(합계)(자금 모델 equityMan)' },
  { key: 'price.limit', from: '최대 매입가(고른 대출 포함, S09)' },
] as const;
export const APPLY_BASIS = '조달 가능한 금액 조회 결과';
export const APPLY_LOCKED_TEXT = '잠겨 있어 바꾸지 않았어요';

/** 순수: 반영할 값 → 바꿀 것(잠긴 칸은 빼고 이름만 따로) */
export function applyPlan(
  values: { 'funding.totalAssetsMan': number | null; 'price.limit': number | null },
  locked: (key: string) => boolean,
): { changes: { key: string; value: number; source: 'derived'; basis: string }[]; lockedKeys: string[] } {
  const changes: { key: string; value: number; source: 'derived'; basis: string }[] = [];
  const lockedKeys: string[] = [];
  for (const { key } of APPLY_FIELD_MAP) {
    const v = values[key];
    if (v === null || !(v > 0)) continue;
    if (locked(key)) lockedKeys.push(key);
    else changes.push({ key, value: v, source: 'derived', basis: APPLY_BASIS });
  }
  return { changes, lockedKeys };
}
