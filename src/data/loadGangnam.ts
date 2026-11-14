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
import { RentCompareFileSchema } from './rentCompare';
import { GosiFileSchema } from './gosi';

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
};

export function resetGangnamCache(): void {
  for (const l of Object.values(gangnamLoaders)) l.reset();
}
