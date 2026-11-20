// @vitest-environment jsdom
/**
 * P28 화면 설정 store(src/store/uiPrefs.ts, localStorage propedia-ui): 글자 배율·패널 너비·접힘의 저장과 복원,
 * 깨진 값이면 기본값(칸마다), 분석 store(propedia-analysis-v1)와 키가 다르다.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  PANEL_LIMITS,
  UI_PREFS_KEY,
  defaultUiPrefs,
  loadUiPrefs,
  parseUiPrefs,
  useUiPrefs,
} from '../src/store/uiPrefs';
import { ANALYSIS_STORAGE_KEY } from '../src/store/analysis';

beforeEach(() => {
  localStorage.clear();
  useUiPrefs.getState().reload();
  document.documentElement.style.removeProperty('--font-scale');
});

describe('P28 uiPrefs', () => {
  it('기본값 = 지금 너비, 배율 1, 접힘 없음', () => {
    const d = defaultUiPrefs();
    expect(d.fontScale).toBe(1);
    expect(d.widths).toEqual({ mapLeft: 320, mapRight: 400, appLeft: 272, appRight: 380 });
    expect(Object.values(d.collapsed).every((v) => v === false)).toBe(true);
    expect(UI_PREFS_KEY).not.toBe(ANALYSIS_STORAGE_KEY);
  });

  it('배율·너비·접힘을 저장하고 다시 읽는다', () => {
    const s = useUiPrefs.getState();
    s.setFontScale(1.25);
    s.setWidth('mapLeft', 400);
    s.setWidth('appRight', 500);
    s.setCollapsed('mapRight', true);
    expect(document.documentElement.style.getPropertyValue('--font-scale')).toBe('1.25');
    const saved = JSON.parse(localStorage.getItem(UI_PREFS_KEY)!);
    expect(saved).toMatchObject({ fontScale: 1.25, widths: { mapLeft: 400, appRight: 500 }, collapsed: { mapRight: true } });
    // 새로 연 것처럼 다시 읽기
    useUiPrefs.setState(defaultUiPrefs());
    useUiPrefs.getState().reload();
    const r = useUiPrefs.getState();
    expect(r.fontScale).toBe(1.25);
    expect(r.widths.mapLeft).toBe(400);
    expect(r.widths.appRight).toBe(500);
    expect(r.collapsed.mapRight).toBe(true);
    expect(document.documentElement.style.getPropertyValue('--font-scale')).toBe('1.25');
  });

  it('너비는 최소·최대로 자르고 기본값으로 되돌릴 수 있다', () => {
    const s = useUiPrefs.getState();
    s.setWidth('mapLeft', 10);
    expect(useUiPrefs.getState().widths.mapLeft).toBe(PANEL_LIMITS.mapLeft.min);
    s.setWidth('mapRight', 9999);
    expect(useUiPrefs.getState().widths.mapRight).toBe(PANEL_LIMITS.mapRight.max);
    s.resetWidth('mapRight');
    expect(useUiPrefs.getState().widths.mapRight).toBe(400);
  });

  it('깨진 JSON이면 기본값', () => {
    localStorage.setItem(UI_PREFS_KEY, '{not json');
    expect(loadUiPrefs()).toEqual(defaultUiPrefs());
  });

  it('형식이 틀린 칸만 기본값(나머지는 살림)', () => {
    const p = parseUiPrefs({
      fontScale: 3,
      widths: { mapLeft: 'wide', mapRight: 500, appLeft: Infinity, appRight: 2000 },
      collapsed: { mapRight: 'yes', appLeft: true },
      extra: 1,
    });
    expect(p.fontScale).toBe(1);
    expect(p.widths).toEqual({ mapLeft: 320, mapRight: 500, appLeft: 272, appRight: 640 });
    expect(p.collapsed).toMatchObject({ mapRight: false, appLeft: true });
    expect(parseUiPrefs(null)).toEqual(defaultUiPrefs());
    expect(parseUiPrefs([1, 2])).toEqual(defaultUiPrefs());
    expect(parseUiPrefs({ fontScale: 1.125 }).fontScale).toBe(1.125);
  });
});
