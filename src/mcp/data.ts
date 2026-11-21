/**
 * P41 D-1 MCP 서버가 읽는 배포 자료(public/data — 앱이 받는 파일과 같은 파일, 같은 권리 표기). 함수 안에서 한 번 읽고 메모리에 둔다.
 *
 * Vercel 함수는 public/ 폴더를 파일로 갖고 있지 않아(설정 includeFiles를 바꾸지 않음) 배포의 정적 파일 `/data/…`를 HTTP로 한 번 받는다(httpDataLoader).
 * 테스트·mcp:smoke는 같은 파일을 디스크에서 읽는다(dataFs.ts).
 *
 * P42 A-2 단단히:
 * - 받는 주소의 origin은 PUBLIC_ORIGIN(없으면 운영 주소) 하나뿐이다(server.ts dataOriginOf). 요청 host로 정하지 않는다
 *   (미리보기 배포·보호 설정 때문에 실패하지 않게, 남의 주소에서 자료를 받지 않게).
 * - 파일마다 시간 제한 5초, 실패하면 한 번 다시 받는다.
 * - 함수 인스턴스 안에서 한 번 받으면 메모리에 둔다. 받는 중에 온 요청은 같은 받기를 기다린다(Promise 하나).
 * - 파일마다 모양을 zod로 검사한다. 하나라도 못 받거나 모양이 틀리면 McpDataError — 도구 결과는 DATA_FAIL_TEXT, 틀린 자료로 계산하지 않는다.
 */
import { z } from 'zod';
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
export type McpDataKey = keyof typeof MCP_DATA_FILES;

/** 파일마다 시간 제한(ms)·다시 받는 횟수 */
export const DATA_FETCH_TIMEOUT_MS = 5_000;
export const DATA_FETCH_RETRIES = 1;
/** 자료를 받지 못했을 때 도구 결과 문장 */
export const DATA_FAIL_TEXT = '자료를 받지 못했어요. 잠시 뒤 다시 해 주세요.';

/** 자료를 받지 못했거나 모양이 틀림(무엇이 틀렸는지는 detail — 로그·결과에 넣지 않는다) */
export class McpDataError extends Error {
  constructor(readonly file: string, readonly detail: string) {
    super(DATA_FAIL_TEXT);
    this.name = 'McpDataError';
  }
}

const arr = z.array(z.unknown());
const srcs = z.array(z.unknown());
/** 계산에 쓰는 윗단 모양만 본다(값 하나하나의 형식은 앱 로더와 같은 자료라 다시 보지 않음) */
export const MCP_DATA_SCHEMAS: Record<McpDataKey, z.ZodType> = {
  rules: z.looseObject({ rules: z.array(z.looseObject({ rule_key: z.string() })).min(1) }),
  rates: z.looseObject({ series: arr }),
  mortgage: z.looseObject({ products: arr }),
  credit: z.looseObject({ products: arr }),
  indices: z.looseObject({ base_month: z.string(), series: z.record(z.string(), z.unknown()) }),
  regulations: z.looseObject({ regulations: arr }),
  complexes: z.looseObject({ sources: srcs, complexes: z.array(z.looseObject({ complex_id: z.string(), bjd_code: z.string() })).min(1) }),
  estimates: z.looseObject({ base_month: z.string(), rows: arr }),
  rents: z.looseObject({ rows: arr }),
  index: z.looseObject({ base_month: z.string(), months: arr }),
  gosi: z.looseObject({ documents: arr, items: arr, by_bjd: z.record(z.string(), z.unknown()) }),
  education: z.looseObject({ complexes: arr }),
  offComplexes: z.looseObject({ sources: srcs, complexes: z.array(z.looseObject({ officetel_id: z.string(), bjd_code: z.string() })) }),
  offEstimates: z.looseObject({ rows: arr }),
  offRents: z.looseObject({ rows: arr }),
  buildings: z.looseObject({ as_of: z.string(), complexes: arr }),
};

export type DataReader = (rel: string) => Promise<unknown>;

/** 오늘(서울, YYYY-MM-DD) */
export const todaySeoul = (d = new Date()): string => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(d);

/** 파일들을 읽어 판정 자료 묶음으로(같은 파일을 앱도 읽는다). 하나라도 못 읽거나 모양이 틀리면 McpDataError */
export async function assembleData(read: DataReader, today: string = todaySeoul()): Promise<LinkCountData> {
  const keys = Object.keys(MCP_DATA_FILES) as McpDataKey[];
  const got = await Promise.all(
    keys.map(async (k) => {
      const rel = MCP_DATA_FILES[k];
      let raw: unknown;
      try {
        raw = await read(rel);
      } catch (e) {
        throw e instanceof McpDataError ? e : new McpDataError(rel, e instanceof Error ? e.message : String(e));
      }
      const r = MCP_DATA_SCHEMAS[k].safeParse(raw);
      if (!r.success) throw new McpDataError(rel, '모양이 맞지 않아요');
      return [k, raw] as const;
    }),
  );
  const d = Object.fromEntries(got) as Record<McpDataKey, unknown>;
  const offC = d.offComplexes as OfficetelComplexesFile;
  const offE = d.offEstimates as OfficetelEstimatesFile;
  return {
    rules: (d.rules as { rules: Rule[] }).rules,
    rates: d.rates as RatesFile,
    products: [...(d.mortgage as { products: Product[] }).products, ...(d.credit as { products: Product[] }).products],
    indices: d.indices as IndicesFile,
    files: {
      complexes: d.complexes as ComplexesFile,
      estimates: d.estimates as EstimatesFile,
      rents: d.rents as RentCompareFile,
      index: d.index as IndexFile,
      gosi: d.gosi as GosiFile,
      education: d.education as ComplexEducationFile,
      officetel: { complexes: offC, estimates: offE, rents: d.offRents as OfficetelRentFile },
      regulations: d.regulations as RegulationsFile,
    },
    buildings: d.buildings as ComplexBuildingsFile,
    today,
  };
}

/** 파일 하나 받기: 시간 제한 + 다시 받기 */
export async function fetchJsonWithRetry(
  url: string,
  fetchFn: typeof fetch = fetch,
  opts: { timeoutMs?: number; retries?: number } = {},
): Promise<unknown> {
  const timeoutMs = opts.timeoutMs ?? DATA_FETCH_TIMEOUT_MS;
  const retries = opts.retries ?? DATA_FETCH_RETRIES;
  let last = '';
  for (let i = 0; i <= retries; i++) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const r = await fetchFn(url, { signal: ac.signal, headers: { accept: 'application/json' } });
      if (!r.ok) {
        last = `HTTP ${r.status}`;
        continue;
      }
      return await r.json();
    } catch (e) {
      last = ac.signal.aborted ? `${timeoutMs}ms 안에 받지 못함` : e instanceof Error ? e.message : String(e);
    } finally {
      clearTimeout(t);
    }
  }
  throw new McpDataError(url, last);
}

/**
 * 배포의 정적 자료를 HTTP로 한 번 받는다. origin(= PUBLIC_ORIGIN)·날짜마다 Promise 하나 — 받는 중에 온 요청은 같은 Promise를 기다리고,
 * 실패하면 지워 다음 요청에 다시 받는다.
 */
export function httpDataLoader(fetchFn: typeof fetch = fetch, opts: { timeoutMs?: number; retries?: number } = {}): (origin: string) => Promise<LinkCountData> {
  const cache = new Map<string, Promise<LinkCountData>>();
  return (origin) => {
    const key = `${origin}|${todaySeoul()}`;
    let p = cache.get(key);
    if (!p) {
      const base = origin.replace(/\/+$/, '');
      p = assembleData((rel) => fetchJsonWithRetry(`${base}/data/${rel}`, fetchFn, opts));
      cache.set(key, p);
      p.catch(() => cache.delete(key));
    }
    return p;
  };
}
