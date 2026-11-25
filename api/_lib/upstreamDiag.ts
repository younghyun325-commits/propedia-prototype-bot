/**
 * P51S D162 브이월드 실패 진단 헤더(한 곳). /api/wms(wmsRelay.ts)와 /api/parcel-at(parcelAt.ts)이 같이 쓴다.
 *
 * Vercel 로그 없이도 curl로 원인을 볼 수 있게, 응답 헤더에 **고정된 짧은 값만** 싣는다:
 * - 모든 응답: x-propedia-region(함수가 돈 지역) · x-propedia-build(배포 커밋 앞 7자리)
 * - 실패 응답만: x-propedia-upstream-status(브이월드 HTTP 상태 · 연결 실패 0 · 시간 초과 timeout · 부르지 않음 skipped)
 *               x-propedia-upstream-type(브이월드 content-type 앞부분, 40자·허용 문자만)
 *               x-propedia-upstream-hint(아래 표에서 고른 단어 하나)
 * 브이월드 본문은 그대로 내보내지 않는다(단어 검사에만 쓰고 버림). 키·도메인·좌표·사용자 조건은 어디에도 넣지 않는다.
 * 이 파일은 src/를 import하지 않는다(Vercel이 api/ 파일을 따로 바꿔 실행, P27).
 */

export type UpstreamHint = 'foreign_blocked' | 'domain_not_registered' | 'incorrect_key' | 'service_error' | 'unknown';

/** 본문 앞에서 검사하는 바이트 수 */
export const HINT_SCAN_BYTES = 2000;

/** 위에서부터 먼저 걸리는 것(대소문자 무시) */
export const HINT_RULES: readonly (readonly [Exclude<UpstreamHint, 'unknown'>, readonly string[]])[] = [
  ['foreign_blocked', ['국외', '해외', 'foreign', 'overseas', 'country']],
  ['domain_not_registered', ['domain', '도메인', 'referer', 'INCORRECT_DOMAIN', '서비스URL']],
  ['incorrect_key', ['INCORRECT_KEY', '인증키', 'invalid key', 'UNREGISTERED_KEY']],
  ['service_error', ['ServiceException', 'ServiceExceptionReport', 'error']],
];

/** 본문(바이트 또는 글) 앞 2,000바이트 → 고정 단어 하나 */
export function upstreamHint(body: Uint8Array | string | null | undefined): UpstreamHint {
  if (body === null || body === undefined) return 'unknown';
  let text: string;
  try {
    const bytes = typeof body === 'string' ? new TextEncoder().encode(body) : body;
    if (!bytes.length) return 'unknown';
    text = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, HINT_SCAN_BYTES)).toLowerCase();
  } catch {
    return 'unknown';
  }
  for (const [hint, words] of HINT_RULES) if (words.some((w) => text.includes(w.toLowerCase()))) return hint;
  return 'unknown';
}

/** content-type 앞부분(세미콜론 앞) → 영문·숫자·`/`·`+`·`-`·`.`만, 최대 40자. 없으면 'none' */
export function cleanUpstreamType(ct: string | null | undefined): string {
  const s = (ct ?? '').split(';')[0]!.trim().replace(/[^A-Za-z0-9/+\-.]/g, '').slice(0, 40);
  return s || 'none';
}

export type UpstreamStatus = number | 'timeout' | 'skipped';

export interface UpstreamDiag {
  status: UpstreamStatus;
  type: string;
  hint: UpstreamHint;
}

type Env = Record<string, string | undefined>;
const procEnv = (): Env => (globalThis as { process?: { env?: Env } }).process?.env ?? {};

export const serverRegion = (env: Env = procEnv()): string => env.VERCEL_REGION || 'local';
export const serverBuild = (env: Env = procEnv()): string => (env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 7);

/** 모든 응답에 붙이는 두 헤더 */
export function serverHeaders(env: Env = procEnv()): Record<string, string> {
  return { 'x-propedia-region': serverRegion(env), 'x-propedia-build': serverBuild(env) };
}

/** 실패 응답에만 붙이는 세 헤더 */
export function upstreamHeaders(d: UpstreamDiag): Record<string, string> {
  return {
    'x-propedia-upstream-status': String(d.status),
    'x-propedia-upstream-type': cleanUpstreamType(d.type),
    'x-propedia-upstream-hint': d.hint,
  };
}
