/**
 * P47 A-1 public/data/gangnam/complex-station.json 형식(build:station이 만들고 앱·MCP·테스트가 읽는다).
 * 단지마다 가장 가까운 지하철역(역 대표점)까지 직선거리(m, 교육 거리와 같은 반올림). 실행 시각 칸 없음(멱등).
 */
import { z } from 'zod';

export const ComplexStationRowSchema = z.strictObject({
  station_id: z.string(),
  name: z.string(),
  line: z.string(),
  m: z.number().int().min(0),
});
export const ComplexStationFileSchema = z.strictObject({
  basis: z.literal('straight_line'),
  point: z.enum(['station_center', 'entrance']),
  source: z.strictObject({ file: z.string(), title: z.string(), dataset_id: z.string().nullable(), as_of: z.string(), license: z.string().nullable() }),
  /** 자료에 강남구 밖 역이 있는지(구 경계 근처 단지의 가장 가까운 역이 밖일 수 있음) */
  outside_gu_stations: z.boolean(),
  station_count: z.number().int().min(0),
  complexes: z.record(z.string(), ComplexStationRowSchema),
});
export type ComplexStationRow = z.infer<typeof ComplexStationRowSchema>;
export type ComplexStationFile = z.infer<typeof ComplexStationFileSchema>;
