/**
 * A03b C(D292) 수집 스크립트 공통 장치 — 체크포인트·호출 수 먼저 출력·`--max-calls`·`--dry-run`·`--fresh`·`--rate`·오류 분류·재시도·로그.
 * 공휴일·관리비·공시가격·오디세이·K-apt 상세가 모두 이것을 쓴다. 네트워크는 `npm run fetch:*`에서만(테스트는 가짜 fetch).
 *
 * - 체크포인트 data-src/raw/<이름>/_progress.json: 다시 실행하면 done·empty는 건너뛰고 failed는 다시 시도, `--fresh`만 처음부터.
 * - 오류 분류(공공데이터포털 코드 기준, 다른 API는 classify 함수가 이 분류로 맞춘다):
 *   잠깐 실패(05·04·01·02, HTTP 5xx, 연결 끊김) 2·5·15초 기다려 최대 3번 다시 → 그래도면 failed /
 *   너무 빠름(23, HTTP 429) 30초 쉬고 간격 2배, 3번째면 멈춤 / 하루 한도(22)·권한(20·30·31·32·12, HTTP 401·403)·차단(29) 즉시 멈춤 /
 *   요청 오류(10) 1건 기록하고 멈춤 / 정상인데 항목 0개 = empty.
 * - 로그 data-src/raw/<이름>/_log.txt 한 줄씩(시각·대상·분류·ms·주소) — 주소는 maskSecrets로 키 자리를 `***`로 바꾼다.
 */
import fs from 'node:fs';
import path from 'node:path';

export type ErrorClass = 'ok' | 'empty' | 'transient' | 'too_fast' | 'daily_limit' | 'auth' | 'blocked' | 'bad_request';
export interface Classified {
  cls: ErrorClass;
  /** API 오류 코드(있을 때) */
  code: string | null;
  message?: string;
}

export interface Progress {
  job: string;
  started_at: string;
  updated_at: string;
  planned_calls: number;
  done: string[];
  empty: string[];
  failed: Record<string, { code: string | null; tries: number }>;
  stopped_reason: string | null;
}

/** 키가 들어가는 질의 변수(serviceKey·key·apiKey, 대소문자 무시) 값을 `***`로. 다른 비밀 값 목록도 함께 가린다. */
export function maskSecrets(url: string, secrets: readonly (string | null | undefined)[] = []): string {
  let out = url.replace(/([?&;](?:serviceKey|key|apiKey|authkey|api_key)=)[^&#\s"]*/gi, '$1***');
  for (const s of secrets) {
    if (!s) continue;
    out = out.split(s).join('***');
    const enc = encodeURIComponent(s);
    if (enc !== s) out = out.split(enc).join('***');
  }
  return out;
}

export interface FetchArgs {
  maxCalls: number;
  dryRun: boolean;
  fresh: boolean;
  /** 초당 건수 */
  rate: number;
}

export class FetchArgsError extends Error {}

/** 공통 옵션 읽기. `--max-calls`가 상한을 넘거나 `--rate`가 1~10 밖이면 FetchArgsError(스크립트는 종료 코드 1). */
export function parseFetchArgs(argv: readonly string[], opt: { defaultMaxCalls: number; capMaxCalls: number; defaultRate?: number }): FetchArgs {
  const val = (k: string): string | null => {
    const i = argv.indexOf(k);
    if (i >= 0) return argv[i + 1] ?? null;
    const eq = argv.find((a) => a.startsWith(`${k}=`));
    return eq ? eq.slice(k.length + 1) : null;
  };
  const mc = val('--max-calls');
  const maxCalls = mc === null ? opt.defaultMaxCalls : Number(mc);
  if (!Number.isInteger(maxCalls) || maxCalls < 0) throw new FetchArgsError(`--max-calls는 0 이상 정수여야 해요(받은 값 ${mc})`);
  if (maxCalls > opt.capMaxCalls) throw new FetchArgsError(`--max-calls ${maxCalls}는 상한 ${opt.capMaxCalls}을 넘어요`);
  const r = val('--rate');
  const rate = r === null ? (opt.defaultRate ?? 2) : Number(r);
  if (!Number.isFinite(rate) || rate <= 0 || rate > 10) throw new FetchArgsError(`--rate는 0보다 크고 10 이하여야 해요(받은 값 ${r})`);
  return { maxCalls, dryRun: argv.includes('--dry-run'), fresh: argv.includes('--fresh'), rate };
}

/** 문자열 옵션 하나(`--name 값` 또는 `--name=값`) */
export function argValue(argv: readonly string[], k: string): string | null {
  const i = argv.indexOf(k);
  if (i >= 0) return argv[i + 1] ?? null;
  const eq = argv.find((a) => a.startsWith(`${k}=`));
  return eq ? eq.slice(k.length + 1) : null;
}

/** 공공데이터포털 응답(JSON·XML 글) → 분류. `isEmpty`는 정상 응답의 항목이 0개인지(서비스마다 모양이 달라 호출 쪽이 준다). */
export function classifyDataGoKr(httpStatus: number, body: string, isEmpty?: (body: string) => boolean): Classified {
  const code =
    body.match(/<returnReasonCode>\s*(\d+)\s*</)?.[1] ??
    body.match(/<resultCode>\s*(\d+)\s*</)?.[1] ??
    body.match(/"returnReasonCode"\s*:\s*"?(\d+)/)?.[1] ??
    body.match(/"resultCode"\s*:\s*"?(\d+)/)?.[1] ??
    null;
  const message =
    body.match(/<returnAuthMsg>([^<]*)</)?.[1] ??
    body.match(/<resultMsg>([^<]*)</)?.[1] ??
    body.match(/"returnAuthMsg"\s*:\s*"([^"]*)"/)?.[1] ??
    body.match(/"resultMsg"\s*:\s*"([^"]*)"/)?.[1] ??
    undefined;
  if (httpStatus === 429) return { cls: 'too_fast', code: '429', message };
  // HTTP 401·403: 본문 코드가 있으면 그 코드(예: 30 등록되지 않은 서비스키)를 남긴다
  if (httpStatus === 401 || httpStatus === 403) return { cls: code === '22' ? 'daily_limit' : 'auth', code: code ?? String(httpStatus), message };
  if (httpStatus >= 500) return { cls: 'transient', code: code ?? String(httpStatus), message };
  // 그 밖 4xx: 본문 코드가 없으면 잠깐 실패로, 있으면 아래 코드 분류(예: 400 + 12 없는 서비스)
  if (httpStatus >= 400 && code === null) return { cls: 'transient', code: String(httpStatus), message };
  if (code !== null && code !== '00' && code !== '000') {
    const c = code.padStart(2, '0');
    if (c === '03') return { cls: 'empty', code: c, message };
    if (['01', '02', '04', '05'].includes(c)) return { cls: 'transient', code: c, message };
    if (c === '22') return { cls: 'daily_limit', code: c, message };
    if (c === '23') return { cls: 'too_fast', code: c, message };
    if (['12', '20', '30', '31', '32'].includes(c)) return { cls: 'auth', code: c, message };
    if (c === '29') return { cls: 'blocked', code: c, message };
    if (c === '10' || c === '11') return { cls: 'bad_request', code: c, message };
    return { cls: 'transient', code: c, message };
  }
  if (isEmpty?.(body)) return { cls: 'empty', code, message };
  return { cls: 'ok', code, message };
}

export interface FetchTask {
  /** 체크포인트 키(예: "A13579:202510") */
  key: string;
  url: string;
  /** 정상·빈 응답 본문을 그대로 저장(가공하지 않음) */
  save: (body: string) => void;
}

export type MiniFetch = (url: string, init?: { headers?: Record<string, string> }) => Promise<{ status: number; text: () => Promise<string> }>;

export interface RunJobOptions {
  /** 체크포인트 이름(job) */
  job: string;
  /** data-src/raw/<이름> 폴더 */
  dir: string;
  tasks: readonly FetchTask[];
  args: FetchArgs;
  classify: (status: number, body: string) => Classified;
  /** 권한·키 오류 때 무엇을 확인해야 하는지 한 줄 */
  authHint: string;
  secrets?: readonly (string | null | undefined)[];
  fetchImpl?: MiniFetch;
  headers?: Record<string, string>;
  sleepImpl?: (ms: number) => Promise<void>;
  print?: (line: string) => void;
  now?: () => Date;
  /** 잠깐 실패 재시도 대기(ms) — 기본 2·5·15초 */
  retryWaits?: readonly number[];
  tooFastWaitMs?: number;
}

export interface JobResult {
  planned: number;
  alreadyDone: number;
  remaining: number;
  called: number;
  ok: number;
  empty: number;
  failed: number;
  stoppedReason: string | null;
  counts: Partial<Record<ErrorClass, number>>;
}

export const progressPath = (dir: string) => path.join(dir, '_progress.json');
export const logPath = (dir: string) => path.join(dir, '_log.txt');

/** 서울 시각 ISO(+09:00) */
export function isoKst(d: Date): string {
  const t = new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 19);
  return `${t}+09:00`;
}

export function readProgress(dir: string): Progress | null {
  const f = progressPath(dir);
  if (!fs.existsSync(f)) return null;
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8')) as Progress;
  } catch {
    return null;
  }
}

function fmtSec(s: number): string {
  if (s < 90) return `${Math.round(s)}초`;
  if (s < 5400) return `${Math.round(s / 60)}분`;
  return `${(s / 3600).toFixed(1)}시간`;
}

const STOP_TEXT: Record<string, string> = {
  daily_limit: '하루 호출 한도에 걸렸어요(코드 22). 내일 같은 명령으로 이어 받으세요.',
  too_fast: '초당 한도 오류가 3번 나 멈췄어요. --rate를 낮춰 다시 실행하세요.',
  blocked: '서비스가 이 요청을 막았어요(코드 29). 공공데이터포털에서 상태를 확인하세요.',
  bad_request: '요청 변수 오류(코드 10)라 멈췄어요 — 스크립트 버그일 수 있어요. 로그 첫 오류를 보세요.',
  max_calls: '--max-calls만큼 불러 멈췄어요. 같은 명령으로 이어 받으세요.',
};

/** 체크포인트를 읽고, 남은 일을 max-calls까지 부른다. dry-run이면 호출 0(예정 수만 출력). */
export async function runJob(o: RunJobOptions): Promise<JobResult> {
  const print = o.print ?? ((l: string) => console.log(l));
  const sleep = o.sleepImpl ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = o.now ?? (() => new Date());
  const doFetch: MiniFetch = o.fetchImpl ?? ((u, init) => fetch(u, init));
  const waits = o.retryWaits ?? [2000, 5000, 15000];
  const tooFastWait = o.tooFastWaitMs ?? 30000;
  fs.mkdirSync(o.dir, { recursive: true });
  const prev = o.args.fresh ? null : readProgress(o.dir);
  const p: Progress = prev && prev.job === o.job
    ? { ...prev, planned_calls: o.tasks.length, stopped_reason: null }
    : { job: o.job, started_at: isoKst(now()), updated_at: isoKst(now()), planned_calls: o.tasks.length, done: [], empty: [], failed: {}, stopped_reason: null };
  const finished = new Set([...p.done, ...p.empty]);
  const todo = o.tasks.filter((t) => !finished.has(t.key));
  let gapMs = 1000 / o.args.rate;
  const alreadyDone = o.tasks.length - todo.length;
  print(
    `${o.job}: 예정 호출 ${o.tasks.length} · 이미 받음 ${alreadyDone} · 남음 ${todo.length} · 이번 상한 ${Math.min(todo.length, o.args.maxCalls)} · 예상 ${fmtSec((Math.min(todo.length, o.args.maxCalls) * gapMs) / 1000)}(초당 ${o.args.rate}건)`,
  );
  const result: JobResult = { planned: o.tasks.length, alreadyDone, remaining: todo.length, called: 0, ok: 0, empty: 0, failed: 0, stoppedReason: null, counts: {} };
  if (o.args.dryRun) {
    print(`${o.job}: --dry-run이라 부르지 않았어요.`);
    return result;
  }
  const save = () => {
    p.updated_at = isoKst(now());
    fs.writeFileSync(progressPath(o.dir), `${JSON.stringify(p, null, 1)}\n`);
  };
  const log = (key: string, cls: string, ms: number, url: string, code: string | null) => {
    fs.appendFileSync(logPath(o.dir), `${isoKst(now())}\t${key}\t${cls}${code ? `(${code})` : ''}\t${ms}ms\t${maskSecrets(url, o.secrets)}\n`);
  };
  let lastAt = 0;
  let tooFastCount = 0;
  outer: for (const t of todo) {
    let transientTries = 0;
    for (;;) {
      if (result.called >= o.args.maxCalls) {
        p.stopped_reason = 'max_calls';
        break outer;
      }
      const wait = lastAt + gapMs - Date.now();
      if (wait > 0) await sleep(wait);
      lastAt = Date.now();
      const t0 = Date.now();
      let c: Classified;
      let body = '';
      try {
        const res = await doFetch(t.url, o.headers ? { headers: o.headers } : undefined);
        body = await res.text();
        c = o.classify(res.status, body);
      } catch (e) {
        c = { cls: 'transient', code: null, message: maskSecrets(e instanceof Error ? e.message : String(e), o.secrets) };
      }
      result.called++;
      result.counts[c.cls] = (result.counts[c.cls] ?? 0) + 1;
      log(t.key, c.cls, Date.now() - t0, t.url, c.code);
      if (c.cls === 'ok' || c.cls === 'empty') {
        t.save(body);
        delete p.failed[t.key];
        if (c.cls === 'ok') {
          p.done.push(t.key);
          result.ok++;
        } else {
          p.empty.push(t.key);
          result.empty++;
        }
        tooFastCount = 0;
        save();
        break;
      }
      if (c.cls === 'transient') {
        if (transientTries < waits.length) {
          await sleep(waits[transientTries]!);
          transientTries++;
          continue;
        }
        p.failed[t.key] = { code: c.code, tries: (p.failed[t.key]?.tries ?? 0) + transientTries + 1 };
        result.failed++;
        save();
        break;
      }
      if (c.cls === 'too_fast') {
        tooFastCount++;
        if (tooFastCount >= 3) {
          p.stopped_reason = 'too_fast';
          break outer;
        }
        await sleep(tooFastWait);
        gapMs *= 2;
        continue;
      }
      // 즉시 멈춤: 하루 한도·권한·차단·요청 오류
      if (c.cls === 'bad_request') {
        p.failed[t.key] = { code: c.code, tries: (p.failed[t.key]?.tries ?? 0) + 1 };
        result.failed++;
      }
      p.stopped_reason = c.cls;
      if (c.cls === 'auth') print(`${o.job}: 권한·키 오류(코드 ${c.code ?? '-'}${c.message ? ` ${maskSecrets(c.message, o.secrets).slice(0, 80)}` : ''}) — ${o.authHint}`);
      break outer;
    }
  }
  result.stoppedReason = p.stopped_reason;
  save();
  const stopText = p.stopped_reason && p.stopped_reason !== 'auth' ? ` · 멈춤: ${STOP_TEXT[p.stopped_reason] ?? p.stopped_reason}` : '';
  print(
    `${o.job}: 이번 호출 ${result.called} · 받음 ${result.ok} · 빈 응답 ${result.empty} · 실패 ${result.failed} · 누적 받음 ${p.done.length} · 빈 응답 ${p.empty.length} · 실패 남음 ${Object.keys(p.failed).length}${stopText}`,
  );
  return result;
}
