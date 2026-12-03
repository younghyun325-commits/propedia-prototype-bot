/**
 * P38 C-1 첫 화면·주소 정리(계획서 v4 V1·V2, DECISIONS D47·D48). 순수 함수·상수만(라우터·테스트·화면 검사가 같이 쓴다).
 * - 기본: `/` = 지도 대시보드. 숨긴 분석 화면 주소는 대시보드로, 계산 화면 주소는 설정 페이지로 보낸다(replace, 쿼리·해시 유지).
 * - `VITE_LEGACY_HOME=1`로 빌드하면 P37 구조(첫 화면 = 분석 흐름 S01)로 돌아간다. 화면 코드는 지우지 않았다.
 */
import type { ScreenId } from '../screens';

// import.meta.env는 Vite(앱·테스트)에만 있다. 화면 검사 스크립트(tsx)가 이 파일을 읽을 때도 깨지지 않게 ?. 로 읽는다
export const LEGACY_HOME: boolean = import.meta.env?.VITE_LEGACY_HOME === '1';

/** A01 D268: 기존 투자 지도(P63-2d)는 `/pro` 아래로 옮겼다(파일은 그대로, 주소만). `/`는 새 집찾기 시작 화면(src/app/) */
export const PRO_PREFIX = '/pro';
export const DASHBOARD_PATH = PRO_PREFIX;

export const SETTINGS_MENUS = [
  { key: 'funding', label: '조달 가능한 금액 조회' },
  { key: 'opportunity', label: '기회비용 비교' },
  { key: 'display', label: '화면 설정' },
  { key: 'data', label: '자료 상태' },
  // P41 F 원격 MCP 주소·연결 안내
  { key: 'ai', label: '내 AI 연결' },
] as const;
export type SettingsMenu = (typeof SETTINGS_MENUS)[number]['key'];
export const SETTINGS_BASE = `${PRO_PREFIX}/settings`;
export const settingsPath = (m: SettingsMenu): string => `${SETTINGS_BASE}/${m}`;
export const isSettingsMenu = (v: string | undefined): v is SettingsMenu => SETTINGS_MENUS.some((m) => m.key === v);

/** 설정 '조달 가능한 금액 조회' 안에서 고르는 기존 화면(자금 조달 단계 S02~S09) */
export const FUNDING_SETTING_SCREENS: readonly ScreenId[] = ['S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09'];
/** 설정 '기회비용 비교' 안에서 고르는 기존 화면 */
export const OPPORTUNITY_SETTING_SCREENS: readonly ScreenId[] = ['S10', 'S11'];

/**
 * 화면별 P38 처리(docs/plan/P38-screen-survey.md 표와 같음).
 * dashboard = 숨김(대시보드로 보냄) · settings = 설정으로 옮김 · keep = 그대로(지금 주소·껍데기)
 */
export type ScreenHandling = 'dashboard' | 'settings' | 'keep';
export const SCREEN_HANDLING: Record<ScreenId, ScreenHandling> = {
  S01: 'dashboard',
  S02: 'settings',
  S03: 'settings',
  S04: 'settings',
  S05: 'settings',
  S06: 'settings',
  S07: 'settings',
  S08: 'settings',
  S09: 'settings',
  S10: 'settings',
  S11: 'settings',
  S12: 'dashboard',
  S13: 'dashboard',
  // 관심 단지 → 중개사무소 → 통화 흐름은 P43에서 대시보드 카드로 바꾼다. 그때까지 지금 주소·화면 그대로
  S14: 'keep',
  S15: 'keep',
  S16: 'keep',
  S17: 'keep',
};

export interface Target {
  pathname: string;
  search: string;
  hash: string;
}

/** 숨긴·옮긴 화면 주소로 들어왔을 때 보낼 곳(순수). keep이면 null */
export function hiddenRouteTarget(id: ScreenId, search: string, hash: string): Target | null {
  const h = SCREEN_HANDLING[id];
  if (h === 'keep') return null;
  if (h === 'dashboard') return { pathname: DASHBOARD_PATH, search, hash };
  const menu: SettingsMenu = OPPORTUNITY_SETTING_SCREENS.includes(id) ? 'opportunity' : 'funding';
  return { pathname: settingsPath(menu), search: `?step=${id}`, hash };
}

/** 대시보드로 보낸 경우 한 번 보이는 안내(uiPrefs movedNoticeSeen) */
export const MOVED_NOTICE = '화면이 지도 중심으로 바뀌었어요. 계산 기능은 설정에 있어요.';
