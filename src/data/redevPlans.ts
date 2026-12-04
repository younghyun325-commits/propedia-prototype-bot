/**
 * DS12-C C1(D598) 개발 계획 패널 자료 형식 — public/data/gangnam/redev/plans.json(build:redev가 만듦, 패널을 열 때만 받음).
 * 사업 하나에 화면이 쓰는 사실만: 지금 단계·단계 목록 자리 · 계획 숫자(출처 붙은 것만) · 지금까지(기준일 이전 날짜만) · 근거.
 * 숫자를 새로 계산하지 않는다(원자료·고시에 적힌 값 그대로). 사업 영향·끝나는 때·평가 말은 없다(D493).
 */
import { z } from 'zod';

export { REDEV_PLANS_PATH } from '../domain/redevelopmentStages';

const Num = z.strictObject({ value: z.number(), source: z.string(), page: z.number().int().nullable() }).nullable();

export const RedevPlanSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['재건축', '재개발', '정비사업']),
  /** 지금 단계 코드(단계 표 REDEV_STAGES) — 모르면 null */
  stage_code: z.string().nullable(),
  stage_date: z.string().nullable(),
  /** 지도 가운데(구역 경계 상자 가운데 또는 대표점) */
  center: z.tuple([z.number(), z.number()]).nullable(),
  /** 미래 사업 자료 id(구역 경계·계획 숫자가 있을 때) */
  future_id: z.string().nullable(),
  official_url: z.string().nullable(),
  /** 조감도·배치도 공식 기관 페이지(링크만 — 그림을 싣지 않음, 상세 박스와 같은 futureSourcesFor로 빌드 때 찾음) */
  rendering_url: z.string().nullable(),
  layout_url: z.string().nullable(),
  numbers: z.strictObject({
    floors: Num,
    households: Num,
    households_now: Num,
    buildings: Num,
    far: Num,
    bcr: Num,
  }),
  /** 지금까지(날짜 새것 먼저, 기준일 이후 날짜는 넣지 않음) */
  history: z.array(z.strictObject({ date: z.string(), text: z.string(), source: z.string() })),
  sources: z.array(z.strictObject({ id: z.string(), title: z.string(), date: z.string().nullable(), url: z.string().nullable() })),
});
export type RedevPlan = z.infer<typeof RedevPlanSchema>;

export const RedevPlansFileSchema = z.strictObject({
  _note: z.string(),
  as_of: z.string().nullable(),
  plans: z.array(RedevPlanSchema),
});
export type RedevPlansFile = z.infer<typeof RedevPlansFileSchema>;
