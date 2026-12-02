/**
 * DS3 데스크톱(≥ 1024px, src/ui/tokens.ts BREAKPOINT_DESKTOP)인지. 화면 폭이 바뀌면 다시 그린다(matchMedia).
 * 글 검사(copy:budget)는 폭마다 같은 화면을 그려야 해서 viewport로 고정할 수 있다. matchMedia가 없으면(시험 환경) 모바일.
 */
import { useSyncExternalStore } from 'react';
import { BREAKPOINT_DESKTOP } from '../../ui/tokens';

export type ViewportOverride = 'mobile' | 'desktop';
const QUERY = `(min-width: ${BREAKPOINT_DESKTOP}px)`;

const mql = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null);
function subscribe(cb: () => void) {
  const m = mql();
  if (!m || typeof m.addEventListener !== 'function') return () => {};
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
}
const snapshot = () => mql()?.matches ?? false;

export function useIsDesktop(override?: ViewportOverride): boolean {
  const live = useSyncExternalStore(subscribe, snapshot, () => false);
  return override ? override === 'desktop' : live;
}
