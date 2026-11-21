/**
 * P8 B 계획·사업 고시 근거(public/data/gangnam/gosi.json) zod 스키마.
 * scripts/import-gosi.ts(생성·검증)와 화면(S12, Ctrl K 단지 요약, /dev/gosi)이 같이 쓴다.
 *
 * 프로토타입(propedia-pretotype)이 이미 추출·검증한 결과를 옮기기만 한다. 문서를 다시 읽거나 고쳐 쓰지 않는다
 * (summary에 쓰면 안 되는 말이 있으면 null로 바꾸는 것만 한다). 좌표·쪽 이미지는 가져오지 않는다.
 * P9: 검수 필요 항목은 pending_review[]로 따로 두고(쪽 이미지는 경로 문자열만), 사람이 data-src/manual/gosi-review.yaml에
 * accept한 항목만 items[]로 올린다(review.state manual_accepted). 기한 상태(upcoming·open·ended)는 화면을 보는 날짜로 계산한다.
 * 고시 내용은 근거로 보여 줄 뿐, 가격·정렬에 점수로 섞지 않는다.
 */
import { z } from 'zod';
import { BjdCodeSchema, PnuSchema } from './gangnam';

const DateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const ScopeTypeSchema = z.enum(['SIDO', 'SGG', 'SAENGHWAL', 'BJD', 'PARCEL']);
export type ScopeType = z.infer<typeof ScopeTypeSchema>;

/**
 * 항목을 법정동에 붙인 방식
 * - sgg_all: 강남구 전체 법정동(SGG)
 * - saenghwal: 같은 지역생활권 법정동(SAENGHWAL, seed/bjd_codes.csv의 saenghwal)
 * - bjd: 법정동 코드 그대로(BJD)
 * - parcel_prefix: 필지 PNU 앞 10자리(PARCEL)
 * - city_wide: 법정동에 붙이지 않고 따로 모음(SIDO)
 */
export const ScopeBasisSchema = z.enum([
  'sgg_all',
  'saenghwal',
  'bjd',
  'parcel_prefix',
  'city_wide',
]);
export type ScopeBasis = z.infer<typeof ScopeBasisSchema>;

/** 단지 ↔ 사업 연결 근거 */
export const LinkBasisSchema = z.enum(['parcel_table', 'map_reading', 'representative_only']);
export type LinkBasis = z.infer<typeof LinkBasisSchema>;

export const GosiDocumentSchema = z.strictObject({
  /** 프로토타입 문서 D<n>, P36 고시 등록함 문서 DI-<등록함 id> */
  doc_id: z.string().regex(/^D\d+$|^DI-[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z.string().min(1),
  short_title: z.string().nullable(),
  doc_kind: z.string().nullable(),
  issuer: z.string().nullable(),
  gosi_no: z.string().nullable(),
  published_at: DateStr.nullable(),
  /** 문서를 받은 곳 이름(강남구 구보 등) */
  source_name: z.string().nullable(),
  /** 원문 링크. 프로토타입에 없으면 null */
  source_url: z.string().url().nullable(),
  extracted_at: z.string(),
  /** P36 D-3 고시 등록함(data-src/manual/gosi-inbox.yaml)에서 온 문서. 프로토타입 문서에는 없다 */
  origin: z.literal('inbox').optional(),
  /** P36 D-3 연결된 미래 사업 id(data-src/future/<id>.yaml). 화면에서 쓰는 것은 P37 */
  project_ids: z.array(z.string()).optional(),
});
export type GosiDocument = z.infer<typeof GosiDocumentSchema>;

export const GosiItemSchema = z.strictObject({
  item_key: z.string().min(1),
  doc_id: z.string(),
  item_type: z.string(),
  /** 원문 제목(고유 원문, 금지어 검사 제외) */
  title: z.string().min(1),
  /** 프로토타입이 쓴 요약. 쓰면 안 되는 말이 있으면 null */
  summary: z.string().nullable(),
  tier: z.enum(['applies', 'background']),
  /** a 효력 고시 / b 수치 기준 / c 구·권역 방향 (background는 null) */
  tier_class: z.enum(['a', 'b', 'c']).nullable(),
  effective_from: DateStr.nullable(),
  effective_to: DateStr.nullable(),
  target_note: z.string().nullable(),
  pdf_page: z.number().int().positive(),
  /** 원문 근거 문장(그대로) */
  evidence: z.string().min(1),
  scope_type: ScopeTypeSchema,
  scope_ref: z.array(z.string()),
  scope_note: z.string().nullable(),
  scope_basis: ScopeBasisSchema,
  /** 펼친 법정동(city_wide면 빈 배열) */
  bjd_codes: z.array(BjdCodeSchema),
  /** P9 A-3 사람 검수로 올린 항목이면 그 기록. 프로토타입 검증만 거친 항목은 null */
  review: z
    .strictObject({
      state: z.literal('manual_accepted'),
      checked_on: DateStr,
      note: z.string(),
      fixed: z.boolean(),
    })
    .nullable(),
});
export type GosiItem = z.infer<typeof GosiItemSchema>;

export const GosiDeadlineSchema = z.strictObject({
  kind: z.string(),
  title: z.string(),
  starts_on: DateStr.nullable(),
  due_on: DateStr,
  how_to_submit: z.string().nullable(),
  places: z.array(z.string()),
  evidence: z.string().nullable(),
  pdf_page: z.number().int().nullable(),
});
export type GosiDeadline = z.infer<typeof GosiDeadlineSchema>;

export const GosiProjectSchema = z.strictObject({
  project_key: z.string().min(1),
  name: z.string().min(1),
  aliases: z.array(z.string()),
  project_type: z.string(),
  track: z.string(),
  bjd_code: BjdCodeSchema,
  sub_stage_code: z.string(),
  /** 단계 이름표(stage_templates). 없으면 null(화면은 코드만) */
  stage_label: z.string().nullable(),
  /** 단계 근거 문서 날짜 */
  stage_as_of: DateStr,
  sub_status: z.string().nullable(),
  stage_note: z.string().nullable(),
  area_m2: z.number().positive().nullable(),
  location_text: z.string().nullable(),
  land_use: z.string().nullable(),
  deadlines: z.array(GosiDeadlineSchema),
  related_history: z.array(
    z.strictObject({
      label: z.string(),
      date: DateStr.nullable(),
      gosi_no: z.string().nullable(),
      evidence: z.string().nullable(),
      pdf_page: z.number().int().nullable(),
    }),
  ),
  /** 고시에 적힌 수치(근거 확인된 것만) */
  facts: z.array(
    z.strictObject({
      label: z.string(),
      value: z.union([z.string(), z.number()]).nullable(),
      unit: z.string().nullable(),
      evidence: z.string(),
      pdf_page: z.number().int().nullable(),
    }),
  ),
  /** 단계 근거 문서 */
  doc_id: z.string(),
});
export type GosiProject = z.infer<typeof GosiProjectSchema>;

/** P9 A-3 검수 대기 항목(프로토타입 applicability_rules.needs_review + review_queue) */
export const PendingReviewSchema = z.strictObject({
  /** item_key(applicability_rules) */
  key: z.string().min(1),
  /** 프로토타입 항목 유형(policy·plan·notice·stat) */
  item_type: z.string(),
  /** 검수 목록 유형(review_queue.item_type: vision_item·scope_uncertain 등). 없으면 null */
  review_kind: z.string().nullable(),
  /** 원문 제목(그대로) */
  title: z.string().min(1),
  /** 검수가 필요한 사유(프로토타입 review_queue.reason) */
  reason: z.string(),
  /** 원문 근거 문장(그대로) */
  evidence: z.string().min(1),
  doc_id: z.string(),
  doc_title: z.string().nullable(),
  gosi_no: z.string().nullable(),
  published_at: DateStr.nullable(),
  pdf_page: z.number().int().positive(),
  /** 프로토타입 쪽 이미지 경로 문자열(예: /pages/D2/p012.jpg). 이미지는 가져오지 않는다 */
  page_path: z.string().nullable(),
  /** 프로토타입 review_queue.proposed(현재 값·고칠 수 있는 칸). 없으면 null */
  proposed: z.record(z.string(), z.unknown()).nullable(),
  tier: z.enum(['applies', 'background']),
  scope_type: ScopeTypeSchema,
  scope_ref: z.array(z.string()),
});
export type PendingReview = z.infer<typeof PendingReviewSchema>;

export const ComplexLinkSchema = z.strictObject({
  complex_id: z.string().min(1),
  project_key: z.string().min(1),
  link_basis: LinkBasisSchema,
  pnu: PnuSchema,
  /** P9 A-8 프로토타입 필지 검수(project_parcels.verified). 대표 지번만이면 false */
  verified: z.boolean(),
});
export type ComplexLink = z.infer<typeof ComplexLinkSchema>;

/**
 * P10 A-6 고시 데이터가 얼마나 들어왔는지(얇다는 사실을 화면에 적는다).
 * dongs_with_items = 그 동에만 붙은 applies 항목(강남구 전체·시 전체 제외) 또는 사업이 하나 이상인 동 수.
 */
export const GosiCoverageSchema = z.strictObject({
  documents: z.number().int().nonnegative(),
  items_applies: z.number().int().nonnegative(),
  dongs_with_items: z.number().int().nonnegative(),
  dongs_total: z.number().int().nonnegative(),
  projects: z.number().int().nonnegative(),
  pending_review: z.number().int().nonnegative(),
});
export type GosiCoverage = z.infer<typeof GosiCoverageSchema>;

export const GosiFileSchema = z.strictObject({
  generated_at: z.string().min(1),
  /** 가져온 날짜(서울). 기한 상태는 이 날짜가 아니라 화면을 보는 날짜로 계산한다(deadlineState) */
  built_on: DateStr,
  source: z.strictObject({
    repo: z.string(),
    commit: z.string().nullable(),
    extracted_at: z.strictObject({ from: z.string(), to: z.string() }),
    db_build_at: z.string().nullable(),
    /** 단계 이름표를 찾은 곳(없으면 null) */
    stage_labels_from: z.string().nullable(),
  }),
  documents: z.array(GosiDocumentSchema),
  items: z.array(GosiItemSchema),
  projects: z.array(GosiProjectSchema),
  by_bjd: z.record(
    BjdCodeSchema,
    z.strictObject({ item_keys: z.array(z.string()), project_keys: z.array(z.string()) }),
  ),
  city_wide: z.array(z.string()),
  complex_links: z.array(ComplexLinkSchema),
  /** P9 A-3 검수 대기(items[]에 넣지 않음) */
  pending_review: z.array(PendingReviewSchema),
  /** P10 A-6 (없으면 화면이 gosiCoverage로 계산) */
  coverage: GosiCoverageSchema.optional(),
  excluded: z.strictObject({
    evidence_fail: z.number().int().nonnegative(),
    /** 검수 대기로 남은 항목 수(= pending_review 길이) */
    needs_review: z.number().int().nonnegative(),
    background_unranked: z.number().int().nonnegative(),
    /** gosi-review.yaml에서 reject한 항목 */
    manual_rejected: z.number().int().nonnegative(),
  }),
  /** 검수 양식 반영 결과 */
  review: z.strictObject({
    /** 양식 파일 경로(없으면 null) */
    file: z.string().nullable(),
    accepted: z.number().int().nonnegative(),
    rejected: z.number().int().nonnegative(),
    skipped: z.number().int().nonnegative(),
  }),
});
export type GosiFile = z.infer<typeof GosiFileSchema>;

/** 화면 문구: 단지 ↔ 사업 연결 근거(P9 A-8 map_reading 정식 값, verified 분기는 linkBasisText) */
export const LINK_BASIS_TEXT: Record<LinkBasis, string> = {
  parcel_table: '고시의 필지 목록에 있는 필지예요',
  map_reading: '고시 도면을 보고 읽은 필지예요(검수 전)',
  representative_only: '고시의 대표 지번과 같은 필지예요(구역 전체 경계는 확인 안 됨)',
};
/** 검수가 끝난 필지(verified)면 근거와 상관없이 필지 목록과 같은 필지 */
export const LINK_VERIFIED_TEXT = '고시의 필지 목록과 같은 필지예요';

export function linkBasisText(l: { link_basis: LinkBasis; verified: boolean }): string {
  return l.verified ? LINK_VERIFIED_TEXT : LINK_BASIS_TEXT[l.link_basis];
}

/** P9 A-5 기한 상태: 화면을 보는 날짜(today, YYYY-MM-DD) 기준. 시작 전 upcoming, 마감일 당일까지 open, 다음 날부터 ended */
export type DeadlineState = 'upcoming' | 'open' | 'ended';
export function deadlineState(
  d: { starts_on: string | null; due_on: string },
  today: string,
): DeadlineState {
  if (d.starts_on && today < d.starts_on) return 'upcoming';
  return today <= d.due_on ? 'open' : 'ended';
}

export const TIER_CLASS_LABEL: Record<'a' | 'b' | 'c', string> = {
  a: '효력 고시',
  b: '수치 기준',
  c: '구·권역 방향',
};

/** P10 A-6 coverage 계산(import:gosi와 화면이 같이 쓴다). dongsTotal = 강남구 법정동 수 */
export function gosiCoverage(
  f: Pick<GosiFile, 'documents' | 'items' | 'projects' | 'by_bjd' | 'pending_review'>,
  dongsTotal: number,
): GosiCoverage {
  const applies = f.items.filter((i) => i.tier === 'applies');
  const dongOnly = new Set(
    applies
      .filter((i) => i.scope_basis !== 'sgg_all' && i.scope_basis !== 'city_wide')
      .map((i) => i.item_key),
  );
  const dongs = Object.entries(f.by_bjd).filter(
    ([, v]) => v.item_keys.some((k) => dongOnly.has(k)) || v.project_keys.length > 0,
  ).length;
  return {
    documents: f.documents.length,
    items_applies: applies.length,
    dongs_with_items: dongs,
    dongs_total: dongsTotal,
    projects: f.projects.length,
    pending_review: f.pending_review.length,
  };
}

/** S12 열 머리·하단 고지 한 줄 */
export function gosiCoverageLine(c: GosiCoverage): string {
  return `지금 들어온 고시는 강남구 문서 ${c.documents}건이에요. ${c.dongs_total}개 동 중 ${c.dongs_with_items}개 동에 항목이 붙어 있어요. 고시가 없는 동은 '자료 없음'이며 '해당 사항이 없다'는 뜻이 아니에요.`;
}

export const GOSI_NO_DATA_TEXT = '자료 없음';
