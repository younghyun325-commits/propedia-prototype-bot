/**
 * A10-1 결제 공급자 어댑터. **실제 돈이 움직이면 안 된다** — 기본은 `fake`(네트워크 없음, 결정적).
 * `toss`는 TOSS_SECRET_KEY가 `test_`로 시작할 때만 만든다. 아니면 LIVE_KEY_BLOCKED를 던진다(S7 — 실결제 방지, H-73).
 * 키·paymentKey는 로그·응답·오류 글에 넣지 않는다.
 */
export type ConfirmResult = { ok: true; paymentKey: string } | { ok: false; code: string };
export type CancelResult = { ok: true } | { ok: false; code: string };

export interface PaymentProvider {
  readonly name: 'fake' | 'toss';
  confirm(input: { orderId: string; paymentKey: string; amount: number }): Promise<ConfirmResult>;
  cancel(input: { paymentKey: string; cancelAmount: number; reason: string }): Promise<CancelResult>;
}

export class LiveKeyBlockedError extends Error {
  readonly code = 'LIVE_KEY_BLOCKED';
  constructor() {
    super('LIVE_KEY_BLOCKED');
    this.name = 'LiveKeyBlockedError';
  }
}

/** 시험에서 실패를 만드는 가짜 결제 키 */
export const FAKE_FAIL_KEY = 'fake_fail';

export const fakeProvider: PaymentProvider = {
  name: 'fake',
  async confirm({ paymentKey, amount }) {
    if (paymentKey === FAKE_FAIL_KEY) return { ok: false, code: 'FAKE_DECLINED' };
    if (!paymentKey.startsWith('fake_') || !Number.isInteger(amount) || amount <= 0) return { ok: false, code: 'FAKE_INVALID' };
    return { ok: true, paymentKey };
  },
  async cancel({ paymentKey, cancelAmount }) {
    if (paymentKey === FAKE_FAIL_KEY) return { ok: false, code: 'FAKE_DECLINED' };
    if (!paymentKey.startsWith('fake_') || !Number.isInteger(cancelAmount) || cancelAmount <= 0) return { ok: false, code: 'FAKE_INVALID' };
    return { ok: true };
  },
};

export const TOSS_API = 'https://api.tosspayments.com/v1/payments';

type FetchLike = (input: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

const tossCode = async (r: { status: number; json(): Promise<unknown> }) => {
  try {
    const b = (await r.json()) as { code?: unknown };
    return typeof b.code === 'string' && /^[A-Z0-9_]{1,64}$/.test(b.code) ? b.code : `HTTP_${r.status}`;
  } catch {
    return `HTTP_${r.status}`;
  }
};

/** 토스페이먼츠 — test_ 키만(getProvider가 확인). Basic base64(시크릿 + ':') */
export function tossProvider(secretKey: string, fetchImpl: FetchLike = fetch as unknown as FetchLike): PaymentProvider {
  const auth = `Basic ${btoa(`${secretKey}:`)}`;
  const post = (url: string, body: unknown) =>
    fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  return {
    name: 'toss',
    async confirm({ orderId, paymentKey, amount }) {
      try {
        const r = await post(`${TOSS_API}/confirm`, { paymentKey, orderId, amount });
        if (!r.ok) return { ok: false, code: await tossCode(r) };
        return { ok: true, paymentKey };
      } catch {
        return { ok: false, code: 'NETWORK' };
      }
    },
    async cancel({ paymentKey, cancelAmount, reason }) {
      try {
        const r = await post(`${TOSS_API}/${encodeURIComponent(paymentKey)}/cancel`, { cancelReason: reason, cancelAmount });
        if (!r.ok) return { ok: false, code: await tossCode(r) };
        return { ok: true };
      } catch {
        return { ok: false, code: 'NETWORK' };
      }
    },
  };
}

/** PAYMENT_PROVIDER 기본 fake. toss인데 TOSS_SECRET_KEY가 test_로 시작하지 않으면(빈 값·live_ 포함) LIVE_KEY_BLOCKED */
export function getProvider(env: Record<string, string | undefined>, fetchImpl?: FetchLike): PaymentProvider {
  const name = (env.PAYMENT_PROVIDER ?? 'fake').trim() || 'fake';
  if (name === 'fake') return fakeProvider;
  if (name === 'toss') {
    const key = env.TOSS_SECRET_KEY ?? '';
    if (!key.startsWith('test_')) throw new LiveKeyBlockedError();
    return tossProvider(key, fetchImpl);
  }
  // 모르는 이름은 돈이 움직이지 않는 쪽으로
  throw new LiveKeyBlockedError();
}

/** /api/health 등 표시용 이름(예외를 던지지 않음) */
export function providerName(env: Record<string, string | undefined>): 'fake' | 'toss' | 'blocked' {
  try {
    return getProvider(env).name;
  } catch {
    return 'blocked';
  }
}
