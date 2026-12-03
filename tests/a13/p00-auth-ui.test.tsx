/** P00(A13) 로그인 화면: 오류 분류 문구·다시 받기 60초·콜백 실패 이유·쿼리 지우기·이메일·토큰이 화면·콘솔에 없음. 네트워크 없음. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { __setSupabaseForTest } from '../../src/lib/supabase/client';
import { AUTH_COPY } from '../../src/features/auth/authModel';
import { CALLBACK_FAIL_TEXT, OTP_ERROR_TEXT } from '../../src/features/auth/authErrors';
import { preloadAllScreens } from '../../src/lazyScreens';

const EMAIL = 'secret.tester@example.invalid';
const TOKEN = 'TOKENSECRET123';
const logs: string[] = [];

beforeEach(() => {
  logs.length = 0;
  for (const k of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, k).mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(' ')));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  __setSupabaseForTest(undefined);
  expect(logs.join('\n')).not.toContain(EMAIL);
  expect(logs.join('\n')).not.toContain(TOKEN);
});

const open = async (path: string) => {
  await preloadAllScreens();
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [path] });
  render(<RouterProvider router={r} />);
  return r;
};

const fakeClient = (otp: () => Promise<{ error: unknown }>, extra: Record<string, unknown> = {}) => ({
  auth: {
    getSession: async () => ({ data: { session: null } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    signInWithOtp: otp,
    ...extra,
  },
  from: () => ({ select: () => ({ order: () => ({ limit: async () => ({ data: [], error: null }) }) }) }),
});

const sendEmail = () => {
  fireEvent.change(screen.getByTestId('login-email'), { target: { value: EMAIL } });
  fireEvent.click(screen.getByTestId('login-email-send'));
};

describe('이메일 링크 요청', () => {
  it('RATE_LIMIT 문구 + 분류 코드, 원문·이메일 없음, 버튼 잠김', async () => {
    __setSupabaseForTest(fakeClient(async () => ({ error: { status: 429, code: 'over_email_send_rate_limit', message: `rate ${EMAIL}` } })) as never);
    await open('/login');
    await waitFor(() => expect(screen.getByTestId('login-email-send')).not.toBeDisabled());
    sendEmail();
    await waitFor(() => expect(screen.getByTestId('login-msg').textContent).toBe(OTP_ERROR_TEXT.RATE_LIMIT));
    expect(screen.getByTestId('login-msg-code').textContent).toBe('RATE_LIMIT');
    expect(screen.getByTestId('login-email-send')).toBeDisabled();
    expect(document.body.textContent).not.toContain('rate ');
  });
  it('NOT_INVITED 문구', async () => {
    __setSupabaseForTest(fakeClient(async () => ({ error: { status: 422, code: 'otp_disabled' } })) as never);
    await open('/login');
    await waitFor(() => expect(screen.getByTestId('login-email-send')).not.toBeDisabled());
    sendEmail();
    await waitFor(() => expect(screen.getByTestId('login-msg').textContent).toBe(OTP_ERROR_TEXT.NOT_INVITED));
  });
  it('성공 문구(같은 브라우저 안내) + 60초 잠금, 남은 초 표시, 60초 뒤 다시 켜짐', async () => {
    let n = 0;
    __setSupabaseForTest(
      fakeClient(async () => {
        n += 1;
        return { error: null };
      }) as never,
    );
    await open('/login');
    await waitFor(() => expect(screen.getByTestId('login-email-send')).not.toBeDisabled());
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    sendEmail();
    await waitFor(() => expect(screen.getByTestId('login-msg').textContent).toBe(AUTH_COPY.emailSent));
    expect(AUTH_COPY.emailSent).toContain('이 브라우저에서');
    const btn = screen.getByTestId('login-email-send');
    expect(btn).toBeDisabled();
    expect(btn.textContent).toBe(AUTH_COPY.emailResend(60));
    act(() => void vi.advanceTimersByTime(18_000));
    expect(btn.textContent).toBe(AUTH_COPY.emailResend(42));
    fireEvent.click(btn);
    expect(n).toBe(1);
    act(() => void vi.advanceTimersByTime(43_000));
    expect(btn).not.toBeDisabled();
    expect(btn.textContent).toBe(AUTH_COPY.emailButton);
  });
});

describe('/auth/callback 실패 이유', () => {
  const cases: [string, Record<string, unknown>, keyof typeof CALLBACK_FAIL_TEXT][] = [
    ['?error=access_denied&error_code=otp_expired', {}, 'LINK_EXPIRED'],
    [`?code=${TOKEN}`, { initialize: async () => ({ error: { name: 'AuthPKCECodeVerifierMissingError', code: 'pkce_code_verifier_not_found', status: 400 } }) }, 'OTHER_BROWSER'],
    ['?error=access_denied', {}, 'PROVIDER_ERROR'],
    [`?code=${TOKEN}`, { initialize: async () => ({ error: null }) }, 'NO_SESSION'],
  ];
  for (const [q, extra, reason] of cases) {
    it(`${reason}: 분류 문구·코드, 주소 쿼리 지움, 토큰 없음`, async () => {
      window.history.replaceState(null, '', `/auth/callback${q}&next=%2Fme`);
      __setSupabaseForTest(fakeClient(async () => ({ error: null }), extra) as never);
      await open(`/auth/callback${q}&next=%2Fme`);
      await waitFor(() => expect(screen.getByTestId('auth-callback').getAttribute('data-reason')).toBe(reason));
      expect(screen.getByTestId('auth-callback-msg').textContent).toBe(CALLBACK_FAIL_TEXT[reason]);
      expect(screen.getByTestId('auth-callback-code').textContent).toBe(reason);
      await waitFor(() => expect(window.location.search).toBe(''));
      expect(document.body.textContent).not.toContain(TOKEN);
    });
  }
  it('BAD_NEXT: 세션이 있으면 허용 목록 밖 next 대신 /me', async () => {
    __setSupabaseForTest(
      fakeClient(async () => ({ error: null }), {
        initialize: async () => ({ error: null }),
        getSession: async () => ({ data: { session: { access_token: TOKEN, user: { id: 'u1' } } } }),
      }) as never,
    );
    const r = await open('/auth/callback?next=%2F%2Fevil.com');
    await waitFor(() => expect(r.state.location.pathname).toBe('/me'));
  });
});
