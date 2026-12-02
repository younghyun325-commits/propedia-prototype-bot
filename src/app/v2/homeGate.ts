/**
 * DS3-1 첫 방문·재방문 갈림(D389). 확인된 조건이 하나라도 있으면 `/`에서 `/list`로(replace). 돈 칸(현금·연소득·팔 집 구간)은 보지 않는다.
 * `/?home=1`(로고·뒤로 가기)이면 갈리지 않고 홈을 보여 준다. 순수 함수 — 판정은 새 홈 묶음 안에서(첫 화면 묶음 크기 그대로 — D399).
 */
import { bandGroupOf, type IntakeFields, type IntakeKey } from '../../domain/intakeProfile';
import { HOME_HREF } from '../../ui/navItems';

export const HOME_FORCE_QUERY = 'home';
/** 로고·홈 탭 주소와 같은 값(src/ui/navItems HOME_HREF) */
export const HOME_FORCE_PATH = HOME_HREF;

export function hasConfirmedNonMoney(fields: IntakeFields): boolean {
  return (Object.entries(fields) as [IntakeKey, IntakeFields[IntakeKey]][]).some(
    ([k, f]) => !!f && f.confirmed === true && f.value !== null && f.value !== undefined && bandGroupOf(k) === null,
  );
}

export function homeRedirectTarget(fields: IntakeFields, search: string): string | null {
  if (new URLSearchParams(search).get(HOME_FORCE_QUERY) === '1') return null;
  return hasConfirmedNonMoney(fields) ? '/list' : null;
}
