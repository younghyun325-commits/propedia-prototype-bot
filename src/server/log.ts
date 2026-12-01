/**
 * A08-3 서버 로그 한 곳. 서버 코드는 console을 직접 부르지 않고 이것만 쓴다(tests/a08/server-log가 감시).
 * 키 이름에 payload·budget·price·phone·email·token(그리고 authorization·contact·password·secret·key)이 들어간 값은 깊이와 상관없이 `[redacted]`.
 * 글(string) 로그도 이메일·전화번호·Bearer 토큰 모양을 가린다.
 */
// A10-2: 결제 키(paymentKey·provider_payment_key)·시크릿·Authorization도 이름으로 가린다(key·secret·authorization에 이미 걸리지만 목록에 분명히 둔다)
const SENSITIVE_KEY = /payload|budget|price|phone|email|token|authorization|contact|password|secret|key|amount|asking|paymentKey|provider_payment_key/i;

export function redact(v: unknown, depth = 0): unknown {
  if (depth > 6) return '[depth]';
  if (typeof v === 'string') return redactText(v);
  if (Array.isArray(v)) return v.map((x) => redact(x, depth + 1));
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) out[k] = SENSITIVE_KEY.test(k) ? '[redacted]' : redact(x, depth + 1);
    return out;
  }
  return v;
}

export function redactText(s: string): string {
  return s
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/\b0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}\b/g, '[phone]')
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[jwt]')
    .replace(/sb_(secret|publishable)_[A-Za-z0-9_-]+/g, '[key]')
    // 결제 키·토스 키 모양(fake_…·test_sk_…·live_sk_…·test_ck_…·tgen_…)
    .replace(/\b(fake|tgen)_[A-Za-z0-9_-]{4,}/g, '[paykey]')
    .replace(/\b(test|live)_(sk|ck|gck|gsk)_[A-Za-z0-9_-]+/g, '[paykey]');
}

export type LogFn = (event: string, fields?: Record<string, unknown>) => void;

/** 한 줄 로그: `server <event> {가린 칸}` */
export const serverLog: LogFn = (event, fields) => {
  const body = fields ? ` ${JSON.stringify(redact(fields))}` : '';
  console.log(`server ${redactText(event)}${body}`);
};
