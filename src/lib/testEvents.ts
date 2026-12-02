/**
 * A13d-3a 화면 단계 기록 부르는 자리(작은 조각). 화면 파일은 이 파일을 **정적 import하지 않고** 파일마다 한 줄 도우미로 늦게 받는다
 * (정적 import면 첫 화면 묶음의 미리 받기 목록에 이 조각 이름이 늘어 `/`가 커진다 — 지시 "`/` 변화 0").
 * 로그인 흔적이 없으면 여기서 끝나고(기록기·SDK를 받지 않음), 있으면 기록기 묶음(features/testEvents/recorder)을 늦게 받아 넘긴다.
 * 테스터인지는 기록기가 /api/me로 한 번 확인한다(아니면 그 탭에서 끔). 실패해도 화면에는 아무 영향이 없다(오류를 삼킴).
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
