/**
 * A03 사실 묶음 입력 읽기(디스크, 네트워크 없음). 배포 자료는 MCP와 같은 읽기(assembleData — 같은 파일·같은 모양 검사),
 * 그 밖에 실거래 묶음(trades.json·officetel-trades.json)·K-apt 상세 요약·통근 행렬·공시가격 요약을 더한다(없으면 null).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { SalesFile } from '../../src/data/gangnam';
import type { StationsNearFile } from '../../src/data/stationsNear';
import type { LifeNearFile } from '../../src/data/lifeNear';
import type { RedevFile } from '../../src/data/redev';
import type { McpData } from '../../src/mcp/data';
import { readLocalData } from '../mcp/appCount';
import type { ComplexTransitFile } from '../../src/data/transit';
import { withFilledPoints, type ComplexPointsFilled } from '../../src/data/complexPointsFilled';
import { readFilledPoints } from '../lib/pointsWithFilled';
import { transitRows } from '../station/compute';
import type { FactInputs, KaptDetailLite, KaptFeesLite, PubPriceFile, SalesHistoryLite } from '../../src/engine/facts/build';

const readIf = <T>(file: string): T | null => (fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as T) : null);
export const PUBPRICE_DERIVED = (root: string) => path.join(root, 'data-src', 'derived', 'pubprice.json');
export const KAPT_FEES_DERIVED = (root: string) => path.join(root, 'data-src', 'derived', 'kapt-fees.json');
export const KAPT_DETAIL_DERIVED =(root: string) => path.join(root, 'data-src', 'derived', 'kapt-detail.json');

/**
 * DS5-4 D490 채운 점의 가까운 역(사실 transit.station.*) — build:station과 같은 역 목록·같은 함수(transitRows).
 * 배포 파일 complex-transit.json(MCP·/pro가 읽음)은 바꾸지 않고, 사실 입력에만 더한다.
 */
export function transitWithFilled(root: string, transit: ComplexTransitFile | null, filled: ComplexPointsFilled | null): ComplexTransitFile | null {
  if (!transit || !filled) return transit;
  const fc = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'map', 'layers', 'stations.geojson'), 'utf8')) as {
    features: { properties: { id: string; name: string; lines?: string[]; lon: number; lat: number } }[];
  };
  const stations = fc.features.map((f) => ({ id: f.properties.id, name: f.properties.name, lines: f.properties.lines ?? [], lon: f.properties.lon, lat: f.properties.lat }));
  const add = transitRows(
    Object.entries(filled.points).filter(([id]) => !transit.complexes[id]).map(([complexId, p]) => ({ complexId, lon: p.lng, lat: p.lat })),
    stations,
  );
  return { ...transit, complexes: { ...transit.complexes, ...add } };
}

/** today는 MCP 자료 읽기에 넘기는 날(사실 묶음은 날짜에 따라 바뀌는 값을 쓰지 않음) */
export async function readFactInputs(root: string, today = '2026-12-01'): Promise<{ inputs: FactInputs; data: McpData }> {
  const data = (await readLocalData(root, today)) as McpData;
  const pub = (f: string) => path.join(root, 'public', 'data', 'gangnam', f);
  const filled = readFilledPoints(root);
  const inputs: FactInputs = {
    complexes: data.files.complexes,
    officetels: data.files.officetel?.complexes ?? null,
    estimates: data.files.estimates,
    officetelEstimates: data.files.officetel?.estimates ?? null,
    trades: readIf<SalesFile>(pub('trades.json')),
    officetelTrades: readIf<SalesFile>(pub('officetel-trades.json')),
    rents: data.files.rents,
    officetelRents: data.files.officetel?.rents ?? null,
    education: data.files.education,
    transit: transitWithFilled(root, data.transit ?? null, filled),
    points: data.points ? withFilledPoints(data.points, filled) : null,
    areas: data.areas ?? null,
    landPrice: data.landPrice ?? null,
    buildings: data.buildings,
    gosi: data.files.gosi,
    future: data.future ?? null,
    regulations: data.files.regulations ?? null,
    rules: data.rules,
    floorplans: data.floorplans ?? null,
    planModels: data.planModels ?? null,
    kaptDetail: readIf<KaptDetailLite>(KAPT_DETAIL_DERIVED(root)),
    pubPrice: readIf<PubPriceFile>(PUBPRICE_DERIVED(root)),
    fees: readIf<KaptFeesLite>(KAPT_FEES_DERIVED(root)),
    stationsNear: readIf<StationsNearFile>(path.join(root, 'data-src', 'derived', 'stations-near.json')),
    lifeNear: readIf<LifeNearFile>(path.join(root, 'data-src', 'derived', 'life-near.json')),
    redev: readIf<RedevFile>(path.join(root, 'data-src', 'derived', 'redev-projects.json')),
    sales: {
      apt: readIf<SalesHistoryLite>(path.join(root, 'data-src', 'derived', 'trades-matched.json')),
      officetel: readIf<SalesHistoryLite>(path.join(root, 'data-src', 'derived', 'officetel-trades-matched.json')),
    },
  };
  return { inputs, data };
}
