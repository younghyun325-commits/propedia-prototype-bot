/**
 * A03b K-3 `npm run fetch:pubprice` — 공동주택 공시가격(국토교통부 브이월드 `ned/data/getApartHousingPriceAttr`, PNU·기준연도 → 호 단위 행)을
 * 단지 PNU마다 받아 **git 밖** data-src/raw/pubprice/<연도>/<url_id>/<PNU>-p<쪽>.json에 응답 그대로 저장한다(D289 — 영현 지시로 우선 구현, H-67 열림).
 * 공개 쪽(요약)은 `npm run build:pubprice`가 평형대 중앙값·호 수만 만든다(호 단위 값은 git·공개 파일·MCP·문서 어디에도 넣지 않음).
 *
 * 공통 장치 scripts/lib/fetchKit(D292): 체크포인트 pubprice-<연도>, `--max-calls`(기본 3,000·상한 20,000), `--dry-run`·`--fresh`·`--rate`(기본 초당 3).
 * 대상: 마스터 아파트 중 pnu_list가 있는 단지(오피스텔은 공동주택가격 대상이 아님), `--year`(기본 2026), `--limit N`(세대수 많은 순 N곳 — 지시: 먼저 30곳),
 * `--only <url_id,…>`. 1쪽(1,000행)을 먼저 받고, 저장된 1쪽의 totalCount로 남은 쪽을 받는다.
 * 브이월드 오류는 fetchKit 분류로 맞춘다: INCORRECT_KEY·미등록 도메인 → 권한(멈춤), 한도 → 하루 한도(멈춤), 그 밖 → 잠깐 실패.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, getSecret, readEnvFile } from '../lib/env';
import { argValue, FetchArgsError, parseFetchArgs, runJob, type Classified, type FetchArgs, type FetchTask } from '../lib/fetchKit';
import type { ComplexMasterFile } from '../../src/data/complexMaster';

export const PUBPRICE_API = 'https://api.vworld.kr/ned/data/getApartHousingPriceAttr';
export const PUBPRICE_GATE = 'H-67';
export const PUBPRICE_PAGE_SIZE = 1000;
export const PUBPRICE_RAW = (root: string, year: number) => path.join(root, 'data-src', 'raw', 'pubprice', String(year));

/** 응답 한 행에서 쓰는 칸(원문 이름) */
export interface PubPriceRow {
  pnu: string;
  stdrYear: string;
  stdrMt?: string;
  prvuseAr: string;
  pblntfPc: string;
  dongNm?: string;
  hoNm?: string;
  lastUpdtDt?: string;
}

/** 응답 JSON → 행(모양이 다르면 throw) */
export function rowsOf(json: unknown): PubPriceRow[] {
  // 자료 없음 응답({"response": {"totalCount": "0"}})은 빈 행
  const resp = (json as { response?: { totalCount?: unknown } })?.response;
  if (resp && Number(resp.totalCount ?? 0) === 0 && !(json as { apartHousingPrices?: unknown }).apartHousingPrices) return [];
  const a = (json as { apartHousingPrices?: { field?: unknown } })?.apartHousingPrices;
  if (!a) throw new Error('공동주택가격 응답에 apartHousingPrices가 없어요');
  const f = a.field;
  if (f === undefined || f === null) return [];
  return (Array.isArray(f) ? f : [f]) as PubPriceRow[];
}
export function totalCountOf(json: unknown): number {
  return Number((json as { apartHousingPrices?: { totalCount?: unknown } })?.apartHousingPrices?.totalCount ?? 0) || 0;
}

/** 브이월드 응답 → fetchKit 분류 */
export function classifyVworld(status: number, body: string): Classified {
  if (status === 429) return { cls: 'too_fast', code: '429' };
  if (status === 401 || status === 403) return { cls: 'auth', code: String(status) };
  if (status >= 500) return { cls: 'transient', code: String(status) };
  if (/INCORRECT_KEY|UNREGISTERED|NOT_REGISTERED|INVALID_KEY|DOMAIN/i.test(body.slice(0, 2000))) return { cls: 'auth', code: body.match(/[A-Z_]{8,}/)?.[0] ?? 'auth' };
  if (/LIMIT|EXCEED/i.test(body.slice(0, 2000))) return { cls: 'daily_limit', code: body.match(/[A-Z_]{8,}/)?.[0] ?? 'limit' };
  let j: unknown;
  try {
    j = JSON.parse(body);
  } catch {
    return { cls: 'transient', code: 'not_json' };
  }
  // 그 PNU·연도에 자료가 없으면 apartHousingPrices 대신 {"response": {"totalCount": "0", resultCode: ""}}가 온다(2026-12-01 확인)
  const resp = (j as { response?: { totalCount?: unknown; resultCode?: unknown } })?.response;
  if (resp && !('apartHousingPrices' in (j as object))) {
    if (Number(resp.totalCount ?? 0) === 0 && !resp.resultCode) return { cls: 'empty', code: null };
    return { cls: 'transient', code: String(resp.resultCode || 'shape') };
  }
  try {
    return rowsOf(j).length ? { cls: 'ok', code: null } : { cls: 'empty', code: null };
  } catch {
    return { cls: 'transient', code: 'shape' };
  }
}

export interface PubTarget {
  cx_id: string;
  url_id: string;
  name: string;
  households: number | null;
  pnus: string[];
}
export function pubTargets(master: Pick<ComplexMasterFile, 'complexes'>, only: readonly string[] | null, limit: number | null): PubTarget[] {
  const t = master.complexes
    .filter((c) => c.type === 'apt' && !c.retired && c.pnu_list.length && (!only || only.includes(c.url_id)))
    .map((c) => ({ cx_id: c.cx_id, url_id: c.url_id, name: c.name, households: c.households, pnus: c.pnu_list }))
    .sort((a, b) => (b.households ?? -1) - (a.households ?? -1) || a.name.localeCompare(b.name, 'ko'));
  return limit ? t.slice(0, limit) : t;
}

export const pubUrl = (key: string, domain: string, pnu: string, year: number, page: number) =>
  `${PUBPRICE_API}?key=${encodeURIComponent(key)}&domain=${encodeURIComponent(domain)}&pnu=${pnu}&stdrYear=${year}&format=json&numOfRows=${PUBPRICE_PAGE_SIZE}&pageNo=${page}`;
export const pubRawFile = (root: string, year: number, urlId: string, pnu: string, page: number) => path.join(PUBPRICE_RAW(root, year), urlId, `${pnu}-p${page}.json`);

/** 1쪽 일 + (저장된 1쪽 totalCount로) 남은 쪽 일 */
export function pubTasks(root: string, targets: readonly PubTarget[], year: number, key: string, domain: string, phase: 1 | 2): FetchTask[] {
  const out: FetchTask[] = [];
  for (const t of targets)
    for (const pnu of t.pnus) {
      const pages: number[] = [];
      if (phase === 1) pages.push(1);
      else {
        const f = pubRawFile(root, year, t.url_id, pnu, 1);
        if (!fs.existsSync(f)) continue;
        const total = totalCountOf(JSON.parse(fs.readFileSync(f, 'utf8')));
        for (let p = 2; p <= Math.ceil(total / PUBPRICE_PAGE_SIZE); p++) pages.push(p);
      }
      for (const p of pages)
        out.push({
          key: `${t.url_id}:${pnu}:p${p}`,
          url: pubUrl(key, domain, pnu, year, p),
          save: (body) => {
            const file = pubRawFile(root, year, t.url_id, pnu, p);
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.writeFileSync(file, body);
          },
        });
    }
  return out;
}

async function main(): Promise<number> {
  let args: FetchArgs;
  try {
    args = parseFetchArgs(process.argv, { defaultMaxCalls: 3000, capMaxCalls: 20000, defaultRate: 3 });
  } catch (e) {
    if (e instanceof FetchArgsError) {
      console.error(`fetch:pubprice: ${e.message}`);
      return 1;
    }
    throw e;
  }
  const year = Number(argValue(process.argv, '--year') ?? 2026);
  const limitArg = argValue(process.argv, '--limit');
  const only = argValue(process.argv, '--only')?.split(',').filter(Boolean) ?? null;
  const master = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8')) as ComplexMasterFile;
  const targets = pubTargets(master, only, limitArg ? Number(limitArg) : null);
  console.log(
    `fetch:pubprice: ${PUBPRICE_GATE} 열림 — 브이월드 저장·표시 허용 답 전(운영 공개 전 확인 필요). 원본은 git 밖 data-src/raw/pubprice/, 공개는 build:pubprice 요약만. 대상 아파트 ${targets.length}곳 · PNU ${targets.reduce((a, t) => a + t.pnus.length, 0)}개 · 기준연도 ${year}`,
  );
  const key = getSecret('VWORLD_API_KEY');
  const domain = (process.env.VWORLD_DOMAIN ?? readEnvFile().VWORLD_DOMAIN ?? '').trim();
  if (!key) {
    console.log('fetch:pubprice: VWORLD_API_KEY가 없어 부르지 않았어요.');
    return 0;
  }
  const dir = PUBPRICE_RAW(ROOT, year);
  const common = {
    dir,
    classify: classifyVworld,
    authHint: '브이월드 VWORLD_API_KEY·VWORLD_DOMAIN(키 서비스 URL에 등록한 주소)을 확인하세요.',
    secrets: [key, domain],
  };
  const r1 = await runJob({ ...common, job: `pubprice-${year}`, tasks: pubTasks(ROOT, targets, year, key, domain, 1), args });
  if (r1.stoppedReason && r1.stoppedReason !== 'max_calls') return 2;
  // 2쪽 이후: 체크포인트를 따로(1쪽 진행과 섞이지 않게)
  const left = Math.max(0, args.maxCalls - r1.called);
  const r2 = await runJob({ ...common, job: `pubprice-${year}-pages`, dir: path.join(dir, '_pages'), tasks: pubTasks(ROOT, targets, year, key, domain, 2), args: { ...args, maxCalls: left } });
  const called = r1.called + r2.called;
  const failed = r1.failed + r2.failed;
  console.log(`fetch:pubprice: 이번 호출 ${called} · 실패 ${failed} · 오류율 ${called ? ((failed / called) * 100).toFixed(1) : '0.0'}%`);
  return r2.stoppedReason && r2.stoppedReason !== 'max_calls' ? 2 : 0;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  main().then(
    (c) => {
      process.exitCode = c;
    },
    (e) => {
      console.error(`fetch:pubprice 실패: ${e instanceof Error ? e.message : String(e)}`);
      process.exitCode = 1;
    },
  );
}
