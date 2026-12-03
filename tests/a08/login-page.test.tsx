/** A08-2 로그인 화면: 서버 연결 전이면 죽지 않고 "준비 중", 로그인 없이 쓰는 화면은 그대로. 네트워크 없음(클라이언트를 바꿔 끼움). */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { __setSupabaseForTest } from '../../src/lib/supabase/client';
import { AUTH_COPY } from '../../src/features/auth/authModel';
import { preloadAllScreens } from '../../src/lazyScreens';
import { plainLogin } from '../../src/copy/plainLogin';

afterEach(() => {
  cleanup();
  __setSupabaseForTest(undefined);
});

const open = async (path: string) => {
  await preloadAllScreens();
  const r = createMemoryRouter(buildRoutes(false), { initialEntries: [path] });
  render(<RouterProvider router={r} />);
  return r;
};

describe('카카오 로그인 요청 모양(A10 P1-1, D359)', () => {
  it('provider kakao · redirectTo는 /auth/callback · scopes는 닉네임만', async () => {
    const calls: unknown[] = [];
    const fake = {
      auth: {
        getSession: async () => ({ data: { session: null } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
        signInWithOAuth: async (arg: unknown) => {
          calls.push(arg);
          return { error: null };
        },
      },
    };
    __setSupabaseForTest(fake as never);
    await open('/login?next=%2Fme');
    await waitFor(() => expect(screen.getByTestId('login-kakao')).not.toBeDisabled());
    screen.getByTestId('login-kakao').click();
    await waitFor(() => expect(calls.length).toBe(1));
    const arg = calls[0] as { provider: string; options: { redirectTo: string; scopes: string } };
    expect(arg.provider).toBe('kakao');
    expect(arg.options.scopes).toBe('profile_nickname');
    const u = new URL(arg.options.redirectTo);
    expect(u.pathname).toBe('/auth/callback');
    expect(u.searchParams.get('next')).toBe('/me');
  });
});

describe('로그인 화면(서버 연결 전)', () => {
  it('/login: "서버 연결 준비 중", 버튼 비활성', async () => {
    __setSupabaseForTest(null);
    await open('/login');
    // DS8(D511): 옛 로그인·내 계정 화면을 지워 새 화면(LoginV2 — 문구 plainLogin, MeV2)을 본다
    await waitFor(() => expect(screen.getByTestId('login-not-ready').textContent).toBe(plainLogin.notReady));
    expect(screen.getByTestId('login-kakao')).toBeDisabled();
    expect(screen.getByTestId('login-email-send')).toBeDisabled();
  });
  it('/me: 준비 중 안내', async () => {
    __setSupabaseForTest(null);
    await open('/me');
    await waitFor(() => expect(screen.getByTestId('v2m-page').getAttribute('data-session')).toBe('none'));
  });
  it('/auth/callback: 연결 전이면 실패 안내 + 다시 로그인 링크', async () => {
    __setSupabaseForTest(null);
    await open('/auth/callback?next=%2Fops');
    await waitFor(() => expect(screen.getByTestId('auth-callback').getAttribute('data-state')).toBe('failed'));
    expect(screen.getByRole('link', { name: AUTH_COPY.meLoginLink }).getAttribute('href')).toBe('/login?next=%2Fops');
  });
  it('/ops: 운영자가 아니면(서버 연결 전·로그인 안 함) "찾을 수 없어요" 화면', async () => {
    __setSupabaseForTest(null);
    await open('/ops');
    await waitFor(() => expect(screen.getByTestId('app-placeholder')).toBeTruthy());
    expect(screen.queryByTestId('ops-page')).toBeNull();
  });
  it('로그인 없이 쓰는 화면(/list·/profile)은 로그인으로 보내지 않는다', async () => {
    __setSupabaseForTest(null);
    for (const p of ['/profile', '/list']) {
      const r = await open(p);
      expect(r.state.location.pathname).toBe(p);
      cleanup();
    }
  });
});
