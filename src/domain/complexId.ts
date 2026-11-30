/**
 * A03 D282 단지 id — 지금 id(`kapt:…`·`aptseq:…`·`OF-…`)를 그대로 정식 id(cx_id)로 쓴다. 한 번 정한 id는 바꾸지 않는다.
 *
 * 주소(`/complex/:cxId`)에는 `:`가 들어가지 않게 주소용 id(url_id)를 쓴다:
 *   `kapt:A13579`   ↔ `kapt-A13579`
 *   `aptseq:11680-1` ↔ `aptseq-11680-1`
 *   `OF-…`          ↔ 그대로(콜론 없음)
 * 두 함수는 모든 단지에서 1:1로 되돌아온다(tests/complexes/complex-id.test.ts). 브라우저·서버(MCP) 공용 — 순수 함수만.
 */

/** 콜론이 들어 있는 정식 id 앞부분 → 주소용 앞부분 */
const PREFIXES = [
  ['kapt:', 'kapt-'],
  ['aptseq:', 'aptseq-'],
] as const;

/** 정식 id → 주소용 id. 모르는 모양이면 그대로(콜론이 남으면 주소에 쓸 수 없으므로 null) */
export function toUrlId(cxId: string): string | null {
  for (const [from, to] of PREFIXES) if (cxId.startsWith(from)) return `${to}${cxId.slice(from.length)}`;
  return cxId.includes(':') || cxId.includes('/') || cxId === '' ? null : cxId;
}

/** 주소용 id → 정식 id. 주소에 정식 id(콜론 포함)가 그대로 들어와도 받는다 */
export function fromUrlId(urlId: string): string {
  const s = decodeURIComponentSafe(urlId);
  if (s.includes(':')) return s;
  for (const [from, to] of PREFIXES) if (s.startsWith(to)) return `${from}${s.slice(to.length)}`;
  return s;
}

function decodeURIComponentSafe(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** 옛 id → 새 id 표(public/data/gangnam/complex-id-aliases.json). id가 바뀌어야 했던 단지만 */
export interface ComplexIdAliasesFile {
  version: 1;
  note: string;
  aliases: Record<string, string>;
}

/** 옛 id로 들어와도 찾아지게: 별칭을 따라간다(겹친 별칭은 최대 10번까지, 고리면 멈춤) */
export function resolveComplexId(id: string, aliases: Readonly<Record<string, string>> | null | undefined): string {
  let cur = id;
  for (let i = 0; i < 10 && aliases && Object.prototype.hasOwnProperty.call(aliases, cur); i++) {
    const next = aliases[cur]!;
    if (next === cur) break;
    cur = next;
  }
  return cur;
}
