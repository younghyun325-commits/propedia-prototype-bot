/** /data/gangnam/*.json(강남구 단지·실거래 화면용 결과물) 파일별 1회 로드·캐시 */
import { createJsonLoader } from './loadJson';
import {
  ComplexesFileSchema,
  GangnamStatsSchema,
  OfficetelsFileSchema,
  PresaleFileSchema,
  RentsFileSchema,
  SalesFileSchema,
} from './gangnam';
import { EstimatesFileSchema, IndexFileSchema, OfficialSummaryPublicSchema } from './estimates';
import { OfficetelRentFileSchema, RentCompareFileSchema } from './rentCompare';
import { OfficetelComplexesFileSchema, OfficetelEstimatesFileSchema } from './officetel';
import { GosiFileSchema } from './gosi';
import { RentRangesFileSchema } from './rentRanges';
import { ComplexEducationFileSchema, SchoolZonesFileSchema } from './education';
import { BjdAdjacencyFileSchema, BrokerDetailsFileSchema, BrokersFileSchema } from './brokers';
import { ComplexBuildingsFileSchema, ComplexUnitsFileSchema } from './buildings';
import { ComplexStationFileSchema } from './station';
import { ComplexPointsFileSchema } from './complexPoints';
import { z } from 'zod';

/** P14 A-3 사람이 정한 단지 대표 PNU·지도 연결(결정된 것만, build:pnu-overrides) */
export const PnuOverridesFileSchema = z.object({
  source: z.string(),
  entries: z.number(),
  overrides: z.array(
    z.object({ complex_id: z.string(), pnu: z.string().regex(/^11680\d{14}$/).optional(), originId: z.string().nullable().optional() }),
  ),
});
export type PnuOverridesFile = z.infer<typeof PnuOverridesFileSchema>;

const L = <T>(file: string, schema: Parameters<typeof createJsonLoader<T>>[1]) =>
  createJsonLoader<T>(`/data/gangnam/${file}`, schema, `gangnam/${file}`);

export const gangnamLoaders = {
  complexes: L('complexes.json', ComplexesFileSchema),
  trades: L('trades.json', SalesFileSchema),
  rents: L('rents.json', RentsFileSchema),
  officetels: L('officetels.json', OfficetelsFileSchema),
  officetelTrades: L('officetel-trades.json', SalesFileSchema),
  officetelRents: L('officetel-rents.json', RentsFileSchema),
  presale: L('presale-trades.json', PresaleFileSchema),
  stats: L('stats.json', GangnamStatsSchema),
  /** P6 추정 시세·시점 지수·공시가격 요약(공시가격 확정 시에만 파일이 있다) */
  estimates: L('estimates.json', EstimatesFileSchema),
  index: L('index.json', IndexFileSchema),
  officialSummary: L('official-summary.json', OfficialSummaryPublicSchema),
  /** P7 전월세 비교(단지 × 평형대 전세 중앙값·최근 월세·전환율) */
  rentCompare: L('rent-compare.json', RentCompareFileSchema),
  /** P8 계획·사업 고시 근거(import:gosi, 프로토타입 추출 결과를 옮긴 것) */
  gosi: L('gosi.json', GosiFileSchema),
  /** P10 B 오피스텔 단지·추정·전월세 비교 */
  officetelComplexes: L('officetels-complexes.json', OfficetelComplexesFileSchema),
  officetelEstimates: L('officetel-estimates.json', OfficetelEstimatesFileSchema),
  officetelRentCompare: L('officetel-rent-compare.json', OfficetelRentFileSchema),
  /** P12 B 동네 전월세 범위(자치구·법정동 × 유형 × 평형대, 시점 보정 없음) */
  rentRanges: L('rent-ranges.json', RentRangesFileSchema),
  pnuOverrides: L('complex-pnu-overrides.json', PnuOverridesFileSchema),
  /** P17 B-2 단지별 교육 시설 거리·개수(build:education) */
  complexEducation: L('complex-education.json', ComplexEducationFileSchema),
  /** P17 B-5 초등학교 통학구역 도형(지도 레이어를 켜거나 단지를 고를 때만 받는다) */
  schoolZones: L('school-zones.geojson', SchoolZonesFileSchema),
  /** P18 C 중개사무소 등록 정보(이름·전화·연결 값) + 사전(대표자·주소·상태) + 법정동 인접 */
  brokers: L('brokers.json', BrokersFileSchema),
  brokersDetail: L('brokers-detail.json', BrokerDetailsFileSchema),
  bjdAdjacency: L('bjd-adjacency.json', BjdAdjacencyFileSchema),
  /** P34 단지 대표 사용승인일·동별 높이·층수(건물 나이) + 평형 구성(건축물대장에서만) */
  complexBuildings: L('complex-buildings.json', ComplexBuildingsFileSchema),
  complexUnits: L('complex-units.json', ComplexUnitsFileSchema),
  /** P47 단지 → 가장 가까운 지하철역 직선거리(build:station, gzip 약 8KB — 신호등 판정 자료와 같이 받는다) */
  complexStation: L('complex-station.json', ComplexStationFileSchema),
  /** P55 단지 대표점(유형 칩 '정비사업 진행 단지' 판정·칩 개수 — 그 칩을 고르거나 조건 패널을 열 때만 받는다) */
  complexPoints: L('complex-points.json', ComplexPointsFileSchema),
};

export function resetGangnamCache(): void {
  for (const l of Object.values(gangnamLoaders)) l.reset();
}
