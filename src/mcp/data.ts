/**
 * P41 D-1 MCP 서버가 읽는 배포 자료(public/data — 앱이 받는 파일과 같은 파일, 같은 권리 표기). 함수 안에서 한 번 읽고 메모리에 둔다.
 *
 * P42e: **파일 읽기가 먼저다.** vercel.json `functions["api/mcp.ts"].includeFiles`가 이 16개 파일을 함수에 넣고, 함수는 `process.cwd()/public/data/…`를
 * 읽는다(dataFile.ts, makeDataLoader의 readLocal). 그 파일이 없을 때만 배포의 정적 파일 `/data/…`를 HTTP로 받는다(P42 이전 방식).
 * (P42까지는 HTTP만이었고, 옛 기본 주소가 이 앱이 아닌 원본 지도 배포라 16개 모두 404였다 — docs/plan/P42e-data-fetch.md)
 * 어느 쪽으로 읽었는지·HTTP 상태는 진단(DataDiagRow)에만 남긴다 — 도구 결과에는 늘 DATA_FAIL_TEXT 한 줄.
 *
 * P42 A-2 단단히:
 * - HTTP로 받을 때의 origin은 PUBLIC_ORIGIN → VERCEL_URL(https://) → VERCEL_PROJECT_PRODUCTION_URL → 기본값 하나(api/_lib/origin.ts getPublicOrigin('data')). 요청 host로 정하지 않는다
 *   (남의 주소에서 자료를 받지 않게).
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
import type { ComplexStationFile } from '../data/station';
import type { ComplexTransitFile } from '../data/transit';
import type { LinkCountData } from '../domain/linkCount';
import type { FutureProjectsFile } from '../data/future';
import type { ComplexAreasFile } from '../data/complexAreas';
import type { ComplexPointsFile } from '../data/complexPoints';
import type { PersonaRulesFile } from '../data/personaRules';
import type { FloorplansFile } from '../domain/media';
import type { LandPriceFile } from '../data/landPrice';
import type { MassingIndex } from '../data/massing';
import type { ComplexMasterFile } from '../data/complexMaster';
import type { ComplexFactsFile } from '../engine/facts/types';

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
  // P47 역 가까움 판정
  station: 'gangnam/complex-station.json',
  // P49 D-2 get_complex facts_for_ai(계획대로 되면·평형 정보 요약) — vercel.json includeFiles 패턴 gangnam/*.json 안
  future: 'gangnam/future-projects.json',
  areas: 'gangnam/complex-areas.json',
  // P50 A(D146) 단지 대표점(앱 지도·build:station과 같은 점)
  points: 'gangnam/complex-points.json',
  // P54 get_complex purpose_view(목적별 규칙 순서·문장) — vercel.json includeFiles 패턴 *.json 안
  persona: 'persona-rules.json',
  // P57 get_complex facts_for_ai.media(평면도 출처 링크) — vercel.json includeFiles 패턴 gangnam/*.json 안
  floorplans: 'gangnam/complex-floorplans.json',
  // P58 get_complex facts_for_ai.land_price(자료 유무·연도·출처·확인 상태만 — 값은 넣지 않음, D210) — includeFiles 패턴 gangnam/*.json 안
  landPrice: 'gangnam/complex-land-price.json',
  // P60-2 D233 get_complex facts_for_ai.plan_massing(계획 모형 유무·단계·동 수·최고층·층수 출처별 동 수·확인 상태·출처 — 좌표 없음, D230)
  //   목록 파일만 읽는다(사업별 모양 파일은 읽지 않음). vercel.json includeFiles 패턴에 massing/index.json
  planModels: 'massing/index.json',
  // P62 D236 get_complex facts_for_ai.transit(가까운 역 최대 2곳·직선 m·걷는 분) — includeFiles 패턴 gangnam/*.json 안. 판정 자료(LinkCountData)에는 넣지 않음
  transit: 'gangnam/complex-transit.json',
  // DS10 S4(D531) 사이트 목록과 같은 단지 마스터(리스트업 엔진 입력 — 색·n/m·최근 실거래가를 사이트와 같은 함수로) — includeFiles 패턴 gangnam/*.json 안
  master: 'gangnam/complex-master.json',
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
  station: z.looseObject({ basis: z.literal('straight_line'), source: z.looseObject({ title: z.string() }), complexes: z.record(z.string(), z.unknown()) }),
  future: z.looseObject({ projects: arr, pending: arr }),
  areas: z.looseObject({ period: z.looseObject({ to: z.string() }), complexes: z.record(z.string(), z.unknown()) }),
  points: z.looseObject({ basis: z.literal('join_complexes'), points: z.record(z.string(), z.unknown()) }),
  persona: z.looseObject({ source: z.literal('data/rules/persona-rules.yaml'), rules: z.array(z.looseObject({ id: z.string() })) }),
  floorplans: z.looseObject({ source: z.literal('data-src/manual/floorplans.yaml'), complexes: z.record(z.string(), z.unknown()) }),
  landPrice: z.looseObject({ unit: z.literal('원/㎡'), source: z.looseObject({ dataset_id: z.literal('OA-1180') }), complexes: z.record(z.string(), z.unknown()), parcels: z.record(z.string(), z.unknown()) }),
  planModels: z.looseObject({ projects: z.array(z.looseObject({ project: z.string(), lod: z.number() })) }),
  transit: z.looseObject({ method: z.literal('straight_line'), complexes: z.record(z.string(), z.unknown()) }),
  master: z.looseObject({ built_at: z.string(), complexes: z.array(z.looseObject({ cx_id: z.string(), url_id: z.string() })).min(1) }),
};

/** P60-2 MCP가 읽는 자료 = 판정 자료(LinkCountData) + 계획 모형 목록 + (P62) 가까운 역(둘 다 판정에는 쓰지 않음 — D171) */
export type McpData = LinkCountData & {
  planModels?: MassingIndex | null;
  transit?: ComplexTransitFile | null;
  /** DS10 S4 사이트 단지 마스터(리스트업 엔진 입력) */
  master?: ComplexMasterFile | null;
  /** DS10 S4 단지별 사실 파일(gangnam/complex-facts/<url_id>.json)을 그때 읽기 — 못 읽으면 null */
  readFacts?: ((urlId: string) => Promise<ComplexFactsFile | null>) | null;
};

export type DataReader = (rel: string) => Promise<unknown>;

/** 오늘(서울, YYYY-MM-DD) */
export const todaySeoul = (d = new Date()): string => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(d);

/** 파일들을 읽어 판정 자료 묶음으로(같은 파일을 앱도 읽는다). 하나라도 못 읽거나 모양이 틀리면 McpDataError. onShapeFail은 진단용(P42e) */
export async function assembleData(read: DataReader, today: string = todaySeoul(), onShapeFail?: (rel: string) => void): Promise<McpData> {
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
      if (!r.success) {
        onShapeFail?.(rel);
        throw new McpDataError(rel, '모양이 맞지 않아요');
      }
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
      station: d.station as ComplexStationFile,
      buildings: d.buildings as ComplexBuildingsFile,
    },
    buildings: d.buildings as ComplexBuildingsFile,
    future: d.future as FutureProjectsFile,
    areas: d.areas as ComplexAreasFile,
    points: d.points as ComplexPointsFile,
    persona: d.persona as PersonaRulesFile,
    floorplans: d.floorplans as FloorplansFile,
    landPrice: d.landPrice as LandPriceFile,
    planModels: d.planModels as MassingIndex,
    transit: d.transit as ComplexTransitFile,
    master: d.master as ComplexMasterFile,
    // DS10 S4: 사실 파일은 get_complex가 그 단지를 물을 때만(931개를 한 번에 읽지 않음). url_id는 마스터에 있는 것만(경로 조립 막기)
    readFacts: async (urlId: string) => {
      const ok = (d.master as ComplexMasterFile).complexes.some((r) => r.url_id === urlId);
      if (!ok || !/^[A-Za-z0-9_-]+$/.test(urlId)) return null;
      try {
        const raw = (await read(`gangnam/complex-facts/${urlId}.json`)) as ComplexFactsFile;
        return raw && Array.isArray(raw.facts) ? raw : null;
      } catch {
        return null;
      }
    },
    today,
  };
}

/**
 * P42e 진단 까닭. ok 말고는 모두 "자료를 받지 못했어요"이고, 무엇이었는지는 진단(?diag=1·함수 로그·mcp:check-remote)에만 남는다.
 * not_found = 404(다른 배포를 가리키거나 파일이 배포에 없음) · protected = 401/403(배포 보호) · html = 200인데 HTML(로그인 화면·앱 첫 화면) ·
 * http_error = 그 밖 HTTP 오류 · timeout · network · not_json = JSON이 아님 · shape = 모양 검사 실패(묶음 코드와 자료 버전 차이)
 */
export type DataReason = 'ok' | 'not_found' | 'protected' | 'html' | 'http_error' | 'timeout' | 'network' | 'not_json' | 'shape';
export interface DataDiagRow {
  /** MCP_DATA_FILES 값(`/data/` 아래 경로) */
  file: string;
  via: 'file' | 'http';
  /** 파일이면 `public/data/<file>`, HTTP면 받은 주소 전체 */
  target: string;
  status: number | null;
  contentType: string | null;
  bytes: number | null;
  /** 앞 200바이트가 HTML(또는 Content-Type이 text/html) */
  html: boolean;
  reason: DataReason;
}
export interface DataDiagReport {
  /** HTTP로 받을 때 쓴 origin(파일로 다 읽었으면 쓰지 않음) */
  origin: string;
  ok: boolean;
  rows: DataDiagRow[];
}

const looksHtml = (contentType: string | null, head: string) => /text\/html/i.test(contentType ?? '') || head.trimStart().startsWith('<');

/** 파일 하나 받기(진단 포함): 시간 제한 + 다시 받기. 진단은 마지막 시도의 것 */
export async function fetchJsonDiag(
  url: string,
  fetchFn: typeof fetch = fetch,
  opts: { timeoutMs?: number; retries?: number } = {},
): Promise<{ ok: true; value: unknown; diag: Omit<DataDiagRow, 'file'> } | { ok: false; diag: Omit<DataDiagRow, 'file'>; detail: string }> {
  const timeoutMs = opts.timeoutMs ?? DATA_FETCH_TIMEOUT_MS;
  const retries = opts.retries ?? DATA_FETCH_RETRIES;
  let diag: Omit<DataDiagRow, 'file'> = { via: 'http', target: url, status: null, contentType: null, bytes: null, html: false, reason: 'network' };
  let detail = '';
  for (let i = 0; i <= retries; i++) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const r = await fetchFn(url, { signal: ac.signal, headers: { accept: 'application/json' } });
      const contentType = r.headers.get('content-type');
      const text = await r.text();
      const html = looksHtml(contentType, text.slice(0, 200));
      const base = { via: 'http' as const, target: url, status: r.status, contentType, bytes: new TextEncoder().encode(text).length, html };
      if (!r.ok) {
        const reason: DataReason = r.status === 404 ? 'not_found' : r.status === 401 || r.status === 403 ? 'protected' : 'http_error';
        diag = { ...base, reason };
        detail = `HTTP ${r.status}`;
        continue;
      }
      if (html) {
        diag = { ...base, reason: 'html' };
        detail = 'HTML 응답';
        continue;
      }
      try {
        const value = JSON.parse(text) as unknown;
        return { ok: true, value, diag: { ...base, reason: 'ok' } };
      } catch {
        diag = { ...base, reason: 'not_json' };
        detail = 'JSON이 아님';
      }
    } catch (e) {
      const timedOut = ac.signal.aborted;
      diag = { via: 'http', target: url, status: null, contentType: null, bytes: null, html: false, reason: timedOut ? 'timeout' : 'network' };
      detail = timedOut ? `${timeoutMs}ms 안에 받지 못함` : e instanceof Error ? e.message : String(e);
    } finally {
      clearTimeout(t);
    }
  }
  return { ok: false, diag, detail };
}

/** 파일 하나 받기: 시간 제한 + 다시 받기(실패하면 McpDataError) */
export async function fetchJsonWithRetry(url: string, fetchFn: typeof fetch = fetch, opts: { timeoutMs?: number; retries?: number } = {}): Promise<unknown> {
  const r = await fetchJsonDiag(url, fetchFn, opts);
  if (!r.ok) throw new McpDataError(url, r.detail);
  return r.value;
}

/** 함수 안 파일 읽기(P42e): 파일이 없으면 null, 있으면 글. dataFile.ts가 node:fs로 만든다(테스트는 가짜) */
export type LocalReader = (rel: string) => string | null;

export interface DataLoaderOpts {
  /** 파일 읽기(없으면 HTTP만 — P42 방식) */
  readLocal?: LocalReader | null;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  retries?: number;
  /** 실패한 파일 한 줄씩(파일·방법·상태·까닭만, 조건 값 없음). 성공은 적지 않는다 */
  log?: (line: string) => void;
}
export interface DataLoader {
  load: (origin: string) => Promise<LinkCountData>;
  /** 마지막 읽기의 진단(아직 읽지 않았으면 null) */
  diag: () => DataDiagReport | null;
}

/**
 * 자료 읽기 하나: 파일마다 readLocal(있으면) → 없으면 `${origin}/data/<file>` HTTP. origin·날짜마다 Promise 하나 — 받는 중에 온 요청은 같은 Promise를 기다리고,
 * 실패하면 지워 다음 요청에 다시 받는다.
 */
export function makeDataLoader(opts: DataLoaderOpts = {}): DataLoader {
  const fetchFn = opts.fetchFn ?? fetch;
  const httpOpts = { timeoutMs: opts.timeoutMs, retries: opts.retries };
  const cache = new Map<string, Promise<LinkCountData>>();
  let last: { origin: string; ok: boolean; rows: Map<string, DataDiagRow> } | null = null;
  const order = Object.values(MCP_DATA_FILES) as string[];
  const load = (origin: string) => {
    const key = `${origin}|${todaySeoul()}`;
    let p = cache.get(key);
    if (!p) {
      const base = origin.replace(/\/+$/, '');
      const run = { origin: base, ok: false, rows: new Map<string, DataDiagRow>() };
      last = run;
      const readOne = async (rel: string): Promise<unknown> => {
        const local = opts.readLocal ? opts.readLocal(rel) : null;
        if (local !== null) {
          const row: DataDiagRow = { file: rel, via: 'file', target: `public/data/${rel}`, status: null, contentType: 'application/json', bytes: new TextEncoder().encode(local).length, html: false, reason: 'ok' };
          try {
            const v = JSON.parse(local) as unknown;
            run.rows.set(rel, row);
            return v;
          } catch {
            run.rows.set(rel, { ...row, reason: 'not_json', html: looksHtml(null, local.slice(0, 200)) });
            throw new McpDataError(rel, 'JSON이 아님');
          }
        }
        const r = await fetchJsonDiag(`${base}/data/${rel}`, fetchFn, httpOpts);
        run.rows.set(rel, { file: rel, ...r.diag });
        if (!r.ok) throw new McpDataError(rel, r.detail);
        return r.value;
      };
      const readExtra = async (rel: string): Promise<unknown> => {
        const local = opts.readLocal ? opts.readLocal(rel) : null;
        if (local !== null) return JSON.parse(local) as unknown;
        const r = await fetchJsonDiag(`${base}/data/${rel}`, fetchFn, httpOpts);
        if (!r.ok) throw new McpDataError(rel, r.detail);
        return r.value;
      };
      // 16개를 모두 끝까지 읽은 뒤 묶는다(하나가 먼저 실패해도 나머지 진단이 남게)
      const settled = Promise.all(order.map((rel) => readOne(rel).then((v) => ({ ok: true as const, v }), (e: unknown) => ({ ok: false as const, e }))));
      p = settled.then((res) => {
        const byRel = new Map(order.map((rel, i) => [rel, res[i]!] as const));
        return assembleData(
          async (rel) => {
            const s = byRel.get(rel);
            // DS10 S4(D531): 목록 밖 파일(단지별 사실 파일)은 물을 때 따로 읽는다 — 진단 줄에는 넣지 않음
            if (!s) return readExtra(rel);
            if (!s.ok) throw s.e;
            return s.v;
          },
          todaySeoul(),
          (rel) => {
            const row = run.rows.get(rel);
            if (row) run.rows.set(rel, { ...row, reason: 'shape' });
          },
        );
      });
      cache.set(key, p);
      p.then(
        () => {
          run.ok = true;
        },
        () => {
          cache.delete(key);
          for (const rel of order) {
            const row = run.rows.get(rel);
            if (row && row.reason !== 'ok') opts.log?.(`mcp data file=${rel} via=${row.via} status=${row.status ?? '-'} reason=${row.reason}`);
          }
        },
      );
    }
    return p;
  };
  const diag = (): DataDiagReport | null => {
    if (!last) return null;
    const run = last;
    return { origin: run.origin, ok: run.ok, rows: order.flatMap((rel) => (run.rows.has(rel) ? [run.rows.get(rel)!] : [])) };
  };
  return { load, diag };
}

/** HTTP로만 받기(P42 방식 — 테스트용. 서버 함수는 entry.ts가 파일 읽기를 먼저 붙인 makeDataLoader를 쓴다) */
export function httpDataLoader(fetchFn: typeof fetch = fetch, opts: { timeoutMs?: number; retries?: number } = {}): (origin: string) => Promise<LinkCountData> {
  return makeDataLoader({ fetchFn, ...opts }).load;
}
