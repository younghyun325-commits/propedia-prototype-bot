/**
 * DS10 S10(D539) MCP 도구 8개(모두 읽기 전용): search_complexes · get_complex · compare_complexes · get_area_summary · explain_rule ·
 * get_future_view · affordability_guide · build_site_link. get_complex는 tools.ts(요약 기본 + sections/detail). 옛 이름(get_condition_form·
 * build_condition_link·count_matching·send_conditions)은 별칭으로 그대로 둔다(server.ts).
 *
 * 원칙: 사이트와 같은 자료·같은 함수(마스터·리스트업 엔진·색·n/m·최근 실거래가·단지별 사실 파일·planOutlook·목적별 규칙) — 새 숫자를 만들지 않는다.
 * 요약 기본(4KB 안), 사실마다 출처 번호·기준일·확인 전 여부, 사이트 링크. 돈 값은 받지 않는다(affordability_guide는 계산 방법만, 예산 구간 입력 없음).
 * 점수·순위·추천·평가·예측 문장 없음. 순서가 있는 목록은 정렬 기준 문장(사이트 목록과 같은 순서)을 함께 준다.
 * 응답은 server.ts에서 sanitizeOutput(금지어·지시문 같은 글)을 한 번 더 거친다.
 */
import { z } from 'zod';
import { ComplexIdInputSchema, FieldsInputSchema, PurposeInputSchema, buildConditionLink, fieldsToEntries, getComplex, type FieldsInput } from './tools';
import type { McpData } from './data';
import { SourceBook, complexSiteLink, factOut, listSiteLink } from './factOut';
import { listupDataOf, siteCounts, siteListup, siteViewOf, siteFactsOf, type SiteFact, type SiteView } from './siteView';
import { searchRows, sortItems } from '../app/v2/list/listV2Model';
import type { MasterRow } from '../data/complexMaster';
import type { ListupColor } from '../engine/listup/color';
import { GANGNAM_DONGS, dongNameOf, resolveDong } from '../domain/dongNames';
import { toUrlId } from '../domain/complexId';
import { PERSONA_RULE_IDS, SPLIT_RULE_META, ruleName } from '../domain/purposeView';
import { PREFERENCES } from '../config/preferences';
import { GLOSSARY_INDEX } from '../config/glossaryTerms';
import { REGULATION_DOCS, officialOrNull } from '../domain/officialDocs';
import { dongNoticesOf } from '../domain/dongNotices';
import { PURPOSES, PURPOSE_LABEL, type Purpose } from '../domain/purpose';

// ── 공통 ──────────────────────────────
export const V10_SUMMARY_MAX_BYTES = 4096;
export const MONEY_NOTE = '돈 정보(예산·소득·대출)는 받지 않아요. 가격이 맞는지는 사용자가 사이트에서 직접 봐요.';
export const NOT_JUDGED_NOTE = '사실을 나란히 보여 줄 뿐 어느 단지가 낫다고 정하지 않아요. 판단은 사용자와 AI가 해요.';

const typeName = (t: MasterRow['type'] | undefined) => (t === 'officetel' ? '오피스텔' : '아파트');

interface Ctx {
  data: McpData;
  origin: string;
  rows: Map<string, MasterRow>;
}
const ctxOf = (data: McpData, origin: string): Ctx | null => (data.master ? { data, origin, rows: new Map(data.master.complexes.filter((r) => !r.retired).map((r) => [r.cx_id, r])) } : null);
export const NO_MASTER_TEXT = '단지 목록 자료를 받지 못했어요. 잠시 뒤 다시 해 주세요.';

/** 단지 한 줄(검색·비교 공통) — 사이트 카드와 같은 색·n/m·최근 실거래가 */
interface BriefOut {
  id: string;
  name: string;
  dong: string;
  kind: string;
  color: ListupColor;
  color_label: string;
  match: string | null;
  recent_price: string | null;
  link: string;
}
function briefOf(row: MasterRow, view: SiteView | null, origin: string): BriefOut {
  return {
    id: row.cx_id,
    name: row.name,
    dong: row.dong_name,
    kind: typeName(row.type),
    color: view?.color ?? 'gray',
    color_label: view?.color_label ?? '',
    match: view?.match?.text ?? null,
    recent_price: view?.recent_price ? [view.recent_price.text, view.recent_price.meta].filter(Boolean).join(' · ') : null,
    link: complexSiteLink(origin, row.url_id),
  };
}

const DongInputSchema = z.string().min(1).max(20).describe('강남구 동 이름(예: 대치동) 또는 법정동 코드 10자리');

// ── 1. search_complexes ──────────────────────────────
export const SearchInputShape = {
  fields: FieldsInputSchema.optional(),
  query: z.string().min(1).max(40).optional().describe('단지 이름 일부(별칭 포함)'),
  dong: DongInputSchema.optional(),
  type: z.enum(['apt', 'officetel']).optional().describe('apt 아파트 · officetel 오피스텔'),
  limit: z.number().int().min(1).max(20).optional().describe('최대 몇 곳(기본 10, 최대 20)'),
};
export const SORT_MATCH_TEXT = '사이트 목록과 같은 순서예요: 고른 조건에 맞는 개수가 많은 단지 먼저, 같으면 이름순. 순서는 평가가 아니에요.';
export const SORT_QUERY_TEXT = '이름에 검색어가 앞쪽에 나오는 단지 먼저, 같으면 이름순이에요(조건에 안 맞는 단지도 포함).';
export function searchComplexes(input: { fields?: FieldsInput; query?: string; dong?: string; type?: 'apt' | 'officetel'; limit?: number }, data: McpData, origin: string) {
  const c = ctxOf(data, origin);
  if (!c) return { error: NO_MASTER_TEXT };
  const { entries, dropped } = fieldsToEntries(input.fields ?? {});
  const r = siteListup(entries, listupDataOf(c.data.master!, data.files.regulations), data.today);
  const dongR = input.dong ? resolveDong(input.dong) : null;
  const dongCode = dongR?.ok ? dongR.code : null;
  const limit = input.limit ?? 10;
  const inScope = (row: MasterRow | undefined) => !!row && (!dongCode || row.bjd_code === dongCode) && (!input.type || row.type === input.type);
  let rows: MasterRow[];
  if (input.query) rows = searchRows(input.query, c.rows.values(), 20).filter(inScope);
  else
    rows = sortItems(r.items, 'match', () => null)
      .map((it) => c.rows.get(it.cx_id))
      .filter((x): x is MasterRow => inScope(x));
  const shown = rows.slice(0, limit);
  return {
    scope: dongCode ? dongNameOf(dongCode) : '강남구 전체',
    ...(dongR && !dongR.ok ? { dong_dropped: '강남구 동 이름이나 코드가 아니라 강남구 전체로 찾았어요' } : {}),
    sort_basis: input.query ? SORT_QUERY_TEXT : SORT_MATCH_TEXT,
    total: rows.length,
    shown: shown.length,
    site_counts: siteCounts(r, c.data.master!, dongCode),
    complexes: shown.map((row) => briefOf(row, siteViewOf(row.cx_id, r, row), origin)),
    ...(dropped.length ? { dropped } : {}),
    list_link: listSiteLink(origin),
    note: MONEY_NOTE,
  };
}

// ── 3. compare_complexes ──────────────────────────────
export const CompareInputShape = {
  ids: z.array(ComplexIdInputSchema).min(2).max(5).describe('단지 id 2~5개(search_complexes·get_complex의 id)'),
  fields: FieldsInputSchema.optional(),
};
/** 비교에 싣는 사실(단지마다, 사이트 상세와 같은 사실 파일) */
export const COMPARE_FACT_IDS = [
  'complex.households',
  'complex.approved_year',
  'transit.station.nearest',
  'transit.station.dist_m',
  'edu.school.assigned',
  'edu.school.dist_m',
  'complex.parking_per_household',
  'redev.self',
] as const;
/** 비교표용으로 짧게(값은 그대로 — 단위는 숫자에만, 정비사업 묶음은 "이름 · 종류 · 단계" 한 줄) — 5곳이 4KB 안에 들게 */
function compactFact(f: SiteFact): SiteFact {
  const v = f.value as { name?: string; kind?: string; stage?: string } | null;
  const value = f.id === 'redev.self' && v && typeof v === 'object' ? [v.name, v.kind, v.stage].filter(Boolean).join(' · ') : f.value;
  const out: SiteFact = { ...f, value };
  if (typeof value !== 'number') delete out.unit;
  return out;
}
export async function compareComplexes(input: { ids: string[]; fields?: FieldsInput }, data: McpData, origin: string) {
  const c = ctxOf(data, origin);
  if (!c) return { error: NO_MASTER_TEXT };
  const { entries, dropped } = fieldsToEntries(input.fields ?? {});
  const r = siteListup(entries, listupDataOf(c.data.master!, data.files.regulations), data.today);
  const book = new SourceBook();
  const ids = [...new Set(input.ids)];
  const got = await Promise.all(
    ids.map(async (id) => {
      const row = c.rows.get(id);
      if (!row) return { brief: { id, found: false as const, text: '이 id의 단지를 찾지 못했어요' }, facts: [] as SiteFact[] };
      const file = data.readFacts ? await data.readFacts(row.url_id) : null;
      return { brief: briefOf(row, siteViewOf(id, r, row), origin), facts: siteFactsOf(file) };
    }),
  );
  // 비교표: 사실 하나에 한 줄(단위·출처 번호·기준일·확인 전) + 단지 순서대로 값 — 같은 꼬리표를 단지마다 되풀이하지 않아 5곳도 4KB 안
  const table = COMPARE_FACT_IDS.map((fid) => {
    const cells = got.map((g) => g.facts.find((f) => f.id === fid));
    const first = cells.find((x): x is SiteFact => !!x);
    if (!first) return null;
    const outs = cells.map((x) => (x ? factOut(compactFact(x), book) : null));
    const dates = [...new Set(outs.map((o) => o?.as_of ?? null))];
    return {
      id: fid,
      ...(typeof first.value === 'number' && first.unit ? { unit: first.unit } : {}),
      ...(first.source ? { src: book.idx(first.source) } : {}),
      as_of: dates.length === 1 ? dates[0]! : outs.map((o) => o?.as_of ?? null),
      ...(outs.some((o) => o?.unverified) ? { unverified: true as const } : {}),
      values: outs.map((o) => (o ? o.value : null)),
    };
  }).filter((x) => !!x);
  return { complexes: got.map((g) => g.brief), table, sources: book.list, ...(dropped.length ? { dropped } : {}), note: `${NOT_JUDGED_NOTE} 표의 values는 complexes 순서예요. ${MONEY_NOTE}` };
}

// ── 4. get_area_summary ──────────────────────────────
export const AreaInputShape = { dong: DongInputSchema.optional(), fields: FieldsInputSchema.optional() };
export function getAreaSummary(input: { dong?: string; fields?: FieldsInput }, data: McpData, origin: string) {
  const c = ctxOf(data, origin);
  if (!c) return { error: NO_MASTER_TEXT };
  const { entries, dropped } = fieldsToEntries(input.fields ?? {});
  const r = siteListup(entries, listupDataOf(c.data.master!, data.files.regulations), data.today);
  const countsOf = (code: string) => {
    let apt = 0;
    let officetel = 0;
    for (const row of c.rows.values()) {
      if (row.bjd_code !== code) continue;
      if (row.type === 'officetel') officetel += 1;
      else apt += 1;
    }
    return { apt, officetel };
  };
  // 강남구 전체에 걸린 규제(regulations.json — 공식 원문 주소만)
  const regs = (data.files.regulations?.regulations ?? [])
    .filter((g) => g.scope?.gangnamIncluded)
    .map((g) => ({ id: g.id, name: g.name, verified: g.verified === true, official: REGULATION_DOCS[g.id as keyof typeof REGULATION_DOCS]?.url ?? null }));
  const dongR = input.dong ? resolveDong(input.dong) : null;
  if (dongR?.ok) {
    const code = dongR.code;
    const notices = dongNoticesOf(data.files.gosi, code).map((n) => ({ title: n.title, official: officialOrNull(n.url) }));
    return {
      dong: dongNameOf(code),
      code,
      complexes: countsOf(code),
      site_counts: siteCounts(r, c.data.master!, code),
      gangnam_regulations: regs,
      dong_notices: notices,
      ...(dropped.length ? { dropped } : {}),
      list_link: listSiteLink(origin),
      note: `색은 고른 조건과 비교한 분류예요. ${MONEY_NOTE}`,
    };
  }
  return {
    scope: '강남구 전체',
    ...(dongR && !dongR.ok ? { dong_dropped: '강남구 동 이름이나 코드가 아니라 강남구 전체로 보여 줘요' } : {}),
    dongs: GANGNAM_DONGS.map((d) => ({ dong: d.name, code: d.code, complexes: countsOf(d.code), site_counts: siteCounts(r, c.data.master!, d.code) })),
    gangnam_regulations: regs,
    ...(dropped.length ? { dropped } : {}),
    list_link: listSiteLink(origin),
    note: `색은 고른 조건과 비교한 분류예요. ${MONEY_NOTE}`,
  };
}

// ── 5. explain_rule ──────────────────────────────
export const REGULATION_RULE_IDS = ['land-permit-seoul-apt', 'adjusted-area', 'overheated-district'] as const;
export const EXPLAIN_RULE_IDS: readonly string[] = [...PERSONA_RULE_IDS, ...REGULATION_RULE_IDS];
export const ExplainInputShape = {
  rule_id: z.string().min(1).max(64).describe(`규칙 id: ${EXPLAIN_RULE_IDS.join(', ')}`),
  purpose: PurposeInputSchema.optional(),
};
const prefLabel = (pid: string) => PREFERENCES.find((p) => p.id === pid)?.label ?? pid;
const glossaryShort = (gid: string | null | undefined) => (gid ? (GLOSSARY_INDEX.find((g) => g.id === gid)?.short ?? null) : null);
export const RULE_UNVERIFIED_NOTE = '확인 전이면 원문(official)을 꼭 확인하도록 안내해 주세요. 세금·대출은 개인 상황에 따라 달라요.';
export function explainRule(input: { rule_id: string; purpose?: Purpose }, data: McpData) {
  const id = input.rule_id;
  const reg = (data.files.regulations?.regulations ?? []).find((g) => g.id === id);
  if (reg) {
    return {
      id,
      name: reg.name,
      plain: reg.plain ?? glossaryShort(reg.glossaryId),
      scope: reg.scope?.label ?? null,
      effective_from: reg.effectiveFrom ?? null,
      valid_until: reg.validUntil ?? null,
      verified: reg.verified === true,
      official: REGULATION_DOCS[id as keyof typeof REGULATION_DOCS]?.url ?? null,
      note: RULE_UNVERIFIED_NOTE,
    };
  }
  const persona = data.persona?.rules.find((r) => r.id === id);
  if (!persona && !(PERSONA_RULE_IDS as readonly string[]).includes(id)) return { found: false, text: '모르는 규칙 id예요', rule_ids: EXPLAIN_RULE_IDS };
  const meta = (SPLIT_RULE_META as Record<string, { glossaryId: string | null } | undefined>)[id];
  const purposes = input.purpose && input.purpose !== 'unset' ? [input.purpose] : PURPOSES.filter((p) => p !== 'unset');
  return {
    id,
    name: ruleName(id, prefLabel),
    plain: glossaryShort(meta?.glossaryId),
    my_case: Object.fromEntries(purposes.map((p) => [PURPOSE_LABEL[p], persona?.my_case[p] ?? null]).filter(([, v]) => !!v)),
    verified: persona?.verified ?? false,
    official: (persona?.sources ?? []).map((s) => ({ title: s.title, url: officialOrNull(s.url) })).filter((s) => !!s.url),
    note: RULE_UNVERIFIED_NOTE,
  };
}

// ── 6. get_future_view ──────────────────────────────
export const FutureInputShape = { id: ComplexIdInputSchema };
export const FUTURE_NOTE = '계획은 바뀔 수 있어요. 언제 끝날지는 알 수 없어요. 계획 숫자는 고시 원문 쪽 번호와 함께 봐 주세요.';
export function getFutureView(input: { id: string }, data: McpData, origin: string) {
  const out = getComplex(input.id, data);
  if ('found' in out) return out;
  const f = out.facts_for_ai;
  const massing = new Map((f?.plan_massing ?? []).map((m) => [m.project_name, m]));
  const renders = f?.media?.nearby_renderings ?? [];
  const urlId = toUrlId(input.id);
  return {
    id: out.id,
    name: out.name,
    projects: (f?.plan_outlook ?? []).map((p) => {
      const m = massing.get(p.name);
      return {
        name: p.name,
        ...(p.project_kind ? { kind: p.project_kind } : {}),
        stage: p.stage ?? null,
        inside: p.inside,
        distance_m: p.distance_m,
        numbers: (p.numbers ?? []).map((n) => ({ text: n.text, page: n.page })),
        model_3d: m ? { available: m.available, plan_stage: m.plan_stage, buildings: m.building_count, confirmed: m.confirmed } : null,
        renderings: renders.filter((x) => x.project_name === p.name).map((x) => ({ url: officialOrNull(x.source_url), confirmed: x.confirmed })).filter((x) => !!x.url),
      };
    }),
    ...(urlId ? { link: complexSiteLink(origin, urlId) } : {}),
    note: `${FUTURE_NOTE} 3D 모습은 사이트 지도에서 [미래 모습]으로 볼 수 있어요.`,
  };
}

// ── 7. affordability_guide ──────────────────────────────
export const AFFORD_STEPS: readonly string[] = [
  '사이트 단지 상세 "살 수 있나"는 사용자가 넣은 지금 가진 돈 구간(1억 단위)의 아래쪽 끝과 이 단지 최근 실거래가를 비교해요.',
  '최근 실거래가가 가진 돈 아래쪽 끝보다 낮거나 같으면 "가진 돈으로 살 수 있는 가격대예요", 아니면 그 차이를 "더 필요해요"로 보여 줘요.',
  '대출로 더할 수 있는 돈은 이 비교에 넣지 않아요. 대출 규칙(아래 rules)이 원문 확인 전이라서예요.',
  '필요한 내 돈 계산식: 매입가 + 취득 부대비용 − 받을 보증금 − 대출이에요. 취득세·중개보수 규칙 값이 없으면 0으로 두고 빠졌다고 알려요.',
  '돈 값은 사용자의 브라우저 안에서만 계산하고 주소·서버·이 MCP로 보내지 않아요.',
];
export function affordabilityGuide(data: McpData) {
  const rules = data.rules
    .filter((r) => /^(ltv|dsr|cap)\./.test(r.rule_key))
    .map((r) => ({ key: r.rule_key, name: r.label ?? r.rule_key, verified: r.verified === true }));
  return {
    steps: AFFORD_STEPS,
    rules,
    note: `규칙 값(비율·금액)은 여기서 알려 주지 않아요. 확인 전 규칙은 사이트에서도 '확인 전'으로 표시돼요. ${MONEY_NOTE}`,
  };
}

// ── 8. build_site_link ──────────────────────────────
export const LinkInputShape = {
  kind: z.enum(['conditions', 'complex', 'list']).describe('conditions 조건 링크 · complex 단지 상세 · list 단지 목록 지도'),
  fields: FieldsInputSchema.optional(),
  purpose: PurposeInputSchema.optional(),
  id: ComplexIdInputSchema.optional(),
};
export function buildSiteLink(input: { kind: 'conditions' | 'complex' | 'list'; fields?: FieldsInput; purpose?: Purpose; id?: string }, origin: string) {
  if (input.kind === 'conditions') return { kind: 'conditions', ...buildConditionLink(input.fields ?? {}, origin, input.purpose) };
  if (input.kind === 'complex') {
    const urlId = input.id ? toUrlId(input.id) : null;
    if (!urlId) return { error: 'kind "complex"에는 단지 id(id)가 필요해요' };
    return { kind: 'complex', link: complexSiteLink(origin, urlId), note: '사용자가 눌러야 사이트 단지 상세가 열려요.' };
  }
  return { kind: 'list', link: listSiteLink(origin), note: '사용자가 눌러야 사이트 단지 목록 지도가 열려요. 조건을 함께 넘기려면 kind "conditions" 링크를 주세요.' };
}

// ── 도구 설명 ──────────────────────────────
export const V10_TOOL_NAMES = ['search_complexes', 'compare_complexes', 'get_area_summary', 'explain_rule', 'get_future_view', 'affordability_guide', 'build_site_link'] as const;
export type V10ToolName = (typeof V10_TOOL_NAMES)[number];
const COMMON = '읽기 전용이고 아무것도 저장하지 않아요. 돈 정보는 받지 않아요.';
export const V10_TOOL_TEXT: Record<V10ToolName, { title: string; description: string }> = {
  search_complexes: {
    title: '단지 찾기',
    description: `강남구 아파트·오피스텔을 조건(fields — build_condition_link와 같은 모양)·이름(query)·동(dong)·집 종류로 찾아 사이트 목록과 같은 색·"n개 중 m개 맞아요"·최근 실거래가·사이트 링크를 최대 20곳 알려 줘요. 순서는 사이트 목록과 같고 sort_basis에 기준을 적어요. ${COMMON}`,
  },
  compare_complexes: {
    title: '단지 비교',
    description: `단지 2~5곳의 색·맞는 조건 수·최근 실거래가와 세대수·지은 해·가까운 역·배정 초등학교·주차·정비사업 사실을 나란히 알려 줘요(사실마다 기준일·출처 번호·확인 전 표시). 어느 단지가 낫다고 정하지 않아요. ${COMMON}`,
  },
  get_area_summary: {
    title: '동별 요약',
    description: `강남구 동마다(또는 한 동) 단지 수·색별 수·강남구에 걸린 규제·그 동에 걸린 고시(공식 원문 주소)를 알려 줘요. ${COMMON}`,
  },
  explain_rule: {
    title: '규칙 설명',
    description: `규칙 id(목적별 규칙·규제)를 쉬운 말 한 줄·목적별 "내 조건에서는" 문장·확인 상태·공식 원문 주소로 설명해요. 확인 전 규칙은 원문을 확인하도록 안내해 주세요. ${COMMON}`,
  },
  get_future_view: {
    title: '미래 모습(계획 사업)',
    description: `단지 근처(구역 안 또는 1km 안) 계획 사업의 이름·단계·고시 계획 숫자(원문 쪽)·직선 거리·3D 모형 유무·조감도 공식 주소를 알려 줘요. 가격 변화는 계산하지 않아요. 계획은 바뀔 수 있어요. ${COMMON}`,
  },
  affordability_guide: {
    title: '살 수 있나 계산 방법',
    description: `사이트 "살 수 있나"와 필요한 내 돈을 어떻게 계산하는지 단계와 쓰는 대출 규칙 이름·확인 상태만 알려 줘요. 계산식만 주고 돈 값은 받지 않아요. ${COMMON}`,
  },
  build_site_link: {
    title: '사이트 링크 만들기',
    description: `사용자에게 줄 사이트 링크를 만들어요: conditions(조건 링크 — 사용자가 눌러 미리 보고 적용) · complex(단지 상세) · list(단지 목록 지도). ${COMMON}`,
  },
};
