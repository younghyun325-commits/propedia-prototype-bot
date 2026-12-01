/** P00(A13) 로그인 오류 분류·콜백 분류·카카오 테스터 판정(순수). 네트워크 없음. */
import { describe, expect, it } from 'vitest';
import { classifyCallback, classifyOtpError, OTP_ERROR_TEXT, paramsOf } from '../../src/features/auth/authErrors';
import { nextAllowed, testerCode } from '../../src/features/auth/authModel';
import { identitiesOf, kakaoSubsOf } from '../../src/server/identity';
// @ts-expect-error — .mjs
import { codeOfUserId, kakaoSubsOfUser, pickUserByCode } from '../../scripts/tester-add.mjs';
import { readFileSync } from 'node:fs';

describe('classifyOtpError — 설치본 auth-js 코드 이름', () => {
  it('설치본 ErrorCode에 쓰는 코드가 모두 있다', () => {
    const src = readFileSync('node_modules/@supabase/auth-js/dist/module/lib/error-codes.d.ts', 'utf8');
    for (const c of ['over_email_send_rate_limit', 'over_request_rate_limit', 'otp_disabled', 'signup_disabled', 'otp_expired', 'flow_state_expired']) expect(src).toContain(`'${c}'`);
  });
  it('RATE_LIMIT: 429 또는 한도 코드', () => {
    expect(classifyOtpError({ status: 429 })).toBe('RATE_LIMIT');
    expect(classifyOtpError({ status: 400, code: 'over_email_send_rate_limit' })).toBe('RATE_LIMIT');
    expect(classifyOtpError({ code: 'over_request_rate_limit' })).toBe('RATE_LIMIT');
  });
  it('NOT_INVITED: otp_disabled·signup_disabled', () => {
    expect(classifyOtpError({ status: 422, code: 'otp_disabled', name: 'AuthApiError' })).toBe('NOT_INVITED');
    expect(classifyOtpError({ status: 422, code: 'signup_disabled' })).toBe('NOT_INVITED');
  });
  it('OTHER: 모르는 입력·빈 값', () => {
    for (const e of [null, undefined, 'x', 42, {}, { status: 500 }, { code: 'unexpected_failure' }]) expect(classifyOtpError(e)).toBe('OTHER');
  });
  it('문구에 원문·이메일 자리가 없다', () => {
    for (const t of Object.values(OTP_ERROR_TEXT)) expect(t).not.toMatch(/@|\{|\}/);
  });
});

const base = (q: string, extra: Partial<Parameters<typeof classifyCallback>[0]> = {}) =>
  classifyCallback({ params: paramsOf(q, ''), initError: null, hasSession: true, nextAllowed: true, next: '/me', ...extra });

describe('classifyCallback 5종', () => {
  it('LINK_EXPIRED: error_code=otp_expired(쿼리·해시)', () => {
    expect(base('?error=access_denied&error_code=otp_expired')).toEqual({ kind: 'fail', reason: 'LINK_EXPIRED' });
    expect(classifyCallback({ params: paramsOf('', '#error_code=otp_expired'), initError: null, hasSession: false, nextAllowed: true, next: '/me' })).toEqual({ kind: 'fail', reason: 'LINK_EXPIRED' });
  });
  it('OTHER_BROWSER: 코드 교환 실패(PKCE 검증값 없음)', () => {
    expect(base('?code=x', { initError: { name: 'AuthPKCECodeVerifierMissingError', code: 'pkce_code_verifier_not_found', status: 400 }, hasSession: false })).toEqual({ kind: 'fail', reason: 'OTHER_BROWSER' });
    expect(base('?code=x', { initError: { code: 'bad_code_verifier' }, hasSession: false }).kind).toBe('fail');
  });
  it('PROVIDER_ERROR: error=access_denied(카카오 취소)', () => {
    expect(base('?error=access_denied&error_description=user+cancelled')).toEqual({ kind: 'fail', reason: 'PROVIDER_ERROR' });
  });
  it('NO_SESSION: 교환은 됐는데 세션 없음', () => {
    expect(base('?code=x', { hasSession: false })).toEqual({ kind: 'fail', reason: 'NO_SESSION' });
  });
  it('BAD_NEXT: 허용 목록 밖이면 로그인 유지하고 /me', () => {
    expect(nextAllowed('//evil.com')).toBe(false);
    expect(nextAllowed('/ops')).toBe(true);
    expect(nextAllowed(null)).toBe(true);
    expect(nextAllowed('/me')).toBe(true);
    expect(base('', { nextAllowed: nextAllowed('https://evil.com'), next: '/me' })).toEqual({ kind: 'BAD_NEXT', next: '/me' });
    expect(base('', { next: '/ops' })).toEqual({ kind: 'ok', next: '/ops' });
  });
});

describe('카카오 테스터 판정 = auth.identities.provider_id(P00-4)', () => {
  const user = {
    id: '1a2b3c4d-0000-4000-8000-000000000001',
    user_metadata: { sub: 'META-SUB' },
    identities: [
      { id: 'KAKAO-PROVIDER-ID', identity_id: 'uuid-x', provider: 'kakao', identity_data: { sub: 'DATA-SUB' } },
      { id: 'mail-id', provider: 'email' },
    ],
  };
  it('서버 identitiesOf는 identity의 id 칸(provider_id)만 쓴다', () => {
    expect(kakaoSubsOf(identitiesOf(user.identities))).toEqual(['KAKAO-PROVIDER-ID']);
  });
  it('tester:add --user 경로도 같은 값', () => {
    expect(kakaoSubsOfUser(user)).toEqual(kakaoSubsOf(identitiesOf(user.identities)));
  });
  it('코드는 사용자 id 앞 8자(화면·스크립트 같음), 정확히 하나일 때만 고름', () => {
    expect(testerCode(user.id)).toBe('1a2b3c4d');
    expect(codeOfUserId(user.id)).toBe(testerCode(user.id));
    expect(pickUserByCode([user], '1A2B3C4D')).toMatchObject({ ok: true });
    expect(pickUserByCode([user, { ...user }], '1a2b3c4d')).toEqual({ ok: false, why: 'ambiguous' });
    expect(pickUserByCode([user], 'zzzz')).toEqual({ ok: false, why: 'bad_code' });
    expect(pickUserByCode([user], 'ffffffff')).toEqual({ ok: false, why: 'not_found' });
  });
});
