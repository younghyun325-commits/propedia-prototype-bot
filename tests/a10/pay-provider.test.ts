/** A10-1 가격 계산·결제 공급자 어댑터(네트워크 없음 — toss는 fetch를 가짜로). */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import { amountFor, orderNameFor, PRICING } from '../../src/server/pay/pricing';
import { FAKE_FAIL_KEY, fakeProvider, getProvider, LiveKeyBlockedError, providerName, TOSS_API, tossProvider } from '../../src/server/pay/provider';
import { parsePricing, pricingJson } from '../../scripts/pay/build-pricing';

const ROOT = path.join(__dirname, '..', '..');

describe('가격표', () => {
  it('pricing.json = pricing.yaml(build:pricing)', () => {
    const { file, problems } = parsePricing(YAML.parse(fs.readFileSync(path.join(ROOT, 'data-src', 'pricing.yaml'), 'utf8')));
    expect(problems).toEqual([]);
    expect(fs.readFileSync(path.join(ROOT, 'src', 'data', 'pay', 'pricing.json'), 'utf8')).toBe(pricingJson(file!));
  });
  it('H-72 임시값 4,900원 · 최대 5건', () => {
    expect(PRICING.unit_price_per_item).toBe(4900);
    expect(PRICING.max_items).toBe(5);
  });
  it('0개·6개 거부, 금액 = 개수 × 단가(정수 원)', () => {
    expect(amountFor(0)).toEqual({ ok: false, code: 'NO_ITEMS' });
    expect(amountFor(6)).toEqual({ ok: false, code: 'TOO_MANY_ITEMS' });
    expect(amountFor(1.5)).toEqual({ ok: false, code: 'NO_ITEMS' });
    for (let n = 1; n <= 5; n++) {
      const r = amountFor(n);
      expect(r).toEqual({ ok: true, amount: n * 4900, count: n });
      if (r.ok) expect(Number.isInteger(r.amount)).toBe(true);
    }
    expect(orderNameFor(3)).toBe('확인 요청 3건');
  });
  it('잘못된 yaml은 거부', () => {
    expect(parsePricing({ version: 'x', currency: 'KRW', unit_price_per_item: 49.5, max_items: 5, refund: { zero_response: 'full_item', other: 'none' } }).file).toBeNull();
    expect(parsePricing({ version: 'x', currency: 'USD', unit_price_per_item: 4900, max_items: 9, refund: {} }).problems.length).toBe(4);
  });
});

describe('가짜 공급자', () => {
  it('fake_로 시작 + 양수 금액이면 성공, 네트워크 없음', async () => {
    expect(await fakeProvider.confirm({ orderId: 'pb_x', paymentKey: 'fake_abc', amount: 4900 })).toEqual({ ok: true, paymentKey: 'fake_abc' });
    expect(await fakeProvider.cancel({ paymentKey: 'fake_abc', cancelAmount: 4900, reason: 'r' })).toEqual({ ok: true });
  });
  it('fake_fail → 실패, 그 밖 키·0원 → 실패', async () => {
    expect(await fakeProvider.confirm({ orderId: 'pb_x', paymentKey: FAKE_FAIL_KEY, amount: 4900 })).toEqual({ ok: false, code: 'FAKE_DECLINED' });
    expect((await fakeProvider.confirm({ orderId: 'pb_x', paymentKey: 'tgen_x', amount: 4900 })).ok).toBe(false);
    expect((await fakeProvider.confirm({ orderId: 'pb_x', paymentKey: 'fake_x', amount: 0 })).ok).toBe(false);
  });
});

describe('실결제 방지(S7)', () => {
  it('기본은 fake', () => {
    expect(getProvider({}).name).toBe('fake');
    expect(getProvider({ PAYMENT_PROVIDER: 'fake', TOSS_SECRET_KEY: 'live_sk_x' }).name).toBe('fake');
  });
  it('toss + live 키 → LIVE_KEY_BLOCKED', () => {
    expect(() => getProvider({ PAYMENT_PROVIDER: 'toss', TOSS_SECRET_KEY: 'live_sk_abc' })).toThrow(LiveKeyBlockedError);
  });
  it('toss + 빈 키 → LIVE_KEY_BLOCKED', () => {
    expect(() => getProvider({ PAYMENT_PROVIDER: 'toss' })).toThrow(LiveKeyBlockedError);
    expect(() => getProvider({ PAYMENT_PROVIDER: 'toss', TOSS_SECRET_KEY: '' })).toThrow(/LIVE_KEY_BLOCKED/);
  });
  it('toss + test 키 → 토스 어댑터', () => {
    expect(getProvider({ PAYMENT_PROVIDER: 'toss', TOSS_SECRET_KEY: 'test_sk_abc' }).name).toBe('toss');
  });
  it('모르는 공급자 이름도 막음, 표시용 이름은 예외 없이', () => {
    expect(() => getProvider({ PAYMENT_PROVIDER: 'paypal' })).toThrow(LiveKeyBlockedError);
    expect(providerName({ PAYMENT_PROVIDER: 'toss', TOSS_SECRET_KEY: 'live_sk_x' })).toBe('blocked');
    expect(providerName({})).toBe('fake');
  });
});

describe('env:check payment_test_only', () => {
  const ok = { VITE_SUPABASE_URL: 'https://a.supabase.co', SUPABASE_URL: 'https://a.supabase.co', VITE_SUPABASE_ANON_KEY: 'sb_publishable_x', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_y' };
  const pay = async (extra: Record<string, string>) => {
    // @ts-expect-error — .mjs
    const { checkEnv } = await import('../../scripts/env-check.mjs');
    return (checkEnv({ ...ok, ...extra }).checks as { id: string; ok: boolean }[]).find((c) => c.id === 'payment_test_only')!.ok;
  };
  it('없음·fake 통과, live 키·toss인데 키 없음 실패', async () => {
    expect(await pay({})).toBe(true);
    expect(await pay({ PAYMENT_PROVIDER: 'fake' })).toBe(true);
    expect(await pay({ PAYMENT_PROVIDER: 'toss', TOSS_SECRET_KEY: 'test_sk_1', TOSS_CLIENT_KEY: 'test_ck_1' })).toBe(true);
    expect(await pay({ TOSS_SECRET_KEY: 'live_sk_1' })).toBe(false);
    expect(await pay({ PAYMENT_PROVIDER: 'toss' })).toBe(false);
  });
});

describe('토스 어댑터(가짜 fetch)', () => {
  type Call = { url: string; init: { method: string; headers: Record<string, string>; body: string } };
  const mk = (status: number, body: unknown) => {
    const calls: Call[] = [];
    const f = async (url: string, init: Call['init']) => {
      calls.push({ url, init });
      return { ok: status >= 200 && status < 300, status, json: async () => body };
    };
    return { calls, f };
  };
  it('confirm 요청 모양·Basic 인증', async () => {
    const { calls, f } = mk(200, { status: 'DONE' });
    const p = tossProvider('test_sk_abc', f);
    expect(await p.confirm({ orderId: 'pb_1', paymentKey: 'tgen_1', amount: 9800 })).toEqual({ ok: true, paymentKey: 'tgen_1' });
    expect(calls[0]!.url).toBe(`${TOSS_API}/confirm`);
    expect(calls[0]!.init.method).toBe('POST');
    expect(calls[0]!.init.headers.Authorization).toBe(`Basic ${btoa('test_sk_abc:')}`);
    expect(JSON.parse(calls[0]!.init.body)).toEqual({ paymentKey: 'tgen_1', orderId: 'pb_1', amount: 9800 });
  });
  it('cancel 요청 주소·본문', async () => {
    const { calls, f } = mk(200, {});
    expect(await tossProvider('test_sk_abc', f).cancel({ paymentKey: 'tgen_1', cancelAmount: 4900, reason: '응답 없음 환불' })).toEqual({ ok: true });
    expect(calls[0]!.url).toBe(`${TOSS_API}/tgen_1/cancel`);
    expect(JSON.parse(calls[0]!.init.body)).toEqual({ cancelReason: '응답 없음 환불', cancelAmount: 4900 });
  });
  it('오류는 결제사 코드만, 이상한 코드·네트워크 오류는 정해진 값', async () => {
    expect(await tossProvider('test_sk_abc', mk(400, { code: 'INVALID_CARD', message: '카드 정보…' }).f).confirm({ orderId: 'a', paymentKey: 'b', amount: 1 })).toEqual({ ok: false, code: 'INVALID_CARD' });
    expect(await tossProvider('test_sk_abc', mk(500, { code: 'bad code with spaces' }).f).confirm({ orderId: 'a', paymentKey: 'b', amount: 1 })).toEqual({ ok: false, code: 'HTTP_500' });
    const boom = async () => {
      throw new Error('test_sk_abc leaked?');
    };
    const r = await tossProvider('test_sk_abc', boom).confirm({ orderId: 'a', paymentKey: 'b', amount: 1 });
    expect(r).toEqual({ ok: false, code: 'NETWORK' });
  });
});
