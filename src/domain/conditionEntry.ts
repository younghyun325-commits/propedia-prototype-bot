/**
 * P42d B-1 AI가 보낸 조건 항목 하나의 검사(한 곳). 붙여넣기(domain/aiAnswer)·조건 링크 v2 읽기(domain/conditionLink)·
 * MCP build_condition_link·send_conditions(src/mcp/tools fieldsToEntries)가 모두 이 파일의 함수를 쓴다. 브라우저 전용 코드 없음(서버도 씀).
 *
 * - 항목 칸: value(필수) · basis "said"(직접 말함) | "inferred"(맥락에서 추론) · why(추론 근거 한 줄, 60자 이하 — 넘으면 잘라 "…").
 * - 옛 형식: said: true → said, said: false 또는 없음 → inferred. basis와 said가 둘 다 있고 서로 다르면 inferred(사용자가 말한 것처럼 보이지 않게, D81).
 * - 저장 출처: said → said(내가 말함), inferred → llm(AI가 추론).
 * - why: 금지어가 있거나 개인정보로 보이는 꼴(전화번호·이메일·주민등록번호)이면 why만 버리고 값은 받는다.
 * - 돈·대출 칸은 basis와 상관없이 버린다(원칙 1, D67 — isLinkableKey).
 */
import { conditionDef } from './conditionForm';
import { formToProfileValueDetailed, isLinkableKey, type DongResolver, type DropReason, type LinkEntry } from './conditionLink';
import { cleanWhy } from './conditionWhy';
import { currentPrefKey, strongerPrefEntry } from './legacyPrefs';

/** P47 D121 받은 항목을 넣는다: 선호 조건은 같은 키(옛 id 둘이 한 키로 모임)에 더 강한 쪽 */
export function putEntry(entries: Record<string, LinkEntry>, key: string, entry: LinkEntry): void {
  entries[key] = key.startsWith('pref.') ? strongerPrefEntry(entries[key], entry) : entry;
}

export { WHY_MAX, WHY_ELLIPSIS, cleanWhy, looksLikePii } from './conditionWhy';

export type Basis = 'said' | 'inferred';

/** basis·옛 said → said | inferred(둘이 다르면 inferred) */
export function basisOf(raw: { basis?: unknown; said?: unknown }): Basis {
  const fromBasis: Basis | null = raw.basis === 'said' ? 'said' : raw.basis === 'inferred' ? 'inferred' : null;
  const fromSaid: Basis | null = raw.said === true ? 'said' : raw.said === false ? 'inferred' : null;
  if (fromBasis && fromSaid && fromBasis !== fromSaid) return 'inferred';
  return fromBasis ?? fromSaid ?? 'inferred';
}

/** basis → 저장 출처 */
export const sourceOfBasis = (b: Basis): 'said' | 'llm' => (b === 'said' ? 'said' : 'llm');

export interface AcceptOut {
  /** P47 D121 받은 키(옛 선호 id는 지금 키로 옮김) — 부르는 쪽은 이 키로 넣는다 */
  key: string;
  /** 받은 항목(비워 둔 칸·버린 칸은 없음) */
  entry: LinkEntry | null;
  /** 버린 까닭(한 항목에서 둘 나올 수 있음: 강남구 밖 동 + 나머지 받음) */
  dropped: DropReason[];
}

/** AI가 보낸 항목 하나({value, basis?, said?, why?} 또는 값만) → 링크 항목. 붙여넣기·MCP 공통 */
export function acceptAiField(rawKey: string, raw: unknown, opts: { dongCode?: DongResolver } = {}): AcceptOut {
  // P47 D121: 옛 선호 id(역세권 5분·10분)도 거부하지 않고 '역 가까움'으로 받는다
  const key = currentPrefKey(rawKey);
  if (!conditionDef(key)) return { key, entry: null, dropped: ['unknown_key'] };
  if (!isLinkableKey(key)) return { key, entry: null, dropped: ['not_allowed'] };
  const f =
    raw && typeof raw === 'object' && !Array.isArray(raw) && 'value' in (raw as object)
      ? (raw as { value: unknown; said?: unknown; basis?: unknown; why?: unknown })
      : { value: raw };
  // 비워 둔 칸(값 없음)은 넣지 않는다(버림 목록에도 넣지 않음)
  if (f.value === null || f.value === undefined || f.value === '') return { key, entry: null, dropped: [] };
  const v = formToProfileValueDetailed(key, f.value, opts);
  const dropped: DropReason[] = v.outside.length ? ['outside_gangnam'] : [];
  if (!v.ok) {
    if (v.reason !== 'outside_gangnam') dropped.push(v.reason);
    return { key, entry: null, dropped };
  }
  const s = sourceOfBasis(basisOf(f));
  const why = cleanWhy(f.why);
  return { key, entry: why ? { value: v.value, s, why } : { value: v.value, s }, dropped };
}
