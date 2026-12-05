/**
 * DS13 H3 홈 단지 이름 검색(순수 — 검색창에 처음 포커스할 때 자료와 함께 늦게 받는다, D608).
 * 띄어쓰기 무시 · 초성 검색(ㅇㅁ → 은마) · 글자와 초성 섞기(은ㅁ). 앞에서 맞는 이름 먼저 → 이름순, 최대 8개. 검색어는 어디에도 남기지 않는다.
 * (목록 화면 검색 listV2Model.searchRows는 그대로 — /list 묶음에 코드를 더하지 않으려고 따로 둔다)
 */
export const HOME_SEARCH_MAX = 8;

const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'] as const;
const CHO_SET = new Set<string>(CHO);
const SYL_START = 0xac00;
const SYL_END = 0xd7a3;

/** 한 글자의 초성(한글 음절이 아니면 그 글자 그대로) */
export function choOf(ch: string): string {
  const c = ch.charCodeAt(0);
  if (c < SYL_START || c > SYL_END) return ch;
  return CHO[Math.floor((c - SYL_START) / 588)]!;
}

/** 띄어쓰기를 빼고 소문자로 */
export const normSearch = (s: string): string => s.replace(/\s+/g, '').toLowerCase();

/** 이름 안에서 검색어가 처음 맞는 자리(없으면 -1). 검색어의 자음 하나(ㄱ~ㅎ)는 그 자리 글자의 초성과 맞으면 됨 */
export function matchAt(name: string, query: string): number {
  const n = [...normSearch(name)];
  const q = [...normSearch(query)];
  if (q.length === 0 || q.length > n.length) return -1;
  outer: for (let i = 0; i + q.length <= n.length; i++) {
    for (let j = 0; j < q.length; j++) {
      const a = n[i + j]!;
      const b = q[j]!;
      if (a === b) continue;
      if (CHO_SET.has(b) && choOf(a) === b) continue;
      continue outer;
    }
    return i;
  }
  return -1;
}

export interface HomeSearchRow {
  cx_id: string;
  url_id: string;
  name: string;
  aliases: readonly string[];
  dong_name: string;
  type: 'apt' | 'officetel' | string;
  retired?: boolean;
}

export function searchHome<R extends HomeSearchRow>(query: string, rows: Iterable<R>, max = HOME_SEARCH_MAX): R[] {
  if (!normSearch(query)) return [];
  const hits: { r: R; at: number }[] = [];
  for (const r of rows) {
    if (r.retired) continue;
    const ats = [r.name, ...r.aliases].map((n) => matchAt(n, query)).filter((i) => i >= 0);
    if (ats.length) hits.push({ r, at: Math.min(...ats) });
  }
  return hits
    .sort((a, b) => a.at - b.at || a.r.name.localeCompare(b.r.name, 'ko'))
    .slice(0, max)
    .map((h) => h.r);
}
