/**
 * P41 D-2 원격 MCP 도구 4개(읽기 전용)의 처리(순수 — 자료 묶음을 받아 결과 객체를 돌려준다). 서버 연결은 src/mcp/server.ts.
 * 이 파일은 앱 화면 묶음에 들어가지 않는다(api/mcp 함수 묶음에만, check:dist가 dist에서 검사).
 *
 * 지키는 것(H): 아무것도 저장하지 않는다 · 사용자가 링크를 눌러야 앱에 들어간다 · 점수·순위·추천 단지 목록을 내지 않는다 ·
 * 카드에 없는 숫자·확인 안 된 숫자를 내지 않는다 · 돈·대출 정보는 받지 않는다(원칙 1) · 결과 문장은 금지어 검사를 거친다.
 */
import { z } from 'zod';
import { CONDITION_GROUPS, conditionLabel, toFormSchema, type FormSchema } from '../domain/conditionForm';
import { DROP_REASON_TEXT, conditionLinkUrl, type DropReason, type LinkEntry } from '../domain/conditionLink';
import { acceptAiField, putEntry } from '../domain/conditionEntry';
import { acceptStation } from '../domain/conditionLink';
import { STATION_FORM_FIELD, STATION_LINK_KEY } from '../domain/stationLink';
import { STATION_PREF_ID } from '../config/station';
import {
  complexFacts,
  complexFactsForAi,
  countForEntries,
  dongOptions,
  type ComplexFacts,
  type ComplexFactsContext,
  type FactsForAi,
  type LinkCountData,
  type LinkCountResult,
} from '../domain/linkCount';
import { areaRegsOf, mcpPurposeView, purposeViewOf, redevelopmentOf, type McpPurposeView } from '../domain/purposeView';
import { moneyFree } from '../domain/prosConsRules';
import { dongNoticesOf } from '../domain/dongNotices';
import { PREFERENCES } from '../config/preferences';
import { listingUse } from '../store/sections';
import { FACTS_FOR_AI_TOOL_LINE } from '../lib/prosConsCopy';
import { FORBIDDEN_WORDS, forbiddenIn } from '../lib/wording';
import { PURPOSES, PURPOSE_DESC, PURPOSE_LABEL, type Purpose } from '../domain/purpose';
import { PURPOSE_VIEW_TOOL_LINES } from '../lib/purposeViewCopy';
import { QUESTION_KEYS, factValuesOf, type AnswerFacts, type QuestionKey } from '../domain/purposeAnswers';
import { MEDIA_TOOL_LINE } from '../domain/media';
import {
  landPriceRecord,
  mediaRecord,
  planMassingRecords,
  transitRecord,
  type LandPriceRecord,
  type MediaRecord,
  type PlanMassingRecord,
  type TransitRecord,
} from '../engine/facts/records';
import type { PlanOutlookItem } from '../domain/planOutlook';
import type { McpData } from './data';
import { listupDataOf, siteCounts, siteFactsOf, siteListup, siteViewOf, type SiteFact, type SiteView } from './siteView';
import type { ListupColor } from '../engine/listup/color';
import { SourceBook, complexSiteLink, factOut, type FactOut } from './factOut';
import { toUrlId } from '../domain/complexId';

export const MCP_TOOL_NAMES = ['get_condition_form', 'build_condition_link', 'count_matching', 'get_complex', 'send_conditions'] as const;
/** 읽기 전용 도구(P42 send_conditions만 연결 코드 저장소에 10분 넣는다) */
export const MCP_READONLY_TOOLS: readonly McpToolName[] = ['get_condition_form', 'build_condition_link', 'count_matching', 'get_complex'];
/** 배포 자료(/data/)가 필요한 도구 — 나머지는 자료 없이 답한다(P42 A-2) */
export const MCP_DATA_TOOLS: readonly McpToolName[] = ['count_matching', 'get_complex'];
export type McpToolName = (typeof MCP_TOOL_NAMES)[number];

/** 요청 본문 상한(바이트) */
export const MCP_MAX_BODY = 32 * 1024;

/** 도구 결과 문장에 쓰면 안 되는 말: 앱 금지어 + 순위·인기 같은 말(MCP 결과는 대화에 그대로 옮겨지므로 더 넓게) */
export const MCP_FORBIDDEN_WORDS: readonly string[] = [...FORBIDDEN_WORDS, '순위', '인기', '랭킹'];
export function mcpForbiddenIn(text: string): string[] {
  const base = forbiddenIn(text);
  const extra = ['순위', '인기', '랭킹'].filter((w) => text.includes(w));
  return [...new Set([...base, ...extra])];
}

/**
 * 사용 안내(쉬운 말 7줄 이하). P42d(D81): 직접 말한 값 → 대화·기억에서 추론한 값 → 근거가 없으면 비움.
 * 추론한 값은 basis "inferred" + why. 돈 정보는 추론이어도 받지 않는다(D67).
 */
export const FORM_GUIDE: readonly string[] = [
  '사용자가 직접 말한 값은 basis: "said"로 채워 주세요.',
  '말하지 않았어도 지금·이전 대화나 기억하는 사용자 정보(가족, 직장, 생활 방식, 성향 등)로 추론할 수 있으면 최대한 채우고, basis: "inferred"와 까닭 why(한 줄)를 적어 주세요.',
  '근거가 전혀 없는 항목만 비워 두세요. 채울 항목이 거의 없으면 활용 방식·관심 동·집 종류를 사용자에게 먼저 짧게 물어봐 주세요.',
  '값은 options에 있는 value만 써 주세요(관심 동은 동 이름도 돼요).',
  '보유 자산·소득·대출 같은 돈 정보는 추론이어도 넣지 마세요. 사용자가 앱에서 직접 넣어요.',
  '사용자가 6자리 연결 코드를 주면 send_conditions로, 없으면 build_condition_link로 링크를 주세요.',
  '사용자가 앱에서 미리 보고 확인해야 들어가요. 추론한 값도 사용자가 고칠 수 있어요.',
];

/** P48 D129 역 기준 칸 설명 한 줄(링크·수 세기·보내기 도구) */
/** DS10 보충(D533) count_matching·get_complex 기본 응답은 요약 */
export const DETAIL_TOOL_LINE = '기본 응답은 짧은 요약이에요. 더 필요하면 detail: true를 주세요.';
export const STATION_TOOL_LINE =`'역 가까움' 기준은 ${STATION_LINK_KEY}(300·500·700·1000, 비우면 500)로 줄 수 있어요. 역 기준은 직선거리예요.`;

/**
 * P53 4-1 build_condition_link의 목적(purpose) 설명(4문장 이하). 목적 4종의 뜻, 추측하지 말 것, 판정을 바꾸지 않음.
 * 개수 세기(count_matching)에는 목적을 넣지 않는다(D171 — 판정과 무관). P54: get_complex는 목적을 받아 먼저 볼 규칙(purpose_view)만 더한다(판정은 그대로).
 */
export const PURPOSE_TOOL_LINE =
  `목적(purpose)은 first_home(${PURPOSE_LABEL.first_home}: ${PURPOSE_DESC.first_home}) · move_up(${PURPOSE_LABEL.move_up}: ${PURPOSE_DESC.move_up}) · remote_investor(${PURPOSE_LABEL.remote_investor}: ${PURPOSE_DESC.remote_investor}) · unset(${PURPOSE_LABEL.unset}) 중 하나예요. ` +
  '대화에서 사용자 목적이 분명할 때만 넣고, 추측해서 넣지 마세요. 목적은 판정 결과를 바꾸지 않습니다.';

/** P55 D185 유형 칩 3개 설명(조건 칸 이름·뜻 한 줄씩) + 업무용·주거용 문장(지시 그대로) */
export const OFFICETEL_USE_UNKNOWN = '오피스텔이 업무용인지 주거용인지는 이 데이터로 알 수 없습니다.';
export const TYPE_LENS_TOOL_LINE =
  "유형 조건은 선호 조건과 같은 모양으로 줄 수 있어요: 'pref.outside_land_permit'(토지거래허가구역 밖 — 토지거래허가 대상이 아닌 단지), " +
  "'pref.in_redevelopment'(정비사업 진행 단지 — 단지 대표점이 계획 사업 구역 안), 'pref.officetel_only'(오피스텔 — 집 종류가 오피스텔). " +
  OFFICETEL_USE_UNKNOWN;

/** P56 3-3 get_complex answers 한 줄(지시 문장 그대로) */
export const ANSWERS_TOOL_LINE = 'answers는 사용자가 직접 답한 것만 넣고 추측하지 마세요.';
/** P56 get_complex answers 설명(범주만·판정 그대로) */
export const ANSWERS_COMPLEX_LINE = `목적과 함께 answers(사용자가 앱 "더 알려 주기"에 답한 범주 답 — 예/아니요/모름, 집 수 구간, 있음/없음, 지금 집 산 시점은 "entered" | "unknown"만)를 주면 purpose_view 규칙 문장을 그 답에 맞춰 바꾸고 variant_applied를 붙여요. 판정 결과는 바뀌지 않습니다. ${ANSWERS_TOOL_LINE}`;

/** P57 5-5 media 설명(링크만) + 지시 문장 */
export const MEDIA_COMPLEX_LINE = `facts_for_ai.media에는 평면도 출처(floorplans)와 단지 근처 사업 조감도 출처(nearby_renderings — 구역 안이거나 1km 안, 최대 3곳) 링크만 담아요. 이미지는 담지 않아요. confirmed가 false면 아직 확인 전이에요. ${MEDIA_TOOL_LINE}`;

/** P54 get_complex 목적 한 줄 */
export const PURPOSE_COMPLEX_LINE =
  '목적(purpose, build_condition_link와 같은 4종)을 주면 facts_for_ai.purpose_view에 그 목적에서 먼저 볼 규칙(이 단지에 해당하는 것만, 최대 9개)과 한 줄 요약 틀 번호를 담아요. 목적은 판정 결과를 바꾸지 않습니다.';
/** P58 3-6 공시지가 지시 문장(P57 MEDIA_TOOL_LINE과 같은 자리 — get_complex 설명 끝) */
export const LAND_PRICE_TOOL_LINE = '공시지가 값은 사이트 화면에서 확인하도록 안내하고, 공시지가를 시세나 투자 판단 근거로 설명하지 마세요.';
/** P60-2 D233 도구 설명 한 문장 */
export const PLAN_MASSING_COMPLEX_LINE =
  'facts_for_ai.plan_massing에는 근처 계획 사업마다 계획 도면을 보고 만든 동별 추정 모형이 있는지·상세 단계(lod)·계획 단계(plan_stage: concept 구상안 예시 배치 · notice 정비계획 결정고시 · approved 사업시행인가 이후 · unknown 확인 못 함)·동 수·고시 최고층·층수 출처별 동 수·확인 상태·출처만 담아요(좌표는 담지 않아요). 추정 모형이라 실제와 다를 수 있어요.';
/** P62 D236 가까운 역 도구 설명 */
export const TRANSIT_COMPLEX_LINE =
  'facts_for_ai.transit에는 단지 대표점에서 가까운 지하철역 최대 2곳의 이름·노선·직선 거리(m)·걷는 시간(분, 직선 거리 ÷ 분당 80m 올림)을 담아요. 걷는 시간은 직선 거리 기준 어림이므로 실제 경로 시간으로 단정하지 마세요.';
/**
 * A03b D290 관리비: 단지 공개 자료(K-apt)지만 D210(공시지가 숫자도 넣지 않음 — 돈 값 금지 원칙)과 같게 **값은 담지 않고** 안내 한 줄만(facts_for_ai.fees).
 */
export const FEE_MCP_LINE_APT = '관리비: 사이트 단지 상세에서 확인(K-apt 단지 공개 자료 — 값은 담지 않아요)';
export const FEE_MCP_LINE_OFFICETEL = '관리비: K-apt 공개 관리비 자료가 없는 집 종류(오피스텔)예요';
export const FEE_TOOL_LINE = 'facts_for_ai.fees는 관리비 안내 한 줄이에요. 관리비·장기수선충당금은 K-apt 단지 공개 자료이고 기준 월이 있어요 — 값은 사이트 단지 상세에서 확인하도록 안내하세요.';
export const LAND_PRICE_COMPLEX_LINE =`facts_for_ai.land_price에는 공시지가 자료가 있는지(available)·연도 범위·출처·원문 주소·확인 상태(verified)만 담아요(값은 담지 않아요). ${LAND_PRICE_TOOL_LINE}`;

/** 도구 설명(쉬운 말, 저장하지 않음·링크를 눌러야 들어감을 적는다) */
export const TOOL_TEXT: Record<McpToolName, { title: string; description: string }> = {
  get_condition_form: {
    title: '조건 양식 보기',
    description:
      '프로피디아(강남구 아파트·오피스텔 조건 비교)에 넣을 수 있는 조건 항목과 선택지, 채우는 원칙을 알려 줘요. 대화와 기억에서 조건을 찾아 채울 때 먼저 불러 주세요. 앱에 아무것도 저장하지 않아요.',
  },
  build_condition_link: {
    title: '조건 링크 만들기',
    description:
      `채운 조건으로 프로피디아 조건 링크를 만들어요. 항목마다 basis("said" = 직접 말함, "inferred" = 대화·기억에서 추론)와 추론했으면 까닭 why(한 줄)를 함께 주세요. 사용자가 링크를 눌러야 앱에 들어가고, 앱에서 미리 보고 적용할지 정해요. 돈 정보는 받지 않고, 이 서버는 아무것도 저장하지 않아요. ${STATION_TOOL_LINE} ${TYPE_LENS_TOOL_LINE} ${PURPOSE_TOOL_LINE}`,
  },
  count_matching: {
    title: '조건으로 단지 수 세기',
    description:
      `채운 조건으로 강남구(또는 한 동) 단지를 신호등 색별로 몇 곳인지 세요. 앱과 같은 판정·같은 자료를 써요. 단지 목록·점수는 내지 않아요. 앱에 아무것도 저장하지 않아요. 파랑은 앱에서 사용자가 넣은 돈으로만 계산돼요. 여기서는 돈 정보를 받지 않아 늘 0이에요. ${STATION_TOOL_LINE} ${TYPE_LENS_TOOL_LINE} ${DETAIL_TOOL_LINE}`,
  },
  get_complex: {
    title: '단지 한 곳 보기',
    description:
      `단지 id로 이름·동·집 종류·준공 연도·세대수 같은 앱 단지 카드의 기본 사실과 출처를 알려 줘요. 조건(fields, build_condition_link와 같은 모양 — 돈 정보는 받지 않음)을 주면 facts_for_ai에 그 조건과 비교한 사실(맞는 것·안 맞는 것·알아 둘 규칙)과 주변 계획(고시 숫자·쪽)을 담아요. 가격은 사용자 앱에서만 판정돼요. ${FACTS_FOR_AI_TOOL_LINE} 다른 단지와 비교하지 않아요. 앱에 아무것도 저장하지 않아요. ${PURPOSE_COMPLEX_LINE} ${PURPOSE_VIEW_TOOL_LINES.join(' ')} ${ANSWERS_COMPLEX_LINE} ${MEDIA_COMPLEX_LINE} ${LAND_PRICE_COMPLEX_LINE} ${PLAN_MASSING_COMPLEX_LINE} ${TRANSIT_COMPLEX_LINE} ${FEE_TOOL_LINE} ${DETAIL_TOOL_LINE}`,
  },
  send_conditions: {
    title: '연결 코드로 조건 보내기',
    description:
      `사용자가 앱에서 받은 6자리 코드를 직접 말했을 때만 쓰세요. 코드를 짐작하지 마세요. 항목마다 basis("said" | "inferred")와 추론했으면 까닭 why(한 줄)를 함께 주세요. 앱에 바로 들어가지 않고, 사용자가 앱에서 확인해야 들어가요. 보낸 조건은 10분 뒤 지워지고 돈 정보는 받지 않아요. ${STATION_TOOL_LINE}`,
  },
};

/** 연결 코드 입력("123456"·"123 456"·"123-456" — 띄어쓰기·하이픈은 정리) */
export const ConnectCodeInputSchema = z.string().min(6).max(20).regex(/^[\d\s-]+$/, '숫자 6자리 코드예요');

// ── 입력 형식 ──────────────────────────────

// P42d basis("said" | "inferred")·why(추론 까닭 한 줄, 60자 넘으면 잘라 받음). 옛 said도 받는다. 모르는 basis 글은 inferred로 본다(도구 호출 전체를 막지 않게)
const FieldInput = z.strictObject({
  value: z.unknown(),
  said: z.boolean().optional(),
  basis: z.string().max(20).optional().describe('"said" = 사용자가 직접 말함, "inferred" = 대화·기억에서 추론'),
  why: z.string().max(1000).optional().describe('inferred일 때 추론한 까닭 한 줄(60자 이하, 넘으면 잘려요)'),
});
export const FieldsInputSchema = z.record(z.string().min(1).max(64), FieldInput).refine((o) => Object.keys(o).length <= 60, '항목이 너무 많아요');
/** P53 목적(선택, 4종). unset이면 링크에 넣지 않는다 */
/** DS10 보충(D533) 자세히(선택) — 기본은 요약 */
export const DetailInputSchema = z.boolean().optional().describe('true면 자세한 응답(사실 전부·조건 비교·출처). 기본은 짧은 요약이에요');
export const PurposeInputSchema = z.enum(PURPOSES).describe('사용자 목적(대화에서 분명할 때만). 판정 결과는 바뀌지 않아요');
/**
 * P56 D195 get_complex answers(선택): "더 알려 주기" 범주 답만(질문 키는 domain/purposeAnswers D194 표). 지금 집 산 때는 "entered" | "unknown"만 —
 * 연·월 값은 받지 않는다(형식 오류). 답은 문장(my_case_variants)만 고르고 판정은 바꾸지 않는다.
 */
export const AnswersInputSchema = z
  .strictObject(
    Object.fromEntries(QUESTION_KEYS.map((k) => [k, z.enum(factValuesOf(k) as [string, ...string[]]).optional()])) as Record<QuestionKey, z.ZodOptional<z.ZodEnum<Record<string, string>>>>,
  )
  .describe(`${ANSWERS_TOOL_LINE} 질문 키: ${QUESTION_KEYS.join(', ')}`);
export type AnswersInput = z.infer<typeof AnswersInputSchema>;
export const BjdInputSchema =z.string().regex(/^\d{10}$/, '법정동 코드는 숫자 10자리예요');
export const ComplexIdInputSchema = z.string().min(3).max(64).regex(/^(kapt:|aptseq:|OF-)[A-Za-z0-9:_-]+$/, '단지 id 형식이 아니에요');

export type FieldsInput = z.infer<typeof FieldsInputSchema>;

export interface DroppedOut {
  key: string;
  reason: DropReason;
  text: string;
}

/**
 * AI가 보낸 칸 → 링크 항목(said 없으면 llm). 돈·대출·모르는 키·틀린 값은 버림. 관심 동은 동 이름 표(domain/dongNames)로 — 자료가 필요 없다.
 * build_condition_link·count_matching·send_conditions가 같은 함수를 쓴다.
 */
export function fieldsToEntries(fields: FieldsInput): { entries: Record<string, LinkEntry>; dropped: DroppedOut[]; stationM?: number } {
  const entries: Record<string, LinkEntry> = {};
  const dropped: DroppedOut[] = [];
  const drop = (key: string, reason: DropReason) => dropped.push({ key, reason, text: DROP_REASON_TEXT[reason] });
  // P48 D129 역 가까움 기준(m) — 조건 항목이 아닌 선택 칸(링크·붙여넣기와 같은 함수)
  const station: { stationM?: number; dropped: { key: string; reason: DropReason }[] } = { dropped: [] };
  for (const [key, f] of Object.entries(fields)) {
    if (key === STATION_LINK_KEY) {
      acceptStation(station, f);
      for (const d of station.dropped.splice(0)) drop(d.key, d.reason);
      continue;
    }
    // P42d 공통 검사(domain/conditionEntry acceptAiField — 붙여넣기와 같은 함수): basis·옛 said·why, 비워 둔 칸은 넣지 않음
    const r = acceptAiField(key, f);
    for (const reason of r.dropped) drop(r.key, reason);
    // P47 D121 옛 선호 id(역세권 5분·10분)도 받아 '역 가까움'으로, 둘이면 더 강한 쪽
    if (r.entry) putEntry(entries, r.key, r.entry);
  }
  return typeof station.stationM === 'number' ? { entries, dropped, stationM: station.stationM } : { entries, dropped };
}

// ── 도구 1: 조건 양식 ──────────────────────────────

export interface ConditionFormOut extends FormSchema {
  guide: readonly string[];
}
/** 자료 없이 답한다(P42 A-2) — 관심 동 선택지는 동 이름 표(동 경계 자료와 같은 14개 동) */
export function getConditionForm(): ConditionFormOut {
  const f = toFormSchema();
  const fields = f.fields.flatMap((x) =>
    x.key === 'conditions.dongs'
      ? [{ ...x, options: dongOptions() }]
      : // P48 D129 역 가까움 바로 뒤에 기준(m) 칸(돈 칸이 아님 — AI가 보낼 수 있음)
        x.key === `pref.${STATION_PREF_ID}`
        ? [x, { ...STATION_FORM_FIELD, options: STATION_FORM_FIELD.options.map((o) => ({ ...o })) }]
        : [x],
  );
  return { ...f, groups: f.groups.filter((g) => CONDITION_GROUPS.some((c) => c.id === g.id)), fields, guide: FORM_GUIDE };
}

// ── 도구 2: 조건 링크 ──────────────────────────────

export interface BuildLinkOut {
  link: string;
  filled: number;
  /** P42d AI가 추론한 항목 수(basis inferred) */
  inferred: number;
  dropped: DroppedOut[];
  note: string;
}
export const LINK_NOTE = '이 링크를 사용자에게 주세요. 사용자가 눌러야 앱에서 미리 보고 적용할지 정해요.';
/** P42d 결과 문장 "AI가 추론한 항목 n개" */
export const inferredText = (n: number): string => `AI가 추론한 항목 ${n}개(사용자가 앱에서 확인해요).`;
export const countInferred = (entries: Readonly<Record<string, LinkEntry>>): number => Object.values(entries).filter((e) => e.s === 'llm').length;
/** 자료 없이 답한다(P42 A-2) */
export function buildConditionLink(fields: FieldsInput, origin: string, purpose?: Purpose): BuildLinkOut {
  const { entries, dropped, stationM } = fieldsToEntries(fields);
  const inferred = countInferred(entries);
  // P53 목적은 링크 해시 `&purpose=…`(unset이면 넣지 않음)
  const p = purpose && purpose !== 'unset' ? { purpose } : {};
  return { link: conditionLinkUrl(origin, entries, { stationM, ...p }), filled: Object.keys(entries).length, inferred, dropped, note: `${LINK_NOTE} ${inferredText(inferred)}` };
}

// ── 도구 3: 단지 수 ──────────────────────────────

export interface CountOut extends LinkCountResult {
  /** 첫 문장(P42 0-C 1, 고정) + 빈 칸 때문에 노랑이 된 수 */
  message: string;
  dropped: DroppedOut[];
  note: string;
  /** DS10 S4 사이트 목록 지도와 같은 함수로 센 색별 개수(마스터가 있을 때) */
  site_counts?: Record<ListupColor, number>;
  site_note?: string;
}
/** count_matching 결과 첫 문장(고정, P42 0-C 1) */
export const COUNT_FIRST_SENTENCE =
  "돈 정보는 앱에서 직접 넣어야 해서, 지금은 예산을 모르는 단지가 '확인이 필요해요'로 나와요. 앱에서 보유 자산·대출을 넣으면 달라져요.";
export const countMessage = (yellowByEmpty: number): string => `${COUNT_FIRST_SENTENCE} 빈 칸 때문에 노랑이 된 수: ${yellowByEmpty.toLocaleString('ko-KR')}곳.`;
export const COUNT_NOTE = '신호등 색은 점수가 아니라 고른 조건과 비교한 분류예요.';
export function countMatching(fields: FieldsInput, dong: string | null, data: LinkCountData): CountOut {
  const { entries, dropped, stationM } = fieldsToEntries(fields);
  const r = countForEntries(entries, data, { dong, stationM });
  // DS10 S4(D531): 사이트 `/list` 지도와 같은 함수(리스트업 엔진 + toFitColor)로 센 색별 개수 — 돈 없이
  const master = (data as McpData).master;
  const site = master ? { site_counts: siteCounts(siteListup(entries, listupDataOf(master, data.files.regulations), data.today), master, dong), site_note: SITE_COUNT_NOTE } : {};
  // message를 맨 앞에(도구 결과 글은 JSON 그대로라 첫 문장이 된다)
  return { message: countMessage(r.becauseOfEmpty.yellow), ...r, ...site, dropped, note: COUNT_NOTE };
}
/** DS10 S4 사이트 색별 개수 설명 */
export const SITE_COUNT_NOTE = 'site_counts는 사이트 단지 목록 지도와 같은 함수로 센 색별 개수예요. 예산은 받지 않아 가격 판정이 필요한 단지는 회색·노랑으로 셌어요.';

// ── 도구 4: 단지 한 곳 ──────────────────────────────

/**
 * P49 D-2(D139): 기본 사실 + facts_for_ai(내 조건으로 본 좋은 점·아쉬운 점·알아 둘 규칙·판정하지 않은 조건·계획대로 되면·평형 정보 요약).
 * 조건(fields)은 build_condition_link와 같은 검사(fieldsToEntries — 돈·대출 칸은 버림)를 거친다. 가격 줄은 없다(돈을 받지 않음 — note).
 */
/** P57 5-5 조감도·평면도 출처 링크(이미지 없음, 기록이 없으면 빈 배열) */
export type McpMedia = MediaRecord;
/** 단지 한 곳의 media(앱 '평형 정보' [평면도]·"주변 사업 조감도"와 같은 자료·같은 함수). A03 D283: engine/facts/records mediaRecord */
export function mediaOf(id: string, data: LinkCountData, planItems: readonly PlanOutlookItem[]): McpMedia {
  return mediaRecord(id, data.floorplans, data.future, planItems);
}

/**
 * P58 공시지가(D210): 자료 유무·연도(시작·끝)·출처(기관·데이터셋 id)·원문 주소·확인 상태(H-60)만. **값과 변동률 숫자는 넣지 않는다**
 * (값은 사용자 앱 화면에서 — 도구 설명 LAND_PRICE_TOOL_LINE). 앱 카드와 같은 규칙: 대표 필지(단지 자료의 대표 지번)에 값이 있을 때만 available.
 */
export type McpLandPrice = LandPriceRecord;
/** A03 D283: 사실 묶음과 같은 함수(engine/facts/records landPriceRecord) */
export function landPriceOf(id: string, data: LinkCountData): McpLandPrice | null {
  return landPriceRecord(id, data.landPrice);
}

/**
 * P60-2 D233 계획 모형(동별 3D) 요약: 단지 근처 계획 사업(계획대로 되면 목록과 같은 사업)마다 모형이 있는지·상세 단계·동 수(탑 수)·고시 최고층·층수 출처별 동 수·확인 상태·출처.
 * **좌표·바닥 모양·동별 높이는 넣지 않는다**(D230). 모형이 없으면 available false · lod 0(지금 지도의 육면체).
 */
export type McpPlanMassing = PlanMassingRecord;
/** A03 D283: engine/facts/records planMassingRecords */
export function planMassingOf(planItems: readonly PlanOutlookItem[], data: McpData): McpPlanMassing[] {
  return planMassingRecords(planItems, data.planModels);
}

/**
 * P62 D236·D237 가까운 역(최대 2곳, 서로 다른 역)까지 직선거리(m)·걷는 시간(분 = 거리 ÷ 분당 m 올림, 우회 계수 없음).
 * 기준점 = 단지 대표점(역 가까움 판정과 같은 점), 역 쪽 = 역 대표점. 돈 값이 아니라 숫자를 넣는다. 판정에는 쓰지 않는다(D171).
 */
export type McpTransit = TransitRecord;
/** A03 D283: 사실 묶음과 같은 함수(engine/facts/records transitRecord) */
export function transitOf(id: string, data: McpData): McpTransit | null {
  return transitRecord(id, data.transit);
}

/** P54 facts_for_ai + 목적(purpose)을 받았을 때만 purpose_view(그 목적에서 먼저 볼 규칙 — 해당하는 것만·최대 9개·한 줄 요약 틀 번호). P57 media(늘). P58 land_price(늘). P60-2 plan_massing(늘) */
export type FactsForAiOut = FactsForAi & { fees?: string; purpose_view?: McpPurposeView; media?: McpMedia; land_price?: McpLandPrice; plan_massing?: McpPlanMassing[]; transit?: McpTransit };
export type ComplexOut =
  | (ComplexFacts & { facts_for_ai: FactsForAiOut | null; dropped: DroppedOut[]; site_view?: SiteView; site_facts?: SiteFact[]; site_facts_as_of?: string | null })
  | { found: false; text: string };
export function getComplex(id: string, data: McpData, fields: FieldsInput = {}, purpose?: Purpose, answers?: AnswersInput): ComplexOut {
  const base = complexFacts(id, data);
  if (!base) return { found: false, text: '이 id의 단지를 찾지 못했어요' };
  const { entries, dropped, stationM } = fieldsToEntries(fields);
  let ctx: ComplexFactsContext | null = null;
  const facts = complexFactsForAi(id, entries, data, { stationM }, (c) => (ctx = c));
  // P54 목적(선택): 있으면 purpose_view(앱 카드 "나에게 중요한 것"과 같은 함수, 판정은 바뀌지 않음 — D171). 없거나 unset이면 P53 응답 그대로
  const c = ctx as ComplexFactsContext | null;
  // P57 media(조감도·평면도 출처 링크)는 목적과 상관없이 늘
  const lp = landPriceOf(id, data);
  const tr = transitOf(id, data);
  const withMedia: FactsForAiOut | null =
    facts && c
      ? { ...facts, fees: base.kind === '아파트' ? FEE_MCP_LINE_APT : FEE_MCP_LINE_OFFICETEL, media: mediaOf(id, data, c.planItems), ...(lp ? { land_price: lp } : {}), plan_massing: planMassingOf(c.planItems, data), ...(tr ? { transit: tr } : {}) }
      : facts;
  // DS10 S4(D531): 사이트 카드와 같은 색·n/m·최근 실거래가(리스트업 엔진 — 돈 없이)
  const site_view = data.master ? siteViewOf(id, siteListup(entries, listupDataOf(data.master, data.files.regulations), data.today), data.master.complexes.find((x) => x.cx_id === id)) : null;
  const siteBlock = site_view ? { site_view } : {};
  if (!withMedia || !c || !purpose || purpose === 'unset') return { ...base, ...siteBlock, facts_for_ai: withMedia, dropped };
  const pv = mcpPurposeView(
    purposeViewOf({
      purpose,
      result: c.result,
      // 돈 줄(가격)은 넣지 않는다 — MCP는 돈을 받지 않아 가격 줄이 원래 없지만 한 번 더 거른다
      prosCons: { ...c.prosCons, good: moneyFree(c.prosCons.good), short: moneyFree(c.prosCons.short) },
      facts: { areaRegs: areaRegsOf(data.files.regulations), redevelopment: redevelopmentOf(c.planItems), dongNotices: dongNoticesOf(data.files.gosi, base.dongCode) },
      file: data.persona ?? null,
      use: listingUse(c.sections),
      prefLabel: (pid) => PREFERENCES.find((p) => p.id === pid)?.label ?? pid,
      // P56 범주 답(검사를 거친 값만 — 연·월 없음)
      answers: answers ? (Object.fromEntries(Object.entries(answers).filter(([, v]) => typeof v === 'string')) as AnswerFacts) : undefined,
    }),
  );
  return { ...base, ...siteBlock, facts_for_ai: pv ? { ...withMedia, purpose_view: pv } : withMedia, dropped };
}

/** DS10 S4: get_complex + 사이트 단지별 사실 파일(허용 목록 — DS5 사실). 사실 파일을 못 읽으면 site_facts 없이 */
export async function getComplexWithFacts(id: string, data: McpData, fields: FieldsInput = {}, purpose?: Purpose, answers?: AnswersInput): Promise<ComplexOut> {
  const out = getComplex(id, data, fields, purpose, answers);
  if ('found' in out) return out;
  const urlId = data.master?.complexes.find((x) => x.cx_id === id)?.url_id;
  const file = urlId && data.readFacts ? await data.readFacts(urlId) : null;
  const site_facts = siteFactsOf(file);
  return site_facts.length ? { ...out, site_facts, site_facts_as_of: file?.built_at ?? null } : out;
}

// ── DS10 보충(D533) 기본 응답 줄이기: 기본은 요약(목표 4KB · 최대 8KB), 나머지는 detail: true일 때만 ──
/** 핵심 사실 틀(위에서부터, 최대 10줄). {b} = 최근 1년 매매가 가장 많은 평형대(없으면 추정 시세가 있는 첫 평형대) */
export const KEY_FACT_PATTERNS = [
  'price.est.{b}.p50',
  'trade.{b}.count_12m',
  'rent.{b}.jeonse_median',
  'transit.station.nearest',
  'transit.station.dist_m',
  'edu.school.assigned',
  'edu.school.dist_m',
  'reg.land-permit-seoul-apt',
  'redev.self',
  'complex.parking_per_household',
] as const;
export const KEY_FACTS_MAX = 10;
/** 핵심 사실 줄(키 패턴 순서)을 원래 사실 그대로 — DS10 S10 요약이 출처·기준일·확인 전을 함께 싣는다 */
export function keyFactRows(facts: readonly SiteFact[]): SiteFact[] {
  const ids = new Set(keyFactsOf(facts).map((f) => f.id));
  return facts.filter((f) => ids.has(f.id)).sort((a, b) => keyRank(a.id) - keyRank(b.id));
}
const keyRank = (id: string) => KEY_FACT_PATTERNS.findIndex((p) => new RegExp(`^${p.replace(/\./g, '\\.').replace('{b}', '[^.]+')}$`).test(id));
export function keyFactsOf(facts: readonly SiteFact[]): { id: string; value: unknown; unit?: string; status: string }[] {
  let band: string | null = null;
  let best = -1;
  for (const f of facts) {
    const m = /^trade\.([^.]+)\.count_12m$/.exec(f.id);
    if (m && typeof f.value === 'number' && f.value > best) [band, best] = [m[1]!, f.value];
  }
  band ??= facts.map((f) => /^price\.est\.([^.]+)\.p50$/.exec(f.id)?.[1]).find((b): b is string => !!b) ?? null;
  const out: { id: string; value: unknown; unit?: string; status: string }[] = [];
  for (const p of KEY_FACT_PATTERNS) {
    if (p.includes('{b}') && !band) continue;
    const f = facts.find((x) => x.id === p.replace('{b}', band ?? ''));
    if (f) out.push({ id: f.id, value: f.value, ...(f.unit ? { unit: f.unit } : {}), status: f.status });
  }
  return out.slice(0, KEY_FACTS_MAX);
}
export const COMPLEX_DETAIL_HINT =
  '더 필요하면 sections(facts 사실 전부 · conditions 조건 비교 · purpose 목적별 규칙 · plan 계획 사업 · media 조감도·평면도 · transit 가까운 역 · land_price 공시지가 유무)를 고르거나 detail: true(전부)를 주세요.';
/** DS10 S10(D539) get_complex에서 골라 더 받는 구역 */
export const COMPLEX_SECTIONS = ['facts', 'conditions', 'purpose', 'plan', 'media', 'transit', 'land_price'] as const;
export type ComplexSection = (typeof COMPLEX_SECTIONS)[number];
export const SectionsInputSchema = z.array(z.enum(COMPLEX_SECTIONS)).max(COMPLEX_SECTIONS.length).describe('요약에 더할 구역(여러 개 가능)');
/** 고른 구역만 전체 결과에서 꺼냄(새로 계산하지 않음) */
function sectionsOf(full: Exclude<ComplexOut, { found: false }>, sections: readonly ComplexSection[], book: SourceBook): Record<string, unknown> {
  const f = full.facts_for_ai;
  const out: Record<string, unknown> = {};
  for (const s of sections) {
    if (s === 'facts') out.facts = (full.site_facts ?? []).map((x) => factOut(x, book));
    else if (s === 'conditions' && f) out.conditions = { good: f.good, short: f.short, rules: f.rules, undetermined: f.undetermined, note: f.note };
    else if (s === 'purpose' && f?.purpose_view) out.purpose = f.purpose_view;
    else if (s === 'plan' && f) out.plan = { plan_outlook: f.plan_outlook, plan_massing: f.plan_massing ?? [] };
    else if (s === 'media' && f?.media) out.media = f.media;
    else if (s === 'transit' && f?.transit) out.transit = f.transit;
    else if (s === 'land_price' && f?.land_price) out.land_price = f.land_price;
  }
  return out;
}
export const COUNT_DETAIL_HINT = '예전 신호등 셈(counts·becauseOfEmpty·countWithLoan)은 detail: true를 주면 와요.';
export type ComplexSummaryOut =
  | ({
      id: string;
      name: string;
      dong: string;
      kind: string;
      builtYear: number | null;
      households: number | null;
      site_view?: SiteView;
      /** 핵심 사실(최대 10줄) — 값·단위·기준일·확인 전·자료 없음·출처 번호(sources 순서) */
      key_facts: FactOut[];
      sources: string[];
      site_facts_as_of: string | null;
      /** 사이트 단지 상세 링크(사용자가 눌러야 열림) */
      link?: string;
      dropped?: DroppedOut[];
      detail_hint: string;
    } & Record<string, unknown>)
  | { found: false; text: string };
/** get_complex 기본(요약, 4KB 안) — sections를 고르면 그 구역을 더하고, detail이면 지금처럼 전부 */
export async function getComplexForTool(
  id: string,
  data: McpData,
  fields: FieldsInput = {},
  purpose?: Purpose,
  answers?: AnswersInput,
  detail = false,
  origin: string | null = null,
  sections: readonly ComplexSection[] = [],
): Promise<ComplexOut | ComplexSummaryOut> {
  const full = await getComplexWithFacts(id, data, fields, purpose, answers);
  if (detail || 'found' in full) return full;
  const book = new SourceBook();
  const urlId = data.master?.complexes.find((x) => x.cx_id === id)?.url_id ?? toUrlId(id);
  const key_facts = keyFactRows(full.site_facts ?? []).map((f) => factOut(f, book));
  const more = sectionsOf(full, sections, book);
  return {
    id: full.id,
    name: full.name,
    dong: full.dong,
    kind: full.kind,
    builtYear: full.builtYear ?? null,
    households: full.households ?? null,
    ...(full.site_view ? { site_view: full.site_view } : {}),
    key_facts,
    ...more,
    sources: book.list,
    site_facts_as_of: full.site_facts_as_of ?? null,
    ...(origin && urlId ? { link: complexSiteLink(origin, urlId) } : {}),
    ...(full.dropped.length ? { dropped: full.dropped } : {}),
    detail_hint: COMPLEX_DETAIL_HINT,
  };
}
/** count_matching 기본(요약) — 사이트와 같은 셈(site_counts)만, detail이면 예전 셈도 */
export function countMatchingForTool(fields: FieldsInput, dong: string | null, data: LinkCountData, detail = false) {
  const full = countMatching(fields, dong, data);
  if (detail || !full.site_counts) return full;
  return { message: COUNT_FIRST_SENTENCE, scope: full.scope, scopeName: full.scopeName, site_counts: full.site_counts, site_note: full.site_note, dropped: full.dropped, note: full.note, detail_hint: COUNT_DETAIL_HINT };
}

/** 결과 객체의 모든 글에서 금지어 찾기(단지 이름·출처 제목 같은 고유명사 칸은 뺀다) */
export function forbiddenInResult(value: unknown): string[] {
  const skip = new Set(['name', 'title', 'dong', 'label', 'url', 'link']);
  const out: string[] = [];
  const walk = (v: unknown, key: string) => {
    if (typeof v === 'string') {
      if (!skip.has(key)) out.push(...mcpForbiddenIn(v));
    } else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  walk(value, '');
  return [...new Set(out)];
}

/** 버린 항목 이름(사람이 읽는 말) */
export const droppedLabel = (d: DroppedOut): string => `${conditionLabel(d.key)}: ${d.text}`;
