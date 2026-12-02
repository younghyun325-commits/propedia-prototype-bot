/**
 * A01 E 옛 모바일 셸 껍데기(상단 바 · 본문 · 면책 · 하단 탭 4개) — DS7(D436)부터 늦게 받는 묶음.
 * 모든 사용자 화면이 새 디자인(ui.v2 — 새 셸은 V2Pages가 그림)이 되어 이 껍데기는 옛 화면(`?ui=v1` 개발 모드·`/ops`·`/auth/callback`·404 등)에서만 쓰인다.
 * 그래서 면책·쉬운 설명 부품을 첫 화면 묶음에서 빼려고 HomeShell에서 이 파일로 옮겼다 — 모양·구조는 A01 그대로(글자 하나 바꾸지 않음).
 */
import { Suspense } from 'react';
import { Link, NavLink, Outlet, useMatch } from 'react-router-dom';
import Disclaimer from '../../components/Disclaimer';
import RecoveryNotice from '../../components/RecoveryNotice';
import { APP_PATHS, SHELL_COPY, TABS } from '../copy';
import { HomeConditionChipLazy } from '../../lazyScreens';

export default function HomeShellV1() {
  // A05-1 D300: `/list`만 1024px 이상에서 두 열 카드가 들어가게 카드 최대 폭 960px(구조는 그대로 — 클래스 하나)
  // A07-1(D313): `/complex/:id`도 같은 규칙(1024px 이상 왼쪽 본문 + 오른쪽 고정 요약 카드)
  const isList = !!useMatch(APP_PATHS.list);
  const isComplex = !!useMatch(APP_PATHS.complex);
  const wide = isList || isComplex;
  return (
    <div className="flex min-h-[100dvh] flex-col bg-surface font-sans text-ink lg:items-center lg:py-6" data-testid="home-shell">
      <div className={`flex w-full min-w-0 flex-1 flex-col bg-white ${wide ? 'lg:max-w-[960px]' : 'lg:max-w-[520px]'} lg:flex-none lg:rounded-card lg:border lg:border-border lg:shadow-sm`}>
        <header className="flex min-h-14 items-center gap-2 border-b border-border px-4" data-testid="home-topbar">
          <Link to={APP_PATHS.home} className="inline-flex min-h-11 shrink-0 items-center text-base font-bold text-brand-indigo" data-testid="home-logo">
            {SHELL_COPY.logo}
          </Link>
          {/* A02-2 칩 안쪽(요약·점)은 store를 읽어 따로 받는다 — 받는 동안 같은 자리에 "조건 없음" */}
          <Suspense
            fallback={
              <Link
                to={APP_PATHS.profile}
                className="inline-flex min-h-11 min-w-0 items-center gap-1 rounded-full px-2 text-xs text-ink-sub"
                aria-label={`${SHELL_COPY.conditionChipLabel}: ${SHELL_COPY.conditionChipEmpty}`}
                data-testid="home-condition-chip"
              >
                <span className="truncate rounded-full border border-dashed border-border bg-surface px-2.5 py-1">{SHELL_COPY.conditionChipEmpty}</span>
              </Link>
            }
          >
            <HomeConditionChipLazy.Component />
          </Suspense>
          <span className="flex-1" />
          <button
            type="button"
            disabled
            aria-describedby="home-login-hint"
            title={SHELL_COPY.loginHint}
            className="inline-flex min-h-11 shrink-0 items-center rounded-control px-3 text-sm text-ink-muted disabled:cursor-not-allowed"
            data-testid="home-login"
          >
            {SHELL_COPY.loginButton}
          </button>
          <span id="home-login-hint" className="sr-only">
            {SHELL_COPY.loginHint}
          </span>
        </header>
        <RecoveryNotice />
        <main className="min-w-0 flex-1 px-4 py-6" data-testid="home-main">
          <Suspense fallback={<div className="h-24" aria-busy="true" data-testid="home-loading" />}>
            <Outlet />
          </Suspense>
        </main>
        <Disclaimer className="space-y-1 border-t border-border px-4 py-3" />
        <nav aria-label={SHELL_COPY.tabsLabel} className="sticky bottom-0 grid grid-cols-4 border-t border-border bg-white" data-testid="home-tabs">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              data-testid={t.testId}
              className={({ isActive }) =>
                `flex min-h-11 items-center justify-center px-1 py-2 text-center text-sm ${isActive ? 'font-semibold text-primary-ink' : 'text-ink-sub'}`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
