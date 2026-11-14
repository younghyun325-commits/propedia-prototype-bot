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
};

export function resetGangnamCache(): void {
  for (const l of Object.values(gangnamLoaders)) l.reset();
}
