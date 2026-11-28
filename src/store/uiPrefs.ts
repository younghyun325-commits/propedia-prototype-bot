/**
 * P28 화면 설정(분석 store와 따로): 글자 크기 배율, 패널 너비·접힘. localStorage `propedia-ui`.
 * 분석 입력이 아니라 보기 설정이라 분석 store(persist v8)의 버전·마이그레이션·손상 복구와 섞지 않는다.
 * 저장값이 깨져 있거나 범위를 벗어나면 그 칸만 기본값으로 돌아간다(parseUiPrefs, 순수 함수).
 */
import { create } from 'zustand';

export const UI_PREFS_KEY = 'propedia-ui';

/** 보통 / 크게 / 아주 크게 */
export const FONT_SCALES = [
  { value: 1, label: '보통' },
  { value: 1.125, label: '크게' },
  { value: 1.25, label: '아주 크게' },
] as const;
export type FontScale = (typeof FONT_SCALES)[number]['value'];

/** 패널 너비 범위(px). 기본값 = 지금(P27까지) 너비 */
export const PANEL_LIMITS = {
  /** 지도 왼쪽 반투명 패널 */
  mapLeft: { min: 220, max: 480, def: 320 },
  /** 지도 오른쪽 인스펙터 */
  mapRight: { min: 300, max: 640, def: 400 },
  /** 분석 화면 왼쪽 사이드바(흐름) */
  appLeft: { min: 220, max: 480, def: 272 },
  /** 분석 화면 오른쪽 요약 패널 */
  appRight: { min: 300, max: 640, def: 380 },
} as const;
export type PanelKey = keyof typeof PANEL_LIMITS;

/** P34 E-2 지도 단지 핀 색 기준: 조건 비교(신호등, 기본) / 건물 나이. 조건 프로필이 아니라 보기 설정이다 */
export const MAP_COLOR_MODES = ['fit', 'age'] as const;
export type MapColorMode = (typeof MAP_COLOR_MODES)[number];

/** P35 C-3 지도 보기: 2D(기본) / 3D 건물. URL v=3d가 이 값보다 우선한다 */
export const MAP_VIEWS = ['2d', '3d'] as const;
export type MapView = (typeof MAP_VIEWS)[number];

/** P37 C-3 지도 보기 시점: 지금(기본) / 계획대로 지어지면. URL fv=plan이 이 값보다 우선한다 */
export const FUTURE_VIEW_PREFS = ['now', 'plan'] as const;
export type FutureViewPref = (typeof FUTURE_VIEW_PREFS)[number];

export interface UiPrefs {
  fontScale: FontScale;
  mapColorMode: MapColorMode;
  mapView: MapView;
  futureView: FutureViewPref;
  /** P35 F-2 이 기기에서 첫 3D 그림이 3초를 넘었다 → 다음에는 3D를 자동으로 켜지 않는다 */
  map3dSlow: boolean;
  /** P29 C-3 "쉬운 설명 항상 보기"(기본 끔): 켜면 <Term inline> 자리에서 한 줄 설명을 용어 밑에 */
  termInline: boolean;
  /** P38 C-1 숨긴 주소로 들어와 대시보드로 보냈을 때 안내("화면이 지도 중심으로 바뀌었어요…")를 닫았는지(한 번만) */
  movedNoticeSeen: boolean;
  /** P38 C-2 첫 방문 안내 카드를 [나중에]로 닫았는지(설정 > 화면 설정에서 다시 보기) */
  firstVisitDismissed: boolean;
  widths: Record<PanelKey, number>;
  collapsed: Record<PanelKey, boolean>;
  /** P43 D-4 관심 단지 흐름 카드 3장의 펼침(단지 id → [단지 확인, 근처 중개사, 대화 준비]). 없으면 기본 [펼침, 접힘, 접힘]. 최근 30곳만 */
  interestOpen: Record<string, InterestOpen>;
  /**
   * P46 D-1 지도 색 기준 패널(범례)을 접었는지. null = 사용자가 아직 정하지 않음 → 지도 영역 폭이 narrow(< 760)면 접힘, 그 밖 펼침.
   */
  fitLegendCollapsed: boolean | null;
  /** P47 B-2 '동별' 탭 보기(동별 | 조건 맞춤순). 화면 설정이라 주소에 넣지 않는다 */
  dongTabView: DongTabView;
  /** P48 D131 레이어 탭 "단지를 고르면 관련 레이어 켜기"(기본 켬). 화면 설정이라 조건·주소에 넣지 않는다 */
  autoLayers: boolean;
  /**
   * P52 D168 범례 스위치(기본 끔): 멀리(줌 15 미만)서도 빨강(안 맞는) / 회색(판단 못 한) 핀 보기. 화면 취향이라 조건·주소·공유 링크에 넣지 않는다.
   * 저장값에 이 칸이 없으면(옛 저장값) parseUiPrefs가 false로 넣는다(화면 설정은 버전 대신 칸마다 기본값 — 분석 store persist 버전은 그대로).
   */
  farRed: boolean;
  farGray: boolean;
  /** P63-1 결정 G 범례 스위치 "준공 연차 모두 보기"(기본 끔): 끄면 고른 단지의 연차 배지만, 켜면 줌 16 이상 모든 단지(P34 그대로). 이 기기에만 */
  ageBadgesAll: boolean;
}
export const DONG_TAB_VIEWS = ['dong', 'coverage'] as const;
export type DongTabView = (typeof DONG_TAB_VIEWS)[number];
export type InterestOpen = [boolean, boolean, boolean];
export const INTEREST_OPEN_DEFAULT: InterestOpen = [true, false, false];
export const INTEREST_OPEN_MAX = 30;
export function interestOpenOf(map: Readonly<Record<string, InterestOpen>>, complexId: string): InterestOpen {
  return map[complexId] ?? INTEREST_OPEN_DEFAULT;
}
/** 순수: 한 칸 바꾸고, 최근에 바꾼 단지를 맨 뒤로(30곳 넘으면 오래된 것부터 버림) */
export function withInterestOpen(map: Readonly<Record<string, InterestOpen>>, complexId: string, step: number, open: boolean): Record<string, InterestOpen> {
  const cur = [...interestOpenOf(map, complexId)] as InterestOpen;
  if (step >= 0 && step < 3) cur[step] = open;
  const rest = Object.entries(map).filter(([k]) => k !== complexId);
  return Object.fromEntries([...rest, [complexId, cur] as const].slice(-INTEREST_OPEN_MAX));
}

export const PANEL_KEYS = Object.keys(PANEL_LIMITS) as PanelKey[];

export function defaultUiPrefs(): UiPrefs {
  const widths = {} as Record<PanelKey, number>;
  const collapsed = {} as Record<PanelKey, boolean>;
  for (const k of PANEL_KEYS) {
    widths[k] = PANEL_LIMITS[k].def;
    collapsed[k] = false;
  }
  return {
    fontScale: 1,
    mapColorMode: 'fit',
    mapView: '2d',
    futureView: 'now',
    map3dSlow: false,
    termInline: false,
    movedNoticeSeen: false,
    firstVisitDismissed: false,
    widths,
    collapsed,
    interestOpen: {},
    fitLegendCollapsed: null,
    dongTabView: 'dong',
    autoLayers: true,
    farRed: false,
    farGray: false,
    ageBadgesAll: false,
  };
}

export function clampPanelWidth(key: PanelKey, w: number): number {
  const { min, max } = PANEL_LIMITS[key];
  return Math.min(max, Math.max(min, Math.round(w)));
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 저장값(알 수 없는 모양)을 읽는다. 칸마다 형식이 틀리면 그 칸만 기본값 */
export function parseUiPrefs(raw: unknown): UiPrefs {
  const out = defaultUiPrefs();
  if (!isRecord(raw)) return out;
  const fs = raw.fontScale;
  if (FONT_SCALES.some((f) => f.value === fs)) out.fontScale = fs as FontScale;
  if (typeof raw.termInline === 'boolean') out.termInline = raw.termInline;
  if ((MAP_COLOR_MODES as readonly unknown[]).includes(raw.mapColorMode)) out.mapColorMode = raw.mapColorMode as MapColorMode;
  if ((MAP_VIEWS as readonly unknown[]).includes(raw.mapView)) out.mapView = raw.mapView as MapView;
  if ((FUTURE_VIEW_PREFS as readonly unknown[]).includes(raw.futureView)) out.futureView = raw.futureView as FutureViewPref;
  if (typeof raw.map3dSlow === 'boolean') out.map3dSlow = raw.map3dSlow;
  if (typeof raw.movedNoticeSeen === 'boolean') out.movedNoticeSeen = raw.movedNoticeSeen;
  if (typeof raw.firstVisitDismissed === 'boolean') out.firstVisitDismissed = raw.firstVisitDismissed;
  if (typeof raw.fitLegendCollapsed === 'boolean') out.fitLegendCollapsed = raw.fitLegendCollapsed;
  if ((DONG_TAB_VIEWS as readonly unknown[]).includes(raw.dongTabView)) out.dongTabView = raw.dongTabView as DongTabView;
  if (typeof raw.autoLayers === 'boolean') out.autoLayers = raw.autoLayers;
  if (typeof raw.farRed === 'boolean') out.farRed = raw.farRed;
  if (typeof raw.farGray === 'boolean') out.farGray = raw.farGray;
  if (typeof raw.ageBadgesAll === 'boolean') out.ageBadgesAll = raw.ageBadgesAll;
  const w = isRecord(raw.widths) ? raw.widths : {};
  const c = isRecord(raw.collapsed) ? raw.collapsed : {};
  for (const k of PANEL_KEYS) {
    const v = w[k];
    if (typeof v === 'number' && Number.isFinite(v)) out.widths[k] = clampPanelWidth(k, v);
    if (typeof c[k] === 'boolean') out.collapsed[k] = c[k] as boolean;
  }
  if (isRecord(raw.interestOpen))
    out.interestOpen = Object.fromEntries(
      Object.entries(raw.interestOpen)
        .filter((e): e is [string, InterestOpen] => Array.isArray(e[1]) && e[1].length === 3 && e[1].every((x) => typeof x === 'boolean'))
        .slice(-INTEREST_OPEN_MAX),
    );
  return out;
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadUiPrefs(): UiPrefs {
  try {
    const t = storage()?.getItem(UI_PREFS_KEY);
    return parseUiPrefs(t ? JSON.parse(t) : null);
  } catch {
    return defaultUiPrefs();
  }
}

function save(p: UiPrefs): void {
  try {
    storage()?.setItem(UI_PREFS_KEY, JSON.stringify(p));
  } catch {
    /* 저장할 수 없는 브라우저(사생활 보호 등): 이번 화면에서만 쓴다 */
  }
}

/** <html>에 --font-scale을 건다(Tailwind fontSize·map.css·SVG 글자가 이 배율을 곱한다) */
export function applyFontScale(scale: number): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--font-scale', String(scale));
}

interface UiPrefsState extends UiPrefs {
  setFontScale: (s: FontScale) => void;
  setTermInline: (v: boolean) => void;
  setMapColorMode: (m: MapColorMode) => void;
  setMapView: (v: MapView) => void;
  setFutureView: (v: FutureViewPref) => void;
  setMap3dSlow: (v: boolean) => void;
  setMovedNoticeSeen: (v: boolean) => void;
  setFirstVisitDismissed: (v: boolean) => void;
  setWidth: (k: PanelKey, w: number) => void;
  setCollapsed: (k: PanelKey, v: boolean) => void;
  /** P43 D-4 흐름 카드 펼침(단지별, step 0·1·2) */
  setInterestOpen: (complexId: string, step: number, open: boolean) => void;
  /** P46 D-1 색 기준 패널 접기 */
  setFitLegendCollapsed: (v: boolean) => void;
  /** P47 '동별' 탭 보기 */
  setDongTabView: (v: DongTabView) => void;
  /** P48 D131 자동 레이어 스위치 */
  setAutoLayers: (v: boolean) => void;
  /** P52 D168 멀리서도 빨강·회색 핀 보기 */
  setFarPins: (k: 'farRed' | 'farGray', v: boolean) => void;
  /** P63-1 결정 G 준공 연차 모두 보기 */
  setAgeBadgesAll: (v: boolean) => void;
  resetWidth: (k: PanelKey) => void;
  /** 테스트·다른 탭: 저장소에서 다시 읽기 */
  reload: () => void;
}

const pick = (s: UiPrefsState): UiPrefs => ({
  fontScale: s.fontScale,
  mapColorMode: s.mapColorMode,
  mapView: s.mapView,
  futureView: s.futureView,
  map3dSlow: s.map3dSlow,
  termInline: s.termInline,
  movedNoticeSeen: s.movedNoticeSeen,
  firstVisitDismissed: s.firstVisitDismissed,
  widths: s.widths,
  collapsed: s.collapsed,
  interestOpen: s.interestOpen,
  fitLegendCollapsed: s.fitLegendCollapsed,
  dongTabView: s.dongTabView,
  autoLayers: s.autoLayers,
  farRed: s.farRed,
  farGray: s.farGray,
  ageBadgesAll: s.ageBadgesAll,
});

export const useUiPrefs = create<UiPrefsState>()((set, get) => {
  const commit = (patch: Partial<UiPrefs>) => {
    set(patch);
    save(pick(get()));
  };
  return {
    ...loadUiPrefs(),
    setFontScale: (fontScale) => {
      commit({ fontScale });
      applyFontScale(fontScale);
    },
    setTermInline: (termInline) => commit({ termInline }),
    setMapColorMode: (mapColorMode) => commit({ mapColorMode }),
    setMapView: (mapView) => commit({ mapView }),
    setFutureView: (futureView) => commit({ futureView }),
    setMap3dSlow: (map3dSlow) => commit({ map3dSlow }),
    setMovedNoticeSeen: (movedNoticeSeen) => commit({ movedNoticeSeen }),
    setFirstVisitDismissed: (firstVisitDismissed) => commit({ firstVisitDismissed }),
    setWidth: (k, w) => commit({ widths: { ...get().widths, [k]: clampPanelWidth(k, w) } }),
    setCollapsed: (k, v) => commit({ collapsed: { ...get().collapsed, [k]: v } }),
    setInterestOpen: (complexId, step, open) => commit({ interestOpen: withInterestOpen(get().interestOpen, complexId, step, open) }),
    setFitLegendCollapsed: (fitLegendCollapsed) => commit({ fitLegendCollapsed }),
    setDongTabView: (dongTabView) => commit({ dongTabView }),
    setAutoLayers: (autoLayers) => commit({ autoLayers }),
    setFarPins: (k, v) => commit({ [k]: v }),
    setAgeBadgesAll: (ageBadgesAll) => commit({ ageBadgesAll }),
    resetWidth: (k) => commit({ widths: { ...get().widths, [k]: PANEL_LIMITS[k].def } }),
    reload: () => {
      const p = loadUiPrefs();
      set(p);
      applyFontScale(p.fontScale);
    },
  };
});

/** 앱 시작 때 한 번(main.tsx): 저장된 배율을 <html>에 */
export function initUiPrefs(): void {
  applyFontScale(useUiPrefs.getState().fontScale);
}
