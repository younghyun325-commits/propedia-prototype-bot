/**
 * P62 D236·D237 public/data/gangnam/complex-transit.json 형식(build:station이 complex-station.json과 함께 만들고, 단지 카드·MCP·테스트가 읽는다).
 * 단지마다 가까운 지하철역 최대 2곳(서로 다른 역)까지 직선거리(m)와 걷는 시간(분 = 거리 ÷ 분당 m 올림, 우회 계수 없음).
 * 기준점은 "역 가까움" 칩과 같은 단지 대표점(complex-points.json — D237), 역은 역 대표점(출입구 자료가 저장소에 없음).
 * 첫 역은 complex-station.json과 같은 역·같은 m(테스트). 첫 역이 2 km 밖이면 역 없이 beyond_2km true. 실행 시각 칸 없음(멱등).
 * 첫 화면에서 받지 않는다 — 단지 카드를 열 때 한 번(createJsonLoader).
 */
import { z } from 'zod';

export const TransitStationSchema = z.strictObject({
  station_id: z.string(),
  name: z.string(),
  line: z.string(),
  m: z.number().int().min(0),
  min: z.number().int().min(1),
});
export const TransitRowSchema = z.strictObject({
  stations: z.array(TransitStationSchema).max(2),
  beyond_2km: z.boolean(),
});
export const ComplexTransitFileSchema = z.strictObject({
  method: z.literal('straight_line'),
  /** 기준점 = 단지 대표점(역 가까움 칩과 같은 점, complex-points.json) */
  from: z.literal('complex_point'),
  /** 역 쪽 점 = 역 대표점(출입구 자료 없음) */
  to: z.enum(['station_center', 'entrance']),
  walk_m_per_min: z.number().positive(),
  max_m: z.number().positive(),
  source: z.strictObject({ file: z.string(), title: z.string(), dataset_id: z.string().nullable(), as_of: z.string(), license: z.string().nullable() }),
  complexes: z.record(z.string(), TransitRowSchema),
});
export type TransitStation = z.infer<typeof TransitStationSchema>;
export type TransitRow = z.infer<typeof TransitRowSchema>;
export type ComplexTransitFile = z.infer<typeof ComplexTransitFileSchema>;

export const COMPLEX_TRANSIT_URL = '/data/gangnam/complex-transit.json';
