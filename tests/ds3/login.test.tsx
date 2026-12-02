/**
 * DS3-2 새 로그인 `/login`: 옛 화면과 같은 동작(카카오 닉네임만·redirectTo /auth/callback·이메일 링크 등록 테스터만·60초 다시 받기·오류 분류) + 새 문구(plain.login)
 * + 카카오 버튼 글자 대비 4.5:1 이상, 서버 연결 전이면 "로그인할 수 없어요", 로그인 없이 둘러보기 → `/`. 네트워크 없음(클라이언트를 바꿔 끼움).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { __setSupabaseForTest } from '../../src/lib/supabase/client';
import { preloadAllScreens } from '../../src/lazyScreens';
import { setUiForce } from '../../src/ui/uiV2';
import { plainLogin } from '../../src/copy/plainLogin';
import { RESEND_COOLDOWN_S } from '../../src/features/auth/authErrors';

const ROOT = path.resolve(__dirname, '../..');
const L = plainLogin;

beforeEach(() => setUiForce(null));
afterEach(() => {
  cleanup();
  __setSupabaseForTest(undefined);
  setUiForce('v1');
});

const open = async (p: string) => {
  await preloadAllScreens();
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [p] });
  render(<RouterProvider router={r} />);
  return r;
};
function fakeClient(over: Record<string, unknown> = {}) {
  const calls: { oauth: unknown[]; otp: unknown[] } = { oauth: [], otp: [] };
  const client = {
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signInWithOAuth: async (a: unknown) => {
        calls.oauth.push(a);
        return { error: null };
      },
      signInWithOtp: async (a: unknown) => {
        calls.otp.push(a);
        return { error: null };
      },
      ...over,
    },
  };
  __setSupabaseForTest(client as never);
  return calls;
}

/** WCAG 상대 휘도 대비 */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

describe('DS3-2 새 로그인', () => {
  it('새 셸(bare)·구성: 앱 아이콘 → 가로 로고 → 제목 두 줄 → 카카오 → 접힌 이메일 → 둘러보기', async () => {
    fakeClient();
    await open('/login');
    expect(screen.getByTestId('login-v2')).toBeInTheDocument();
    expect(screen.getByTestId('v2-shell').getAttribute('data-chrome')).toBe('bare');
    expect(screen.getByTestId('page-title').textContent).toBe(L.title.join(''));
    expect(screen.getByTestId('login-kakao').textContent).toBe(L.kakao);
    expect(screen.getByTestId('login-email-more')).not.toHaveAttribute('open');
    expect(screen.getByTestId('login-email-summary').textContent).toContain(L.emailMore);
    expect(screen.getByTestId('login-browse').getAttribute('href')).toBe('/');
  });
  it('카카오: provider kakao · redirectTo /auth/callback?next= · scopes 닉네임만(옛 화면과 같음)', async () => {
    const calls = fakeClient();
    await open('/login?next=%2Fme');
    await waitFor(() => expect(screen.getByTestId('login-kakao')).not.toBeDisabled());
    fireEvent.click(screen.getByTestId('login-kakao'));
    await waitFor(() => expect(calls.oauth.length).toBe(1));
    const a = calls.oauth[0] as { provider: string; options: { redirectTo: string; scopes: string } };
    expect(a.provider).toBe('kakao');
    expect(a.options.redirectTo).toMatch(/\/auth\/callback\?next=%2Fme$/);
    expect(a.options.scopes).toBe('profile_nickname');
  });
  it('이메일: 등록 테스터만(shouldCreateUser false) · 보낸 뒤 60초 다시 받기 잠금 · 잘못된 주소 안내', async () => {
    const calls = fakeClient();
    await open('/login');
    await waitFor(() => expect(screen.getByTestId('login-email')).not.toBeDisabled());
    fireEvent.change(screen.getByTestId('login-email'), { target: { value: 'not-mail' } });
    fireEvent.submit(screen.getByTestId('login-email-form'));
    expect(screen.getByTestId('login-msg').textContent).toBe(L.emailInvalid);
    fireEvent.change(screen.getByTestId('login-email'), { target: { value: 'a@b.co' } });
    await act(async () => {
      fireEvent.submit(screen.getByTestId('login-email-form'));
    });
    await waitFor(() => expect(calls.otp.length).toBe(1));
    expect((calls.otp[0] as { options: { shouldCreateUser: boolean } }).options.shouldCreateUser).toBe(false);
    expect(screen.getByTestId('login-msg').textContent).toBe(L.emailSent);
    const send = screen.getByTestId('login-email-send');
    expect(send).toBeDisabled();
    expect(Number(send.getAttribute('data-cooldown'))).toBe(RESEND_COOLDOWN_S);
    expect(send.textContent).toBe(`${RESEND_COOLDOWN_S}${L.emailResendSec}`);
  });
  it('오류 분류(P00): 429 → RATE_LIMIT 문구와 코드', async () => {
    fakeClient({ signInWithOtp: async () => ({ error: { status: 429 } }) });
    await open('/login');
    await waitFor(() => expect(screen.getByTestId('login-email')).not.toBeDisabled());
    fireEvent.change(screen.getByTestId('login-email'), { target: { value: 'a@b.co' } });
    await act(async () => {
      fireEvent.submit(screen.getByTestId('login-email-form'));
    });
    await waitFor(() => expect(screen.getByTestId('login-msg-code').textContent).toBe('RATE_LIMIT'));
    expect(screen.getByTestId('login-msg').textContent).toBe(L.otpError.RATE_LIMIT);
  });
  it('서버 연결 전(클라이언트 없음) → 준비 중 안내, 버튼 막힘', async () => {
    __setSupabaseForTest(null);
    await open('/login');
    await waitFor(() => expect(screen.getByTestId('login-not-ready').textContent).toBe(L.notReady));
    expect(screen.getByTestId('login-kakao')).toBeDisabled();
  });
  it('카카오 버튼 글자 대비 4.5:1 이상(#191600 on #FEE500)', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/app/v2/v2screens.css'), 'utf8');
    const block = css.slice(css.indexOf('.v2-login__kakao {'), css.indexOf('}', css.indexOf('.v2-login__kakao {')));
    expect(block).toMatch(/background: #fee500/);
    expect(block).toMatch(/color: #191600/);
    expect(contrast('#191600', '#fee500')).toBeGreaterThanOrEqual(4.5);
  });
  it('개발 모드 ?ui=v1 → 옛 로그인 화면', async () => {
    fakeClient();
    await open('/login?ui=v1');
    expect(screen.getByTestId('login-page')).toBeInTheDocument();
    expect(screen.queryByTestId('login-v2')).toBeNull();
  });
});
