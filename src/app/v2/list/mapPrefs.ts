/**
 * DS10 S5(D532) 지도 설정 저장(이 기기에만 — localStorage `propedia-v2-map-prefs`, 분석 store·링크·서버 밖).
 * 목록 화면(대출 더해 보기 → 돈 구간)과 지도·레이어 패널이 같은 값을 읽도록 작은 외부 저장소 하나.
 */
import { useSyncExternalStore } from 'react';
import { MAP_PREFS_KEY, parseMapPrefs, type MapPrefs } from './listV2Model';

const subs = new Set<() => void>();
let cur: MapPrefs | null = null;

function read(): MapPrefs {
  if (cur) return cur;
  let raw: string | null;
  try {
    raw = localStorage.getItem(MAP_PREFS_KEY);
  } catch {
    raw = null;
  }
  cur = parseMapPrefs(raw);
  return cur;
}

export function setMapPrefs(p: Partial<MapPrefs>): void {
  cur = { ...read(), ...p };
  try {
    localStorage.setItem(MAP_PREFS_KEY, JSON.stringify(cur));
  } catch {
    /* 저장 못 해도 화면 값은 바뀐다 */
  }
  for (const f of subs) f();
}

/** 시험용: 기억한 값을 비운다(다음 읽기에서 localStorage를 다시 읽음) */
export function resetMapPrefsCache(): void {
  cur = null;
}

export function useMapPrefs(): [MapPrefs, (p: Partial<MapPrefs>) => void] {
  const v = useSyncExternalStore(
    (f) => (subs.add(f), () => void subs.delete(f)),
    read,
    read,
  );
  return [v, setMapPrefs];
}
