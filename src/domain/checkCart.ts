/**
 * A05-2 J 확인 담기(최대 5곳, 기기 안에만 — 서버·주소·로그로 보내지 않음). 순수 함수(store/analysis가 v18 `checkCart`로 저장).
 * 돈 값은 담지 않는다(단지 id·이름·평형대·담은 시각만 — tests/privacy/no-raw-money).
 */
export const CHECK_CART_MAX = 5;

export interface CheckCartItem {
  cx_id: string;
  url_id: string;
  name: string;
  /** 확인할 평형대(리스트 평형대 코드 — 담을 때 맞는 평형대 첫 번째, 담긴 목록에서 바꿈) */
  areas: string[];
  added_at: string;
}

export type AddResult = { ok: true; cart: CheckCartItem[] } | { ok: false; reason: 'full' | 'already' };

export function addToCart(cart: readonly CheckCartItem[], item: Omit<CheckCartItem, 'added_at'>, at: string): AddResult {
  if (cart.some((x) => x.cx_id === item.cx_id)) return { ok: false, reason: 'already' };
  if (cart.length >= CHECK_CART_MAX) return { ok: false, reason: 'full' };
  return { ok: true, cart: [...cart, { ...item, areas: [...item.areas], added_at: at }] };
}

export const removeFromCart = (cart: readonly CheckCartItem[], cxId: string): CheckCartItem[] => cart.filter((x) => x.cx_id !== cxId);

export const setCartArea = (cart: readonly CheckCartItem[], cxId: string, area: string): CheckCartItem[] =>
  cart.map((x) => (x.cx_id === cxId ? { ...x, areas: [area] } : x));

const str = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;

/** 저장값 정리: 형식이 맞는 줄만, 같은 단지는 한 번, 최대 5곳(틀린 줄은 조용히 버림) */
export function sanitizeCheckCart(raw: unknown): CheckCartItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CheckCartItem[] = [];
  for (const x of raw) {
    if (!x || typeof x !== 'object') continue;
    const r = x as Record<string, unknown>;
    if (!str(r.cx_id) || !str(r.url_id) || !str(r.name) || !str(r.added_at, 40)) continue;
    const areas = Array.isArray(r.areas) ? r.areas.filter((a): a is string => str(a, 8)) : [];
    if (out.some((y) => y.cx_id === r.cx_id)) continue;
    out.push({ cx_id: r.cx_id, url_id: r.url_id, name: r.name, areas, added_at: r.added_at });
    if (out.length >= CHECK_CART_MAX) break;
  }
  return out;
}

/** v17 → v18: 없으면 빈 목록, v18 이상은 형식만 정리 */
export function migrateCheckCartV18(state: Record<string, unknown>, version: number): CheckCartItem[] {
  return version < 18 ? [] : sanitizeCheckCart(state.checkCart);
}
