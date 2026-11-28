/**
 * P36 B 미래 사업·고시 등록함·조감도 권리 기록의 형식(zod). 스크립트만 쓴다 — 앱은 빌드 결과의 타입(src/data/future.ts)만 쓴다(tests/p36-bundle).
 *
 *  - data-src/future/<id>.yaml           미래 사업 하나(FutureProjectSchema)
 *  - data-src/manual/gosi-inbox.yaml      고시 등록함(InboxSchema)
 *  - data-src/manual/renderings.yaml      조감도 권리 기록(RenderingsSchema)
 *
 * 숫자는 모두 { value, source, page } — 숫자 하나하나에 출처(sources[].id)와 원문 쪽 번호를 붙인다(D30 잠정).
 * 검토는 사업 단위 review { status: 검토 전 | 검토 끝, by, on }(regulations.yaml의 verified·verifiedOn·verifiedBy와 같은 짝 규칙, D31 잠정).
 * 이 파일의 형식 검사가 통과해도 서로 맞는지(출처 id·등록함·단계 목록·도형·철거 id)는 validate.ts가 본다.
 */
import { z } from 'zod';
import { PROJECT_KINDS } from '../../src/domain/projectStages';

export const DateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '날짜는 YYYY-MM-DD');
export const SlugId = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id는 영문 소문자·숫자·하이픈');
const BjdCode = z.string().regex(/^\d{10}$/, '법정동 코드는 10자리');

export const REVIEW_STATUSES = ['검토 전', '검토 끝'] as const;
export const PRECISIONS = ['A', 'B', 'C'] as const;
export const SOURCE_TYPES = ['gosi', 'notice', 'permit', 'press'] as const;
/** 등록함 연결이 반드시 있어야 하는 출처 종류 */
export const SOURCE_TYPES_NEED_INBOX = ['gosi', 'notice', 'permit'] as const;
export const GEOMETRY_RIGHTS = ['공공누리 1유형', '공공누리 4유형', '고시 원문', '직접 작성'] as const;
export const ENVELOPE_FIELDS = ['max_floors', 'height_m', 'far_percent', 'bcr_percent', 'households', 'area_m2'] as const;
export type EnvelopeField = (typeof ENVELOPE_FIELDS)[number];

/** P41 A-3 숫자 메모 글자 수 상한 */
export const NUMBER_NOTE_MAX = 40;

/** 출처가 붙은 숫자. kind는 용적률의 기준·허용·상한처럼 같은 숫자의 종류(사람이 고른 것) */
export const SourcedNumberSchema = z.strictObject({
  value: z.number({ error: '숫자 값(value)이 없어요' }).positive('값은 0보다 커야 해요'),
  source: z.string({ error: '숫자에 출처(source)가 없어요' }).min(1, '숫자에 출처(source)가 없어요'),
  page: z.number({ error: '숫자에 원문 쪽(page)이 없어요' }).int().positive('숫자에 원문 쪽(page)이 없어요'),
  kind: z.string().min(1).optional(),
  /** P41 A-3(D64): 숫자 옆 짧은 메모(쉬운 말, 40자 이하). 예: 은마 세대수 "건축위원회 심의에서 최종 결정" */
  note: z.string().trim().min(1, '메모(note)가 비어 있어요').max(NUMBER_NOTE_MAX, `메모(note)는 ${NUMBER_NOTE_MAX}자 이하로 써 주세요`).optional(),
});
export type SourcedNumber = z.infer<typeof SourcedNumberSchema>;

export const ReviewSchema = z
  .strictObject({
    status: z.enum(REVIEW_STATUSES, { error: `review.status는 ${REVIEW_STATUSES.join(' | ')} 중 하나` }),
    by: z.string().min(1).nullable(),
    on: DateStr.nullable(),
  })
  .superRefine((r, ctx) => {
    if (r.status === '검토 끝' && (!r.by || !r.on)) ctx.addIssue({ code: 'custom', message: '검토 끝인데 by·on이 비었어요' });
    if (r.status === '검토 전' && (r.by || r.on)) ctx.addIssue({ code: 'custom', message: '검토 전인데 by·on이 있어요' });
  });

export const ProjectSourceSchema = z.strictObject({
  id: z.string().min(1),
  type: z.enum(SOURCE_TYPES),
  gosi_ref: z.string().min(1).nullable().optional(),
  title: z.string().min(1),
  date: DateStr,
  /** P37 A-3: 저장소 기록에 원문 주소가 없으면 null(지어내지 않음 — validate가 경고, 카드는 쪽 번호를 글로만) */
  url: z.url().nullable(),
});

const nullableNum = SourcedNumberSchema.nullable().optional();

export const FutureProjectSchema = z.strictObject({
  id: SlugId,
  name: z.string().min(1),
  kind: z.enum(PROJECT_KINDS),
  stage: z.string().min(1),
  precision: z.enum(PRECISIONS),
  dong_codes: z.array(BjdCode).min(1),
  sources: z.array(ProjectSourceSchema).min(1, '출처가 하나 이상 있어야 해요'),
  geometry: z.strictObject({
    /** data-src/future/ 기준 상대 경로(geometry/<id>.geojson). 아직 없으면 null(A 수준이면 자료 대기) */
    file: z.string().min(1).nullable(),
    /** 출처 id 또는 existing-layer:<레이어 이름> */
    source: z.string().min(1),
    rights: z.enum(GEOMETRY_RIGHTS),
    traced_by: z.strictObject({ by: z.string().min(1), on: DateStr }).nullable(),
  }),
  envelope: z.strictObject({
    max_floors: nullableNum,
    height_m: nullableNum,
    far_percent: nullableNum,
    bcr_percent: nullableNum,
    households: nullableNum,
    area_m2: nullableNum,
  }),
  buildings: z.array(
    z.strictObject({ id: SlugId, footprint_file: z.string().min(1), floors: SourcedNumberSchema, height_m: nullableNum }),
  ),
  demolish: z.array(z.string().min(1)),
  /** P42 A-0 철거 목록의 근거(출처 id·쪽). 없으면 null(옛 사업 파일은 칸이 없음) */
  demolish_basis: z.strictObject({ source: z.string().min(1), page: z.number().int().positive() }).nullable().optional(),
  renderings: z.array(z.string().min(1)),
  review: ReviewSchema,
});
export type FutureProject = z.infer<typeof FutureProjectSchema>;

export const INBOX_ISSUERS = ['서울특별시', '강남구', '국토교통부', '기타'] as const;
export const INBOX_KINDS = ['결정고시', '열람공고', '인가고시', '기타'] as const;
export const InboxEntrySchema = z.strictObject({
  id: SlugId,
  gosi_no: z.string().min(1),
  date: DateStr,
  issuer: z.enum(INBOX_ISSUERS),
  kind: z.enum(INBOX_KINDS),
  title: z.string().min(1),
  /** 원문이 있는 게시 페이지(P37 A-3: 저장소 기록에 주소가 없으면 null — 지어내지 않고 future:check가 경고) */
  url: z.url().nullable(),
  /** (선택) 파일 직링크 — gosi:fetch가 이 주소 하나만 받는다 */
  pdf_url: z.url().nullable(),
  pdf_file: z.string().regex(/^data-src\/raw\/gosi\/[a-z0-9-]+\.pdf$/, 'pdf_file은 data-src/raw/gosi/<id>.pdf'),
  /** gosi:extract가 처음 읽을 때 채운다. 이미 있는데 파일 해시가 다르면 멈춘다 */
  pdf_sha256: z.string().regex(/^[0-9a-f]{64}$/).nullable(),
  projects: z.array(SlugId),
  dong_codes: z.array(BjdCode),
  added: z.strictObject({ by: z.string().min(1), on: DateStr }),
});
export type InboxEntry = z.infer<typeof InboxEntrySchema>;
export const InboxSchema = z.array(InboxEntrySchema).nullable().transform((x) => x ?? []);

export const RENDERING_RIGHTS = ['link_only', 'kogl_1', 'permission'] as const;
export const RenderingSchema = z.strictObject({
  id: SlugId,
  project: SlugId,
  title: z.string().min(1),
  publisher: z.string().min(1),
  url: z.url(),
  /** P57 원문 날짜(페이지에 없으면 null) */
  date: DateStr.nullable(),
  rights: z.enum(RENDERING_RIGHTS),
  permission: z
    .strictObject({ by: z.string().nullable(), on: DateStr.nullable(), scope: z.string().nullable(), proof_file: z.string().nullable() })
    .nullable(),
  /** public/renderings/<file> (kogl_1·permission만) */
  image: z.string().regex(/^public\/renderings\/[^/]+$/, 'image는 public/renderings/<파일>').nullable(),
  caption_note: z.string().min(1),
  /** P57 D199 누가 넣었나(옛 기록은 칸이 없어 younghyun) */
  added_by: z.enum(['younghyun', 'claude']).default('younghyun'),
  /** P57 영현 님이 확인했나(옛 기록은 칸이 없어 true). P63-0 D242 claude가 넣은 기록을 true로 하려면 confirmed_by·checked_on을 함께 */
  confirmed: z.boolean().default(true),
  /** P63-0 D242 확인한 사람(영현만) */
  confirmed_by: z.string().min(1).nullable().optional(),
  /** P63-0 D242 확인한 날(오늘 이후 실패) */
  checked_on: DateStr.nullable().optional(),
  /** P57 Claude가 웹 검색으로 찾은 날(영현 기록은 null·없음) */
  found_on: DateStr.nullable().optional(),
  /** P57 등록 도우미가 넣은 날(옛 기록은 없음) */
  added_on: DateStr.optional(),
});
export type Rendering = z.infer<typeof RenderingSchema>;
export const RenderingsSchema = z.array(RenderingSchema).nullable().transform((x) => x ?? []);

/** zod 오류 → 한 줄씩 */
export function issuesOf(e: z.ZodError, prefix: string): string[] {
  return e.issues.map((i) => `${prefix}${i.path.length ? ` ${i.path.join('.')}` : ''}: ${i.message}`);
}
