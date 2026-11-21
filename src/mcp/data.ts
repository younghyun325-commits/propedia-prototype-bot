/**
 * P41 D-1 MCP 서버가 읽는 배포 자료(public/data — 앱이 받는 파일과 같은 파일, 같은 권리 표기). 함수 안에서 한 번 읽고 메모리에 둔다.
 *
 * Vercel 함수는 public/ 폴더를 파일로 갖고 있지 않아(설정 includeFiles를 바꾸지 않음) 자기 배포의 정적 파일 `/data/…`를 HTTP로 한 번 받는다
 * (httpDataLoader — origin은 server.ts originFor가 허용 목록으로 고른 주소). 테스트·mcp:smoke는 같은 파일을 디스크에서 읽는다(dataFs.ts).
 */
import type { Product, RatesFile, Rule } from '../data/types';
import type { IndicesFile } from '../data/indices';
import type { ComplexBuildingsFile } from '../data/buildings';
import type { ComplexesFile } from '../data/gangnam';
import type { EstimatesFile, IndexFile } from '../data/estimates';
import type { GosiFile } from '../data/gosi';
import type { RentCompareFile, OfficetelRentFile } from '../data/rentCompare';
import type { ComplexEducationFile } from '../data/education';
import type { OfficetelComplexesFile, OfficetelEstimatesFile } from '../data/officetel';
import type { RegulationsFile } from '../data/regulations';
import type { LinkCountData } from '../domain/linkCount';

/** 읽는 파일(`/data/` 아래 경로). 크기는 docs/plan/P41-mcp-survey.md 4절 */
export const MCP_DATA_FILES = {
  rules: 'rules.json',
  rates: 'rates.json',
  mortgage: 'products/mortgage.json',
  credit: 'products/credit.json',
  indices: 'indices.json',
  regulations: 'regulations.json',
  complexes: 'gangnam/complexes.json',
  estimates: 'gangnam/estimates.json',
  rents: 'gangnam/rent-compare.json',
  index: 'gangnam/index.json',
  gosi: 'gangnam/gosi.json',
  education: 'gangnam/complex-education.json',
  offComplexes: 'gangnam/officetels-complexes.json',
  offEstimates: 'gangnam/officetel-estimates.json',
  offRents: 'gangnam/officetel-rent-compare.json',
  buildings: 'gangnam/complex-buildings.json',
} as const;

export type DataReader = (rel: string) => Promise<unknown>;

/** 오늘(서울, YYYY-MM-DD) */
export const todaySeoul = (d = new Date()): string => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(d);

/** 파일들을 읽어 판정 자료 묶음으로(같은 파일을 앱도 읽는다) */
export async function assembleData(read: DataReader, today: string = todaySeoul()): Promise<LinkCountData> {
  const F = MCP_DATA_FILES;
  const opt = async <T>(rel: string): Promise<T | null> => {
    try {
      return (await read(rel)) as T;
    } catch {
      return null;
    }
  };
  const [rules, rates, mortgage, credit, indices, regulations, complexes, estimates, rents, index, gosi, education, offC, offE, offR, buildings] =
    await Promise.all([
      read(F.rules) as Promise<{ rules: Rule[] }>,
      opt<RatesFile>(F.rates),
      opt<{ products: Product[] }>(F.mortgage),
      opt<{ products: Product[] }>(F.credit),
      opt<IndicesFile>(F.indices),
      opt<RegulationsFile>(F.regulations),
      read(F.complexes) as Promise<ComplexesFile>,
      read(F.estimates) as Promise<EstimatesFile>,
      opt<RentCompareFile>(F.rents),
      opt<IndexFile>(F.index),
      opt<GosiFile>(F.gosi),
      opt<ComplexEducationFile>(F.education),
      opt<OfficetelComplexesFile>(F.offComplexes),
      opt<OfficetelEstimatesFile>(F.offEstimates),
      opt<OfficetelRentFile>(F.offRents),
      opt<ComplexBuildingsFile>(F.buildings),
    ]);
  return {
    rules: rules.rules,
    rates,
    products: [...(mortgage?.products ?? []), ...(credit?.products ?? [])],
    indices,
    files: {
      complexes,
      estimates,
      rents,
      index,
      gosi,
      education,
      officetel: offC && offE ? { complexes: offC, estimates: offE, rents: offR } : null,
      regulations,
    },
    buildings,
    today,
  };
}

/** 자기 배포의 정적 자료를 HTTP로 한 번 받는다(origin마다 Promise 하나, 실패하면 다음 요청에 다시) */
export function httpDataLoader(fetchFn: typeof fetch = fetch): (origin: string) => Promise<LinkCountData> {
  const cache = new Map<string, Promise<LinkCountData>>();
  return (origin) => {
    const key = `${origin}|${todaySeoul()}`;
    let p = cache.get(key);
    if (!p) {
      p = assembleData(async (rel) => {
        const r = await fetchFn(`${origin.replace(/\/+$/, '')}/data/${rel}`);
        if (!r.ok) throw new Error(`자료를 받지 못했어요: ${rel}`);
        return r.json();
      });
      cache.set(key, p);
      p.catch(() => cache.delete(key));
    }
    return p;
  };
}
