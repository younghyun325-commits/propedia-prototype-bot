/**
 * P54 단지 카드 "나에게 중요한 것"(D172·D180~D184). 순수 함수 — 앱 단지 카드와 MCP get_complex(purpose_view)가 같이 쓴다.
 *
 * - **판정을 바꾸지 않는다**(D171·D180): 신호등 판정(classifyAll)과 그 결과를 옮긴 좋은 점·아쉬운 점 줄(prosConsRules)을 읽기만 한다.
 *   기존 "규제" 판정 줄(key 'regulation')은 판정용으로 그대로 두고, 카드 설명용 규칙 7개로 나눠 보인다.
 * - 규칙이 이 단지에 **해당하는지**만 정한다(사실). 해당하지 않는 규칙은 목적 순서가 있어도 건너뛴다.
 *   · reg_land_permit: 신호등 규제 줄(P30 regulationImpact, 토지거래허가)이 "알아 둘 규칙"을 만들던 경우와 같음(prosConsOf rules)
 *   · reg_adjusted_area·reg_speculation_area: regulations.json에 그 규제가 있고 강남구가 대상(gangnamIncluded)
 *   · reg_redevelopment: 단지 대표점이 계획 사업 구역 안(planOutlook inside — "계획대로 되면"과 같은 함수)
 *   · reg_member_transfer: 투기과열지구 **와** 정비사업이 둘 다 해당
 *   · loan_limit·tax_acquisition_count: 늘
 *   · 가격·평형대·선호 조건: 좋은 점·아쉬운 점 줄이 있을 때(사용자가 고른 조건)
 * - 순서는 persona-rules.json order(목적별, D181). 목적이 unset이면 기존 "알아 둘 규칙"처럼 규제·대출·세금 규칙만, 정해진 순서(UNSET_ORDER), 문장 없음.
 * - 한 줄 요약은 정해진 문장 틀만(D184, summaryTemplateOf).
 */
import type { FitResult } from '../engine/fit';
import type { PersonaRule, PersonaRulesFile, PersonaSource } from '../data/personaRules';
import type { Purpose } from './purpose';
import type { UseKind } from '../store/analysis';
import type { RegulationsFile } from '../data/regulations';
import { insideProjectOf, type PlanOutlookItem } from './planOutlook';
import type { DongNotice } from './dongNotices';
import { pickVariant, type AnswerFacts } from './purposeAnswers';
import { sourceDomainOk } from '../data/personaRules';
import { PROS_CONS_RULE_IDS, type ProsCons, type ProsConsLine } from './prosConsRules';
import { PURPOSE_VIEW_COPY as C, PURPOSE_VIEW_NOTE, SUMMARY_TEMPLATE_TEXT, summarySecond } from '../lib/purposeViewCopy';

export type RuleCategory = '규제' | '정비' | '대출' | '세금' | '조건';

/** D180 규제 규칙 쪼개기 + 대출·세금(2-1 표). 지금 자료에 모두 있다 */
export const SPLIT_RULE_IDS = [
  'reg_land_permit',
  'reg_adjusted_area',
  'reg_speculation_area',
  'reg_redevelopment',
  'reg_member_transfer',
  // P56 D192 동 단위 고시(규제 규칙 맨 뒤)
  'reg_dong_notice',
  'loan_limit',
  'tax_acquisition_count',
] as const;
export type SplitRuleId = (typeof SPLIT_RULE_IDS)[number];

/** persona-rules.yaml id 전부 = 기존 규칙 ID 12개(판정용 'regulation' 포함) + 새 규칙 7개 */
export const PERSONA_RULE_IDS: readonly string[] = [...PROS_CONS_RULE_IDS, ...SPLIT_RULE_IDS];

export const SPLIT_RULE_META: Readonly<Record<SplitRuleId, { name: string; category: RuleCategory; glossaryId: string | null }>> = {
  reg_land_permit: { name: '토지거래허가구역', category: '규제', glossaryId: 'land-permit-zone' },
  reg_adjusted_area: { name: '조정대상지역', category: '규제', glossaryId: 'adjusted-area' },
  reg_speculation_area: { name: '투기과열지구', category: '규제', glossaryId: 'speculation-zone' },
  reg_redevelopment: { name: '정비사업 진행 중', category: '정비', glossaryId: 'maintenance-zone' },
  reg_member_transfer: { name: '조합원 지위 양도 제한', category: '정비', glossaryId: 'reconstruction' },
  reg_dong_notice: { name: '이 동에 걸린 고시', category: '규제', glossaryId: 'gosi' },
  loan_limit: { name: '대출 한도 규칙', category: '대출', glossaryId: 'ltv' },
  tax_acquisition_count: { name: '집 수에 따른 취득세', category: '세금', glossaryId: 'acquisition-tax' },
};

/** 목적 unset: 기존 "알아 둘 규칙"(토지거래허가 하나) 다음에 나머지를 표 순서대로 */
export const UNSET_ORDER: readonly SplitRuleId[] = SPLIT_RULE_IDS;

const isSplit = (id: string): id is SplitRuleId => (SPLIT_RULE_IDS as readonly string[]).includes(id);

/** 규칙 하나의 이름(가격·평형대·선호 조건은 줄 키로) */
export function ruleName(id: string, prefLabel: (prefId: string) => string): string {
  if (isSplit(id)) return SPLIT_RULE_META[id].name;
  if (id === 'price') return '가격';
  if (id === 'band') return '평형대';
  if (id.startsWith('pref.')) return prefLabel(id.slice('pref.'.length));
  return id;
}

/** 단지 사실 중 "나에게 중요한 것"이 쓰는 것(신호등 밖 자료) */
export interface PurposeFacts {
  /** regulations.json의 조정대상지역·투기과열지구가 강남구를 대상으로 하는가 */
  areaRegs: { adjusted: boolean; speculation: boolean };
  /** 단지가 구역 안에 있는 계획 사업(planOutlook inside) — 없으면 null */
  redevelopment: { name: string; stage: string | null } | null;
  /** P56 D192 단지 법정동에 걸린 동 단위 고시(domain/dongNotices). 없거나 빈 목록이면 규칙 없음 */
  dongNotices?: readonly DongNotice[];
}

/** regulations.json → 조정대상지역·투기과열지구가 강남구를 대상으로 하는가(자료에 없으면 false — 만들지 않음) */
export function areaRegsOf(file: Pick<RegulationsFile, 'regulations'> | null | undefined): PurposeFacts['areaRegs'] {
  const inGangnam = (id: string) => (file?.regulations ?? []).some((r) => r.id === id && r.scope.gangnamIncluded);
  return { adjusted: inGangnam('adjusted-area'), speculation: inGangnam('overheated-district') };
}

/** "계획대로 되면" 목록(planOutlook) → 단지가 구역 안에 있는 첫 사업. P55부터 planOutlook.ts에 있고(유형 칩 판정 자료도 같은 함수) 여기서 다시 내보낸다 */
export const redevelopmentOf: (items: readonly PlanOutlookItem[]) => PurposeFacts['redevelopment'] = insideProjectOf;

export interface PurposeRuleItem {
  id: string;
  name: string;
  category: RuleCategory;
  glossaryId: string | null;
  /** 이 단지 사실 줄(좋은 점·아쉬운 점·알아 둘 규칙 줄 그대로) — 규제 화면 링크·확인 전 배지 포함 */
  line: ProsConsLine | null;
  /** 이 단지 사실 한 줄(정비 사업 이름·단계) */
  note: string | null;
  /** "내 조건에서는 →"(목적이 있을 때만, 비어 있으면 null). P56 답에 맞는 my_case_variants가 있으면 그 문장 */
  myCase: string | null;
  /** P56 3-1 답에 따라 바뀐 문장인가("내 답 반영" 표시) */
  variantApplied: boolean;
  verified: boolean;
  sources: PersonaSource[];
}

/** 이 단지에 해당하는 규칙 → 사실 줄 */
/** 해당하는 규칙 하나의 이 단지 사실(줄·한 줄 메모·동 고시 원문 링크) */
export interface ApplicableRule {
  line: ProsConsLine | null;
  note: string | null;
  /** P56 동 단위 고시 — 근거 링크를 그 고시의 저장소 원문 링크로 */
  links?: readonly DongNotice[];
}

export function applicableRules(pc: ProsCons, facts: PurposeFacts): Map<string, ApplicableRule> {
  const out = new Map<string, ApplicableRule>();
  for (const l of [...pc.good, ...pc.short]) if (!out.has(l.key)) out.set(l.key, { line: l, note: null });
  const reg = pc.rules.find((l) => l.key === 'regulation') ?? null;
  if (reg) out.set('reg_land_permit', { line: reg, note: null });
  if (facts.areaRegs.adjusted) out.set('reg_adjusted_area', { line: null, note: null });
  if (facts.areaRegs.speculation) out.set('reg_speculation_area', { line: null, note: null });
  if (facts.redevelopment) out.set('reg_redevelopment', { line: null, note: C.redevelopmentNote(facts.redevelopment.name, facts.redevelopment.stage) });
  if (facts.areaRegs.speculation && facts.redevelopment) out.set('reg_member_transfer', { line: null, note: null });
  const dn = facts.dongNotices ?? [];
  if (dn.length) out.set('reg_dong_notice', { line: null, note: C.dongNoticeNote(dn.map((d) => d.title)), links: dn });
  out.set('loan_limit', { line: null, note: null });
  out.set('tax_acquisition_count', { line: null, note: null });
  return out;
}

const ruleById = (file: PersonaRulesFile | null | undefined): Map<string, PersonaRule> => new Map((file?.rules ?? []).map((r) => [r.id, r]));

/**
 * 목적 순서로 늘어선 해당 규칙. 목적이 있으면 persona-rules order(없는 규칙은 보이지 않음 — 판정용 'regulation'),
 * unset이면 UNSET_ORDER의 규제·대출·세금 규칙만(가격·평형·선호는 좋은 점·아쉬운 점에 이미 있음), 문장 없음.
 */
export function orderedRules(
  purpose: Purpose,
  applicable: ReadonlyMap<string, ApplicableRule>,
  file: PersonaRulesFile | null | undefined,
  prefLabel: (prefId: string) => string,
  answers?: AnswerFacts,
): PurposeRuleItem[] {
  const byId = ruleById(file);
  const item = (id: string, withCase: boolean): PurposeRuleItem => {
    const r = byId.get(id);
    const a = applicable.get(id)!;
    const meta = isSplit(id) ? SPLIT_RULE_META[id] : { category: '조건' as const, glossaryId: null };
    const base = withCase && purpose !== 'unset' ? (r?.my_case[purpose] ?? null) : null;
    // P56 3-1 그 목적의 답에 맞는 첫 variant(없으면 기본 문장)
    const v = withCase && purpose !== 'unset' ? pickVariant(r?.my_case_variants?.[purpose], answers) : null;
    const mc = v ? v.text : base;
    return {
      id,
      name: ruleName(id, prefLabel),
      category: meta.category,
      glossaryId: meta.glossaryId,
      line: a.line,
      note: a.note,
      myCase: mc && mc.trim() ? mc : null,
      variantApplied: !!v,
      verified: r?.verified ?? false,
      // P56 D192 동 단위 고시는 **그 동 고시의 저장소 원문 링크(허용 도메인만)만** — 없으면 근거 준비 중.
      // (P57 보충: persona-rules 출처로 떨어지면 다른 동 고시(압구정 D5)를 가리켜서 빼다)
      sources: a.links
        ? a.links.flatMap((d): PersonaSource[] => (d.url && sourceDomainOk(d.url) ? [{ url: d.url, title: d.title, found_on: null }] : []))
        : [...(r?.sources ?? [])],
    };
  };
  if (purpose === 'unset') return UNSET_ORDER.filter((id) => applicable.has(id)).map((id) => item(id, false));
  return [...applicable.keys()]
    .map((id) => ({ id, n: byId.get(id)?.order[purpose] }))
    .filter((x): x is { id: string; n: number } => typeof x.n === 'number')
    .sort((a, b) => a.n - b.n)
    .map((x) => item(x.id, true));
}

export type SummaryTemplateId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export interface PurposeSummary {
  id: SummaryTemplateId;
  text: string;
  /** 이 요약에 쓰인 규칙 id */
  ruleIds: string[];
  /** 쓰인 규칙 중 확인 전이 있음('확인 전' 배지) */
  unverified: boolean;
  /** P56 D191 2문장째(틀 1·7만): "{그 목적의 1순위 해당 규칙 이름}도 확인할 점이에요." — 가격 자신은 건너뜀, 해당 규칙이 없으면 null */
  second: string | null;
}

/** P56 D191 틀 1(가격 빨강)·7(노랑)에 붙는 2문장째의 규칙: 목적 순서로 해당하는 첫 규칙(가격 제외) */
export function secondRuleOf(items: readonly PurposeRuleItem[]): PurposeRuleItem | null {
  return items.find((i) => i.id !== 'price') ?? null;
}

/** P54 3-2 한 줄 요약(D184): 위에서부터 처음 맞는 줄. 목적 unset이거나 맞는 줄이 없으면(9번) null */
export function summaryTemplateOf(purpose: Purpose, result: FitResult | null | undefined, items: readonly PurposeRuleItem[], use: UseKind): PurposeSummary | null {
  if (purpose === 'unset' || !result) return null;
  const has = (id: string) => items.some((i) => i.id === id);
  const priceFail = result.items.some((i) => i.key === 'price' && i.verdict === 'fail');
  const regIds = items.filter((i) => i.category === '규제' || i.category === '정비').map((i) => i.id);
  const pick = (): { id: SummaryTemplateId; ruleIds: string[] } | null => {
    if (result.status === 'red' && priceFail) return { id: 1, ruleIds: ['price'] };
    if (purpose === 'remote_investor' && has('reg_land_permit') && (use === 'jeonse' || use === 'wolse')) return { id: 2, ruleIds: ['reg_land_permit'] };
    if (purpose === 'move_up' && items[0]?.id === 'tax_acquisition_count') return { id: 3, ruleIds: ['tax_acquisition_count'] };
    if (result.status === 'green' && regIds.length > 0) return { id: 4, ruleIds: regIds };
    if (result.status === 'green') return { id: 5, ruleIds: ['price'] };
    if (result.status === 'blue') return { id: 6, ruleIds: ['loan_limit'] };
    if (result.status === 'yellow') return { id: 7, ruleIds: [] };
    if (result.status === 'gray') return { id: 8, ruleIds: [] };
    return null;
  };
  const p = pick();
  if (!p) return null;
  const verifiedOf = (id: string) => items.find((i) => i.id === id)?.verified ?? false;
  const sr = p.id === 1 || p.id === 7 ? secondRuleOf(items) : null;
  const ruleIds = sr ? [...p.ruleIds, sr.id] : p.ruleIds;
  return {
    id: p.id,
    text: SUMMARY_TEMPLATE_TEXT[p.id],
    ruleIds,
    unverified: ruleIds.some((id) => !verifiedOf(id)),
    second: sr ? summarySecond(sr.name) : null,
  };
}

export interface PurposeView {
  purpose: Purpose;
  items: PurposeRuleItem[];
  summary: PurposeSummary | null;
}

/** 단지 한 곳의 "나에게 중요한 것"(앱 카드·MCP 공용) */
export function purposeViewOf(args: {
  purpose: Purpose;
  result: FitResult | null | undefined;
  prosCons: ProsCons;
  facts: PurposeFacts;
  file: PersonaRulesFile | null | undefined;
  use: UseKind;
  prefLabel: (prefId: string) => string;
  /** P56 그 목적의 "더 알려 주기" 범주 답(문장만 고름 — 판정·요약 틀은 그대로) */
  answers?: AnswerFacts;
}): PurposeView {
  const items = orderedRules(args.purpose, applicableRules(args.prosCons, args.facts), args.file, args.prefLabel, args.answers);
  return { purpose: args.purpose, items, summary: summaryTemplateOf(args.purpose, args.result, items, args.use) };
}

/** 카드에서 처음 펼쳐 보이는 규칙 수(나머지는 "기타 규칙 n개") */
export const OPEN_RULES = 3;
/** MCP 상한(복사 글은 domain/askAi 3개) */
export const MCP_MAX_RULES = 9;

/** MCP get_complex facts_for_ai.purpose_view(5-1). 해당하는 규칙만·최대 9개·돈 값 없음(가격 줄 글은 넣지 않음) */
export interface McpPurposeView {
  purpose: Exclude<Purpose, 'unset'>;
  summary_template_id: SummaryTemplateId | null;
  ordered_rules: { id: string; name: string; applies: true; my_case: string | null; variant_applied: boolean; verified: boolean; sources: string[] }[];
  note: string;
}
export function mcpPurposeView(view: PurposeView): McpPurposeView | null {
  if (view.purpose === 'unset') return null;
  return {
    purpose: view.purpose,
    summary_template_id: view.summary?.id ?? null,
    ordered_rules: view.items.slice(0, MCP_MAX_RULES).map((i) => ({
      id: i.id,
      name: i.name,
      applies: true as const,
      my_case: i.myCase,
      variant_applied: i.variantApplied,
      verified: i.verified,
      sources: i.sources.map((s) => s.url),
    })),
    note: PURPOSE_VIEW_NOTE,
  };
}
