/**
 * A03b F-2 `npm run fetch:kapt-fees` — K-apt 공동주택관리비 3종(공용관리비·개별사용료·장기수선충당금)을 단지 × 발생년월 × 오퍼레이션마다 받는다.
 * 공통 장치 scripts/lib/fetchKit(D292): 체크포인트 kapt-fees-<서비스>, `--max-calls`(기본 8,000 = 개발계정 하루 10,000건 가정의 80% · 상한 10,000 — 한도는 확인 전),
 * `--dry-run`·`--fresh`·`--rate`. 서비스별 옵션 `--service common|individual|ltrf|all`, `--months N`(상한 12), `--only <kapt_code,…>`, `--from YYYYMM`(가장 최근 월 직접 지정).
 * 원본: data-src/raw/kapt-fees/<서비스>/<kapt_code>/<YYYYMM>/<항목 코드>.json(git 제외, 가공 없음 — 지시의 <YYYYMM>.json에서 오퍼레이션이 여러 개라 한 단계 더).
 * 순서: 최근 월부터, 단지는 세대수 많은 순(같으면 이름순). 경로를 못 찾은 오퍼레이션(kaptFeeOps path null)은 부르지 않고 수만 출력.
 * 가장 최근 월 찾기(--from 없을 때): 은마(A13583507) 인건비로 이번 달 −1부터 거꾸로 최대 6번(이 호출은 따로 셈).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getSecret, ROOT } from '../lib/env';
import { argValue, classifyDataGoKr, FetchArgsError, parseFetchArgs, runJob, type FetchArgs, type FetchTask, type MiniFetch } from '../lib/fetchKit';
import { FEE_SERVICE_BASE, FEE_SERVICE_TITLE, opsOf, planMonths, ymMinus, type FeeOp, type FeeService } from './kaptFeeOps';
import type { ComplexMasterFile } from '../../src/data/complexMaster';

export const FEE_RAW = (root: string) => path.join(root, 'data-src', 'raw', 'kapt-fees');
export const FEE_DAILY_LIMIT_ASSUMED = 10000;
const PROBE_CODE = 'A13583507';

/** 정상 응답인데 항목이 없음(item 없음·빈 글·totalCount 0) */
export function feeEmpty(body: string): boolean {
  return /"items?"\s*:\s*(""|null|\[\])/.test(body) || /"totalCount"\s*:\s*0\b/.test(body) || /<items\s*\/>/.test(body);
}

export interface FeeTarget {
  kapt_code: string;
  name: string;
  households: number | null;
}
/** 마스터에서 대상 단지(아파트 + kapt_code), 세대수 많은 순 → 이름순 */
export function feeTargets(master: Pick<ComplexMasterFile, 'complexes'>, only: readonly string[] | null): FeeTarget[] {
  return master.complexes
    .filter((c) => c.type === 'apt' && c.kapt_code && !c.retired && (!only || only.includes(c.kapt_code)))
    .map((c) => ({ kapt_code: c.kapt_code!, name: c.name, households: c.households }))
    .sort((a, b) => (b.households ?? -1) - (a.households ?? -1) || a.name.localeCompare(b.name, 'ko'));
}

export function feeUrl(op: FeeOp, key: string, kaptCode: string, ym: string): string {
  return `${FEE_SERVICE_BASE[op.service]}/${op.path}?serviceKey=${encodeURIComponent(key)}&kaptCode=${encodeURIComponent(kaptCode)}&searchDate=${ym}`;
}

/** 서비스 하나의 일(최근 월부터 → 단지 → 오퍼레이션) */
export function feeTasks(root: string, service: FeeService, targets: readonly FeeTarget[], latestYm: string, months: number, key: string): FetchTask[] {
  const ops = opsOf(service).filter((o) => o.path);
  const out: FetchTask[] = [];
  for (let i = 0; i < months; i++) {
    const ym = ymMinus(latestYm, i);
    for (const t of targets) {
      for (const op of ops) {
        out.push({
          key: `${t.kapt_code}:${ym}:${op.code}`,
          url: feeUrl(op, key, t.kapt_code, ym),
          save: (body) => {
            const dir = path.join(FEE_RAW(root), service, t.kapt_code, ym);
            fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(path.join(dir, `${op.code}.json`), body);
          },
        });
      }
    }
  }
  return out;
}

/** 가장 최근 값이 있는 월(은마 인건비, 이번 달 −1부터 최대 6번). 권한 오류면 그 분류를 돌려준다 */
export async function findLatestYm(key: string, todayYm: string, doFetch: MiniFetch): Promise<{ ym: string | null; calls: number; stop: string | null; code: string | null }> {
  const op = opsOf('common').find((o) => o.code === 'labor')!;
  let calls = 0;
  for (let i = 1; i <= 6; i++) {
    const ym = ymMinus(todayYm, i);
    const r = await doFetch(feeUrl(op, key, PROBE_CODE, ym));
    calls++;
    const c = classifyDataGoKr(r.status, await r.text(), feeEmpty);
    if (c.cls === 'ok') return { ym, calls, stop: null, code: c.code };
    if (c.cls !== 'empty' && c.cls !== 'transient') return { ym: null, calls, stop: c.cls, code: c.code };
    await new Promise((res) => setTimeout(res, 500));
  }
  return { ym: null, calls, stop: 'no_recent_month', code: null };
}

async function main(): Promise<number> {
  let args: FetchArgs;
  try {
    args = parseFetchArgs(process.argv, { defaultMaxCalls: Math.floor(FEE_DAILY_LIMIT_ASSUMED * 0.8), capMaxCalls: FEE_DAILY_LIMIT_ASSUMED });
  } catch (e) {
    if (e instanceof FetchArgsError) {
      console.error(`fetch:kapt-fees: ${e.message}`);
      return 1;
    }
    throw e;
  }
  const svc = (argValue(process.argv, '--service') ?? 'all') as FeeService | 'all';
  if (!['common', 'individual', 'ltrf', 'all'].includes(svc)) {
    console.error('fetch:kapt-fees: --service는 common|individual|ltrf|all');
    return 1;
  }
  const mArg = argValue(process.argv, '--months');
  if (mArg !== null && !(Number.isInteger(Number(mArg)) && Number(mArg) >= 1 && Number(mArg) <= 12)) {
    console.error('fetch:kapt-fees: --months는 1~12');
    return 1;
  }
  const only = argValue(process.argv, '--only')?.split(',').filter(Boolean) ?? null;
  const master = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8')) as ComplexMasterFile;
  const targets = feeTargets(master, only);
  const services: FeeService[] = svc === 'all' ? ['common', 'individual', 'ltrf'] : [svc];
  const allOps = services.flatMap((s) => opsOf(s));
  const plan = planMonths(targets.length, allOps.length, mArg === null ? null : Number(mArg));
  const knownOps = allOps.filter((o) => o.path).length;
  console.log(
    `fetch:kapt-fees: 단지 ${targets.length} × ${plan.months}개월 × 오퍼레이션 ${allOps.length}(경로 확인 ${knownOps} · 못 찾음 ${allOps.length - knownOps}) = 예정 ${plan.planned}건` +
      (plan.reduced ? ` — 12개월이면 ${targets.length * 12 * allOps.length}건으로 ${'5만'}건을 넘어 이번에는 최근 3개월만(12개월 평균은 만들지 않음)` : ''),
  );
  const unknownOps = allOps.filter((o) => !o.path);
  if (unknownOps.length) console.log(`  경로를 못 찾아 부르지 않음: ${unknownOps.map((o) => `${FEE_SERVICE_TITLE[o.service].slice(0, 20)} ${o.name}`).join(' · ')}`);
  const key = getSecret('DATA_GO_KR_API_KEY');
  if (!key) {
    console.log('fetch:kapt-fees: DATA_GO_KR_API_KEY가 없어 부르지 않았어요.');
    return 0;
  }
  const todayYm = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 7).replace('-', '');
  let latest = argValue(process.argv, '--from');
  if (!latest) {
    if (args.dryRun) latest = ymMinus(todayYm, 1);
    else {
      const f = await findLatestYm(key, todayYm, (u) => fetch(u));
      console.log(`  가장 최근 월 찾기: 호출 ${f.calls}건 → ${f.ym ?? `못 찾음(${f.stop}${f.code ? ` 코드 ${f.code}` : ''})`}`);
      if (!f.ym) {
        if (f.stop === 'auth') console.log('  권한·키 오류 — 공공데이터포털 "공동주택관리비(공용관리비)" 활용 신청 승인이 DATA_GO_KR_API_KEY에 반영됐는지 확인하세요.');
        return 2;
      }
      latest = f.ym;
    }
  }
  let left = args.maxCalls;
  let stopped: string | null = null;
  for (const s of services) {
    if (left <= 0 || stopped) break;
    const r = await runJob({
      job: `kapt-fees-${s}`,
      dir: path.join(FEE_RAW(ROOT), s),
      tasks: feeTasks(ROOT, s, targets, latest, plan.months, key),
      args: { ...args, maxCalls: left },
      classify: (st, b) => classifyDataGoKr(st, b, feeEmpty),
      authHint: `공공데이터포털 "${FEE_SERVICE_TITLE[s]}" 활용 신청 승인이 DATA_GO_KR_API_KEY에 반영됐는지 확인하세요.`,
      secrets: [key],
    });
    left -= r.called;
    if (r.stoppedReason && r.stoppedReason !== 'max_calls') stopped = r.stoppedReason;
  }
  return stopped ? 2 : 0;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  main().then(
    (c) => {
      process.exitCode = c;
    },
    (e) => {
      console.error(`fetch:kapt-fees 실패: ${e instanceof Error ? e.message : String(e)}`);
      process.exitCode = 1;
    },
  );
}
