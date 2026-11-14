/**
 * P8 B 계획·사업 고시 근거(public/data/gangnam/gosi.json) zod 스키마.
 * scripts/import-gosi.ts(생성·검증)와 화면(S12, Ctrl K 단지 요약, /dev/gosi)이 같이 쓴다.
 *
 * 프로토타입(propedia-pretotype)이 이미 추출·검증한 결과를 옮기기만 한다. 문서를 다시 읽거나 고쳐 쓰지 않는다
 * (summary에 쓰면 안 되는 말이 있으면 null로 바꾸는 것만 한다). 좌표·쪽 이미지·검수 대기 목록은 가져오지 않는다.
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
  doc_id: z.string().regex(/^D\d+$/),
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
  /** 빌드 날짜(built_on) 기준. 마감일 당일까지 open */
  status: z.enum(['open', 'ended']),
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

export const ComplexLinkSchema = z.strictObject({
  complex_id: z.string().min(1),
  project_key: z.string().min(1),
  link_basis: LinkBasisSchema,
  pnu: PnuSchema,
});
export type ComplexLink = z.infer<typeof ComplexLinkSchema>;

export const GosiFileSchema = z.strictObject({
  generated_at: z.string().min(1),
  /** 기한 상태(open·ended)를 정한 날짜 */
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
  excluded: z.strictObject({
    evidence_fail: z.number().int().nonnegative(),
    needs_review: z.number().int().nonnegative(),
    background_unranked: z.number().int().nonnegative(),
  }),
});
export type GosiFile = z.infer<typeof GosiFileSchema>;

/** 화면 문구: 단지 ↔ 사업 연결 근거 */
export const LINK_BASIS_TEXT: Record<LinkBasis, string> = {
  parcel_table: '고시의 필지 목록에 있는 필지',
  map_reading: '고시 도면을 보고 읽은 필지(검수 전, 구역 경계는 확인 안 됨)',
  representative_only: '고시의 대표 지번과 같은 필지(구역 전체 경계는 확인 안 됨)',
};

export const TIER_CLASS_LABEL: Record<'a' | 'b' | 'c', string> = {
  a: '효력 고시',
  b: '수치 기준',
  c: '구·권역 방향',
};
