/**
 * P18 C-2 중개사무소 등록 정보(public/data/gangnam/brokers.json)와 법정동 인접(bjd-adjacency.json) 스키마.
 * scripts/brokers/build.ts와 앱이 같이 쓴다. 점수·평점·순위 필드는 두지 않는다(strictObject).
 */
import { z } from 'zod';

/**
 * brokers.json 행(이름·전화와 연결에 쓰는 값). gzip 80KB를 넘어 대표자·주소·상태는 사전 파일(brokers-detail.json)로 나눴다.
 * id = 등록번호(reg_no).
 */
export const BrokerCoreSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string(),
  phone: z.string().nullable(),
  bjd_code: z.string().regex(/^\d{10}$/),
  pnu: z.string().regex(/^\d{19}$/).nullable(),
  lon: z.number().nullable(),
  lat: z.number().nullable(),
});
export type BrokerCore = z.infer<typeof BrokerCoreSchema>;

/** 화면에서 쓰는 사무소(두 파일을 합친 것, mergeBrokers) */
export interface Broker extends BrokerCore {
  reg_no: string;
  rep_name: string | null;
  address: string;
  status: string;
}

/** brokers-detail.json: id → [대표자|null, 주소, 상태] */
export const BROKER_DETAIL_FIELDS = ['rep_name', 'address', 'status'] as const;
export const BrokerDetailsFileSchema = z.strictObject({
  generated_at: z.string(),
  fields: z.tuple([z.literal('rep_name'), z.literal('address'), z.literal('status')]),
  details: z.record(z.string(), z.tuple([z.string().nullable(), z.string(), z.string()])),
});
export type BrokerDetailsFile = z.infer<typeof BrokerDetailsFileSchema>;

/** 두 파일 → 사무소 목록. 사전에 없는 id는 주소 '' (화면에서 "주소 정보 없음") */
export function mergeBrokers(core: readonly BrokerCore[], det: BrokerDetailsFile | null): Broker[] {
  return core.map((c) => {
    const d = det?.details[c.id];
    return { ...c, reg_no: c.id, rep_name: d?.[0] ?? null, address: d?.[1] ?? '', status: d?.[2] ?? '' };
  });
}

export const BrokersFileSchema = z.strictObject({
  generated_at: z.string(),
  status: z.enum(['ok', 'unavailable']),
  reason: z.string().nullable(),
  source: z
    .strictObject({ title: z.string(), url: z.string(), fetched_at: z.string() })
    .nullable(),
  /** 기준일(받은 날, 서울 시각) */
  source_as_of: z.string().nullable(),
  terms: z.string().nullable(),
  /** 사무소 좌표 출처: 원자료 X·Y(UTM-K) → WGS84. 지오코더·GIS 건물 중심점이 아니다(P5.2 좌표 검사 예외, 테스트) */
  coord_source: z.literal('source_xy_utmk'),
  counts: z.strictObject({
    kept: z.number(),
    with_rep_name: z.number(),
    with_phone: z.number(),
    with_coords: z.number(),
    with_pnu: z.number(),
    raw_gangnam: z.number(),
  }),
  excluded: z.strictObject({
    not_open: z.number(),
    not_open_by_status: z.record(z.string(), z.number()),
    disposition: z.number(),
    outside_sgg: z.number(),
    no_address: z.number(),
    duplicate_reg_no: z.number(),
  }),
  fields_note: z.string().nullable(),
  brokers: z.array(BrokerCoreSchema),
});
export type BrokersFile = z.infer<typeof BrokersFileSchema>;

export const BjdAdjacencyFileSchema = z.strictObject({
  generated_at: z.string(),
  source: z.string(),
  tolerance_m: z.number(),
  adjacency: z.record(z.string(), z.array(z.string())),
});
export type BjdAdjacencyFile = z.infer<typeof BjdAdjacencyFileSchema>;

/**
 * tel: 링크 값. 원자료 전화 칸에 메모·여러 번호가 섞인 경우가 있어(예: "557-7677(15.06.22.변경)") 첫 번째 번호만 쓴다.
 * 화면 표시는 원문 그대로(값을 바꾸지 않음). 번호 모양이 없으면 null(링크 없이 글자만).
 */
export function telHref(phone: string | null): string | null {
  if (!phone) return null;
  const m = /(?:0\d{1,2}-?)?\d{3,4}-?\d{4}/.exec(phone);
  return m ? `tel:${m[0].replace(/-/g, '')}` : null;
}
