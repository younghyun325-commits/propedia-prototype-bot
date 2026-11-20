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

export interface UiPrefs {
  fontScale: FontScale;
  mapColorMode: MapColorMode;
  /** P29 C-3 "쉬운 설명 항상 보기"(기본 끔): 켜면 <Term inline> 자리에서 한 줄 설명을 용어 밑에 */
  termInline: boolean;
  widths: Record<PanelKey, number>;
  collapsed: Record<PanelKey, boolean>;
}

export const PANEL_KEYS = Object.keys(PANEL_LIMITS) as PanelKey[];

export function defaultUiPrefs(): UiPrefs {
  const widths = {} as Record<PanelKey, number>;
  const collapsed = {} as Record<PanelKey, boolean>;
  for (const k of PANEL_KEYS) {
    widths[k] = PANEL_LIMITS[k].def;
    collapsed[k] = false;
  }
  return { fontScale: 1, mapColorMode: 'fit', termInline: false, widths, collapsed };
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
  const w = isRecord(raw.widths) ? raw.widths : {};
  const c = isRecord(raw.collapsed) ? raw.collapsed : {};
  for (const k of PANEL_KEYS) {
    const v = w[k];
    if (typeof v === 'number' && Number.isFinite(v)) out.widths[k] = clampPanelWidth(k, v);
    if (typeof c[k] === 'boolean') out.collapsed[k] = c[k] as boolean;
  }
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
  setWidth: (k: PanelKey, w: number) => void;
  setCollapsed: (k: PanelKey, v: boolean) => void;
  resetWidth: (k: PanelKey) => void;
  /** 테스트·다른 탭: 저장소에서 다시 읽기 */
  reload: () => void;
}

const pick = (s: UiPrefsState): UiPrefs => ({ fontScale: s.fontScale, mapColorMode: s.mapColorMode, termInline: s.termInline, widths: s.widths, collapsed: s.collapsed });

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
    setWidth: (k, w) => commit({ widths: { ...get().widths, [k]: clampPanelWidth(k, w) } }),
    setCollapsed: (k, v) => commit({ collapsed: { ...get().collapsed, [k]: v } }),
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
