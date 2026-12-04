/**
 * DS12-A A6(D588) 시작 팝업 묶음을 받을지(셸 묶음이 읽는 아주 작은 부분 — 규칙·기록은 startPopupRule, 팝업 묶음 안).
 * 로그인 흔적은 SDK를 받지 않고 저장소 키 이름만 본다. 실제 로그인 여부는 팝업 묶음이 세션으로 다시 봄.
 */
import { reviewRole } from '../../lib/reviewSession';

/** 주소에 `nopopup=1`이 있는지(검사용) */
export const noPopupParam = (search: string): boolean => new URLSearchParams(search).get('nopopup') === '1';

export function hasSessionHint(): boolean {
  if (reviewRole()) return true;
  try {
    const ls = globalThis.localStorage;
    if (!ls) return false;
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) return true;
    }
  } catch {
    /* 저장소를 못 읽으면 안 띄움 */
  }
  return false;
}
