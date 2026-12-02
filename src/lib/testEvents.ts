/**
 * A13d-3a 화면 단계 기록 부르는 자리(작은 조각) — 화면 코드는 `testEvent('list_open')`만 부른다.
 * 로그인 흔적이 없으면 아무것도 하지 않고, 있으면 기록기 묶음(features/testEvents/recorder)을 늦게 받아 넘긴다.
 * 테스터인지는 기록기가 /api/me로 한 번 확인한다(아니면 그 탭에서 끔). 실패해도 화면에는 아무 영향이 없다(오류를 삼킴).
 * 첫 화면 묶음에서는 부르지 않는다(늦게 받는 화면 묶음에서만 — `/` 크기 변화 0).
 */
import type { TestEventName } from '../shared/testEvents';
import { hasLoginTrace } from './loginTrace';

export function testEvent(name: TestEventName): void {
  try {
    if (typeof window === 'undefined' || !hasLoginTrace()) return;
    const route = window.location.pathname;
    void import('../features/testEvents/recorder').then((m) => m.record(name, route)).catch(() => {});
  } catch {
    /* 기록 실패는 화면에 영향 없음 */
  }
}
