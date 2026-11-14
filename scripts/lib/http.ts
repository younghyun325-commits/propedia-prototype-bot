/**
 * 수집 스크립트용 HTTP 도우미: 요청 사이 간격, 재시도, 한국어 오류.
 * 오류 메시지에서 키를 가린다(URL에 키가 들어가는 API가 있어서).
 */
import { maskSecrets } from './env';

export const REQUEST_GAP_MS = 300;
export const MAX_RETRIES = 3;

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let lastRequestAt = 0;

export interface FetchJsonOptions {
  /** 오류 안내에 쓸 이름(예: "ECOS StatisticSearch") */
  label: string;
  /** 오류 메시지에서 가릴 값 */
  secrets: readonly (string | null)[];
  retries?: number;
  gapMs?: number;
  fetchImpl?: typeof fetch;
  /** 응답 내용 검사. throw하면 그 시도를 실패로 보고 다시 시도한다(게이트웨이 일시 오류 등). */
  check?: (body: unknown) => void;
  /** 재시도 전 대기 기본값(시도 횟수만큼 곱한다). 없으면 gapMs */
  backoffMs?: number;
}

export class FetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FetchError';
  }
}

/** 요청 사이 gapMs를 두고, 실패하면 retries번까지 다시 시도한다(첫 시도 + 재시도). 본문 문자열을 돌려준다. */
export async function fetchText(url: string, opt: FetchJsonOptions): Promise<string> {
  return withRetry(url, opt, (t) => {
    opt.check?.(t);
    return t;
  });
}

/** fetchText + JSON 파싱(파싱 실패도 재시도 대상) */
export async function fetchJson(url: string, opt: FetchJsonOptions): Promise<unknown> {
  return withRetry(url, opt, (text) => {
    let json: unknown;
    try {
      json = JSON.parse(text) as unknown;
    } catch {
      throw new Error(`JSON이 아닌 응답: ${text.slice(0, 120)}`);
    }
    opt.check?.(json);
    return json;
  });
}

async function withRetry<T>(
  url: string,
  opt: FetchJsonOptions,
  parse: (text: string) => T,
): Promise<T> {
  const retries = opt.retries ?? MAX_RETRIES;
  const gap = opt.gapMs ?? REQUEST_GAP_MS;
  const doFetch = opt.fetchImpl ?? fetch;
  let lastErr = '';
  for (let attempt = 0; attempt <= retries; attempt++) {
    const wait = lastRequestAt + gap - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    try {
      const res = await doFetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return parse(await res.text());
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
      if (attempt < retries) await sleep((opt.backoffMs ?? gap) * (attempt + 1));
    }
  }
  throw new FetchError(
    maskSecrets(`${opt.label} 요청이 ${retries + 1}번 모두 실패했어요: ${lastErr}`, opt.secrets),
  );
}
