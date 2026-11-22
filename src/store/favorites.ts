/**
 * P14 C-1 즐겨찾기(순수 함수). 상태는 store/analysis.ts `favorites`(persist, 이 브라우저 localStorage에만).
 * 즐겨찾기는 URL·네트워크로 나가지 않는다(지도 조회에는 필지번호만, tests/p14-screens.test.tsx).
 * - 최대 30개. 차면 추가하지 않고 "즐겨찾기는 30개까지예요".
 * - 같은 단지는 평형대가 달라도 하나(key = 'complex:<id>'). 다시 고르면 평형대만 마지막 값으로 바꾼다.
 * - 메모 200자 이내(넘으면 자른다). order = 목록 순서(0부터, 늘 다시 매긴다).
 */
export type FavoriteKind = 'complex' | 'officetel' | 'parcel';
export type Favorite = {
  /** 'complex:<id>' | 'officetel:<id>' | 'parcel:<pnu>' */
  key: string;
  kind: FavoriteKind;
  id: string;
  bjd_code: string;
  /** 고를 때의 평형대(단지·오피스텔) */
  area_band?: string;
  /** ISO */
  added_at: string;
  /** 200자 이내 */
  memo?: string;
  order: number;
};
export type FavoriteInput = { kind: FavoriteKind; id: string; bjd_code: string; area_band?: string };

export const FAVORITES_MAX = 30;
export const FAVORITE_MEMO_MAX = 200;
export const FAVORITES_FULL_MESSAGE = '즐겨찾기는 30개까지예요';

/** 이 앱 단지 id → 즐겨찾기 종류(오피스텔 id는 'OF-'로 시작, scripts/officetel/group.ts) */
export const favoriteKindOf = (complexId: string): 'complex' | 'officetel' => (complexId.startsWith('OF-') ? 'officetel' : 'complex');

export const favoriteKey = (kind: FavoriteKind, id: string) => `${kind}:${id}`;

const renumber = (list: Favorite[]): Favorite[] => list.map((f, i) => (f.order === i ? f : { ...f, order: i }));

export type AddResult = 'added' | 'updated' | 'full';

export function addFavoriteTo(list: readonly Favorite[], input: FavoriteInput, nowIso: string): { list: Favorite[]; result: AddResult } {
  const key = favoriteKey(input.kind, input.id);
  const at = list.findIndex((f) => f.key === key);
  if (at >= 0) {
    const cur = list[at]!;
    const next = [...list];
    const band = input.area_band ?? cur.area_band;
    next[at] = { ...cur, bjd_code: input.bjd_code || cur.bjd_code, ...(band ? { area_band: band } : {}) };
    return { list: renumber(next), result: 'updated' };
  }
  if (list.length >= FAVORITES_MAX) return { list: [...list], result: 'full' };
  const fav: Favorite = {
    key,
    kind: input.kind,
    id: input.id,
    bjd_code: input.bjd_code,
    ...(input.area_band ? { area_band: input.area_band } : {}),
    added_at: nowIso,
    order: list.length,
  };
  return { list: renumber([...list, fav]), result: 'added' };
}

export function removeFavoriteFrom(list: readonly Favorite[], key: string): Favorite[] {
  return renumber(list.filter((f) => f.key !== key));
}

/** P43 C-2 관심에서 뺀 것을 [되돌리기]: 원래 자리(order)·담은 시각·메모 그대로 다시 넣는다(이미 있거나 30개면 그대로) */
export function restoreFavoriteIn(list: readonly Favorite[], fav: Favorite): Favorite[] {
  if (list.some((f) => f.key === fav.key) || list.length >= FAVORITES_MAX) return [...list];
  const sorted = [...list].sort((a, b) => a.order - b.order);
  const at = Math.max(0, Math.min(fav.order, sorted.length));
  sorted.splice(at, 0, fav);
  return renumber(sorted);
}

/**
 * P43 E 대화 준비 카드 "물어봤음" 체크: 관심 단지 key('complex:<id>' 등) → 물어본 질문 id 목록(lib/callScript 질문 id).
 * S16의 callPrep 질문 checked는 "대본에 넣기" 뜻이라 따로 둔다(persist v12). 이 브라우저에만, 요청·링크로 나가지 않는다.
 */
export type InterestAskedMap = Record<string, string[]>;
export const INTEREST_ASKED_MAX_IDS = 50;
export function toggleAskedIn(map: Readonly<InterestAskedMap>, key: string, qid: string): InterestAskedMap {
  const cur = map[key] ?? [];
  const next = cur.includes(qid) ? cur.filter((x) => x !== qid) : [...cur, qid].slice(-INTEREST_ASKED_MAX_IDS);
  const out: InterestAskedMap = { ...map };
  if (next.length) out[key] = next;
  else delete out[key];
  return out;
}
/** persist에서 읽은 값 정리(형식이 맞지 않는 칸은 버린다) */
export function sanitizeInterestAsked(raw: unknown): InterestAskedMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: InterestAskedMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^(complex|officetel|parcel):.+/.test(k) || !Array.isArray(v)) continue;
    const ids = [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 80))].slice(0, INTEREST_ASKED_MAX_IDS);
    if (ids.length) out[k] = ids;
  }
  return out;
}

export type ToggleResult = 'added' | 'removed' | 'full';
export function toggleFavoriteIn(list: readonly Favorite[], input: FavoriteInput, nowIso: string): { list: Favorite[]; result: ToggleResult } {
  const key = favoriteKey(input.kind, input.id);
  if (list.some((f) => f.key === key)) return { list: removeFavoriteFrom(list, key), result: 'removed' };
  const r = addFavoriteTo(list, input, nowIso);
  return { list: r.list, result: r.result === 'full' ? 'full' : 'added' };
}

export function setMemoIn(list: readonly Favorite[], key: string, memo: string): Favorite[] {
  const m = [...memo].slice(0, FAVORITE_MEMO_MAX).join('');
  return list.map((f) => {
    if (f.key !== key) return f;
    const { memo: _old, ...rest } = f;
    void _old;
    return m.trim() ? { ...rest, memo: m } : rest;
  });
}

/** delta −1 = 위로, +1 = 아래로. 끝에서는 그대로 */
export function reorderIn(list: readonly Favorite[], key: string, delta: -1 | 1): Favorite[] {
  const sorted = [...list].sort((a, b) => a.order - b.order);
  const i = sorted.findIndex((f) => f.key === key);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= sorted.length) return renumber(sorted);
  [sorted[i], sorted[j]] = [sorted[j]!, sorted[i]!];
  return renumber(sorted);
}

/** persist에서 읽은 값 정리(형식이 다른 항목은 버린다, 최대 30개) */
export function sanitizeFavorites(raw: unknown): Favorite[] {
  if (!Array.isArray(raw)) return [];
  const out: Favorite[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    const f = (r ?? {}) as Partial<Favorite>;
    if ((f.kind !== 'complex' && f.kind !== 'officetel' && f.kind !== 'parcel') || typeof f.id !== 'string' || typeof f.bjd_code !== 'string') continue;
    const key = favoriteKey(f.kind, f.id);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      key,
      kind: f.kind,
      id: f.id,
      bjd_code: f.bjd_code,
      ...(typeof f.area_band === 'string' ? { area_band: f.area_band } : {}),
      added_at: typeof f.added_at === 'string' ? f.added_at : '',
      ...(typeof f.memo === 'string' && f.memo ? { memo: [...f.memo].slice(0, FAVORITE_MEMO_MAX).join('') } : {}),
      order: typeof f.order === 'number' ? f.order : out.length,
    });
  }
  return renumber(out.sort((a, b) => a.order - b.order).slice(0, FAVORITES_MAX));
}
