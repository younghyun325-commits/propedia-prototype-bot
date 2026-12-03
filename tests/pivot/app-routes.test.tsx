/**
 * A01 G 새 모바일 셸·시작 화면·빈 라우트 8개(+ 확인 결과 목록 자리)·404, 옛 주소 이동 표(`/pro`), `/pro` 띠, 안쪽 링크, a11y·스모크.
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { buildRoutes } from '../../src/router';
import { SCREENS } from '../../src/screens';
import { PRO_PREFIX, SCREEN_HANDLING, SETTINGS_BASE, hiddenRouteTarget } from '../../src/config/home';
import { LEGACY_REDIRECTS, PRO_HOME_QUERY_KEYS, legacyRedirectTarget, rootRedirectTarget } from '../../src/app/routes/legacyRedirects';
import { S13_URL_KEYS } from '../../src/features/map/state/url';
import { APP_PATHS, NOT_FOUND_BODY, PAGE_TITLES, REPORT_LIST_EMPTY, SHELL_COPY, START_COPY, TABS } from '../../src/app/copy';
import ProBanner from '../../src/components/ProBanner';
import { DISCLAIMER_TEXT } from '../../src/components/Disclaimer';
import { forbiddenIn } from '../../src/lib/wording';

const ROOT = path.resolve(__dirname, '..', '..');
afterEach(cleanup);

/** 라우터를 띄우고 지나간 주소를 모두 모은다(이동이 몇 번이었는지) */
function openAt(entry: string) {
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [entry] });
  const seen: string[] = [];
  r.subscribe((s) => seen.push(`${s.location.pathname}${s.location.search}${s.location.hash}`));
  render(<RouterProvider router={r} />);
  return { r, seen, here: () => `${r.state.location.pathname}${r.state.location.search}${r.state.location.hash}` };
}

const NEW_ROUTES: { path: string; title: string; line?: string }[] = [
  { path: '/start', title: PAGE_TITLES.start },
  { path: '/import', title: PAGE_TITLES.import },
  { path: '/profile', title: PAGE_TITLES.profile },
  { path: '/list', title: PAGE_TITLES.list },
  { path: `/complex/${encodeURIComponent('kapt:A13583507')}`, title: PAGE_TITLES.complex },
  { path: '/check/new', title: PAGE_TITLES.checkNew },
  { path: '/report/demo', title: PAGE_TITLES.report },
  { path: '/watch', title: PAGE_TITLES.watch },
];

describe('A01 E 새 셸', () => {
  it('상단 바(로고·내 조건 칩·로그인 자리) · 하단 탭 4개(nav, 44px 칸) · 하단 고지', () => {
    openAt('/');
    const shell = screen.getByTestId('home-shell');
    expect(within(shell).getByTestId('home-logo').getAttribute('href')).toBe('/');
    const chip = screen.getByTestId('home-condition-chip');
    expect(chip.getAttribute('href')).toBe(APP_PATHS.profile);
    expect(chip.textContent).toBe(SHELL_COPY.conditionChipEmpty);
    const login = screen.getByTestId('home-login');
    expect(login).toBeDisabled();
    expect(document.getElementById(login.getAttribute('aria-describedby')!)!.textContent).toBe(SHELL_COPY.loginHint);
    const nav = screen.getByRole('navigation', { name: SHELL_COPY.tabsLabel });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual(TABS.map((t) => [t.label, t.to]));
    for (const a of links) expect(a.className).toContain('min-h-11');
    expect(shell.textContent).toContain(DISCLAIMER_TEXT);
  });
  it('지금 탭에 aria-current="page"', () => {
    openAt('/list');
    expect(screen.getByTestId('tab-list').getAttribute('aria-current')).toBe('page');
    expect(screen.getByTestId('tab-profile').getAttribute('aria-current')).toBeNull();
  });
});

describe('A01 E `/` 시작 화면 · 빈 라우트 8개 · 404', () => {
  it('`/` = 세 갈래 카드(내 AI 기억 → /import · 질문 7개 → /start · 직접 입력·지도 → /pro)', () => {
    openAt('/');
    const cards = START_COPY.ways.map((w) => screen.getByTestId(w.testId));
    expect(cards.map((c) => c.getAttribute('href'))).toEqual(['/import', '/start', '/pro']);
    expect(cards[0]!.textContent).toContain('ChatGPT·Claude·Gemini');
    expect(cards[1]!.textContent).toContain('소득·자산은 구간으로만');
  });
  // A02-2에서 채운 화면(질문 7개·가져오기·조건 프로필)은 tests/pivot/intake-screens가 본다 — 여기서는 제목 1개만
  // A05에서 채운 `/list`도 같은 검사(내용은 tests/app/listup)
  const FILLED_A02 = ['/start', '/import', '/profile', '/list'];
  for (const r of NEW_ROUTES.filter((x) => FILLED_A02.includes(x.path)))
    it(`${r.path}(A02 채움): 제목 1개`, () => {
      openAt(r.path);
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(screen.queryByTestId('page-line')).toBeNull();
    });
  // A07에서 채운 `/complex/:cxId`(자료를 받아 그림) 내용은 tests/app/complex가 본다
  // A09a-2에서 채운 `/check/new`(확인 요청 5단계) 내용은 tests/app/check가 본다
  // A12a: `/report/:id`는 서버가 없어 늘 "아직 확인 결과가 없어요"(개발 빌드의 dev- 픽스처만 그림 — tests/app/report)
  it('/report/demo(A12a): 제목 1개 + "아직 확인 결과가 없어요" + 처음으로', () => {
    openAt('/report/demo');
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([PAGE_TITLES.report]);
    expect(screen.getByTestId('page-line').textContent).toBe(REPORT_LIST_EMPTY);
    expect(screen.getByTestId('back-home').getAttribute('href')).toBe('/');
  });
  for (const r of NEW_ROUTES.filter((x) => !FILLED_A02.includes(x.path) && !x.path.startsWith('/complex/') && x.path !== '/check/new' && !x.path.startsWith('/report/')))
    it(`${r.path}: 제목 1개 + "준비 중이에요" + 처음으로`, () => {
      openAt(r.path);
      expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([r.title]);
      expect(screen.getByTestId('page-line').textContent).toBe(SHELL_COPY.comingSoon);
      expect(screen.getByTestId('back-home').getAttribute('href')).toBe('/');
    });
  it('/check/new(A09a-2)는 새 셸 안에서 확인 요청을 연다(담은 단지 없음 → 안내, 제목 1개)', () => {
    openAt('/check/new');
    expect(screen.getByTestId('home-shell')).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByTestId('check-empty-cart')).toBeTruthy();
  });
  it('/complex/:cxId(A07)는 새 셸 안에서 단지 상세를 연다(받는 동안 안내 — 내용은 tests/app/complex)', () => {
    openAt(`/complex/${encodeURIComponent('aptseq:11680-123')}`);
    expect(screen.getByTestId('home-shell')).toBeTruthy();
    expect(screen.queryByTestId('complex-id')).toBeNull();
  });
  it('/report(하단 탭 확인 결과) = "아직 확인 결과가 없어요"', () => {
    openAt('/report');
    expect(screen.getByTestId('page-line').textContent).toBe(REPORT_LIST_EMPTY);
  });
  it('없는 주소 → 새 셸 안 "찾을 수 없어요" + 처음으로', () => {
    openAt('/nope/really');
    expect(screen.getByTestId('home-shell')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(PAGE_TITLES.notFound);
    expect(screen.getByTestId('page-line').textContent).toBe(NOT_FOUND_BODY);
  });
});

describe('A01 D 옛 주소 → /pro(한 번에, 쿼리·해시 유지)', () => {
  it('표의 S14~S17 새 주소 = src/screens.ts 주소', () => {
    for (const s of SCREENS.filter((x) => SCREEN_HANDLING[x.id] === 'keep')) {
      const row = LEGACY_REDIRECTS.find((r) => r.to === s.path);
      expect(row, s.id).toBeDefined();
      expect(s.path.startsWith(`${PRO_PREFIX}/`)).toBe(true);
    }
  });
  it('보내는 곳이 다시 보내는 주소가 아니다(두 번 넘어가지 않음)', () => {
    const fromSet = new Set([...LEGACY_REDIRECTS.map((r) => r.from), ...SCREENS.filter((s) => SCREEN_HANDLING[s.id] !== 'keep').map((s) => s.path)]);
    for (const r of LEGACY_REDIRECTS) expect(fromSet.has(legacyRedirectTarget(r, { menu: 'ai' }, '', '').pathname), r.from).toBe(false);
    for (const s of SCREENS) {
      const t = hiddenRouteTarget(s.id, '', '');
      if (t) expect(fromSet.has(t.pathname), s.id).toBe(false);
    }
  });
  for (const row of LEGACY_REDIRECTS)
    it(`${row.from} → ${row.to}`, () => {
      const from = row.from.replace(':menu', 'ai');
      const { here, seen } = openAt(`${from}?x=1#h`);
      const want = `${legacyRedirectTarget(row, { menu: 'ai' }, '?x=1', '#h').pathname}?x=1#h`;
      expect(here()).toBe(want);
      // 지나간 주소 = 최종 주소 하나(중간 주소 없음)
      expect(seen.filter((u) => u !== want)).toEqual([]);
    });
  for (const s of SCREENS.filter((x) => SCREEN_HANDLING[x.id] !== 'keep'))
    it(`숨긴 ${s.id} ${s.path} → 한 번에 ${SCREEN_HANDLING[s.id] === 'dashboard' ? '/pro' : '/pro/settings/…'}`, () => {
      const { here, seen } = openAt(`${s.path}#k`);
      const t = hiddenRouteTarget(s.id, '', '#k')!;
      const want = `${t.pathname}${t.search}${t.hash}`;
      expect(t.pathname.startsWith(PRO_PREFIX)).toBe(true);
      expect(here()).toBe(want);
      expect(seen.filter((u) => u !== want)).toEqual([]);
    });
  it('`/` + 조건·공유·목적·지도 매개변수 → /pro 같은 값, 매개변수 없거나 모르는 키면 시작 화면', () => {
    for (const [entry, want] of [
      ['/?d=1168010600&sel=cx%3Akapt%3AA1', '/pro?d=1168010600&sel=cx%3Akapt%3AA1'],
      ['/#c=2.abc&purpose=first_home', '/pro#c=2.abc&purpose=first_home'],
      ['/?purpose=move_up', '/pro?purpose=move_up'],
      ['/#purpose=remote_investor', '/pro#purpose=remote_investor'],
      ['/?ai=1', '/pro?ai=1'],
      ['/?bjd=1168010600', '/pro?bjd=1168010600'],
    ] as const) {
      const { here, seen } = openAt(entry);
      expect(here(), entry).toBe(want);
      expect(seen.filter((u) => u !== want)).toEqual([]);
      cleanup();
    }
    for (const entry of ['/', '/?utm_source=x', '/#about']) {
      const { here } = openAt(entry);
      expect(here()).toBe(entry);
      expect(screen.getByTestId('start-choice')).toBeTruthy();
      cleanup();
    }
  });
  it('보내는 쿼리 키 ⊇ 지도 주소 키(S13_URL_KEYS)', () => {
    for (const k of S13_URL_KEYS) expect(PRO_HOME_QUERY_KEYS).toContain(k);
    expect(rootRedirectTarget('', '')).toBeNull();
  });
});

describe('A01 D-3·D-4 안쪽 링크 · /pro 띠', () => {
  it('앱 코드에 `/pro` 없이 `/settings`로 시작하는 주소 글자가 없다(주석 제외, 옛 주소 표만 예외)', () => {
    const ALLOWED = new Set(['src/app/routes/legacyRedirects.ts']);
    const bad: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) {
          const rel = path.relative(ROOT, p).split(path.sep).join('/');
          if (ALLOWED.has(rel)) continue;
          const src = ts.createSourceFile(p, fs.readFileSync(p, 'utf8'), ts.ScriptTarget.Latest, true, p.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
          const visit = (n: ts.Node) => {
            if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n)) && n.text.startsWith('/settings')) bad.push(`${rel}: ${n.text}`);
            if (ts.isJsxAttribute(n) && n.initializer && ts.isStringLiteral(n.initializer) && n.initializer.text.startsWith('/settings')) bad.push(`${rel}: ${n.initializer.text}`);
            ts.forEachChild(n, visit);
          };
          visit(src);
        }
      }
    };
    walk(path.join(ROOT, 'src'));
    expect(bad).toEqual([]);
    expect(SETTINGS_BASE).toBe('/pro/settings');
  });
  it('/pro 아래에서만 띠(DS5-5 D509: 예전 화면이에요 · 새 지도에서 보기 → /list)', () => {
    for (const [at, shows] of [
      ['/pro', true],
      ['/pro/settings/funding', true],
      ['/pro/analyze/favorites', true],
      ['/analyze/map', false],
      ['/', false],
      ['/profile', false],
    ] as const) {
      render(
        <MemoryRouter initialEntries={[at]}>
          <ProBanner />
        </MemoryRouter>,
      );
      const b = screen.queryByTestId('pro-banner');
      expect(!!b, at).toBe(shows);
      if (b) {
        expect(b.textContent).toContain('예전 화면이에요');
        expect(b.textContent).toContain('새 지도에서 보기 →');
        expect(screen.getByTestId('pro-banner-home').getAttribute('href')).toBe('/list');
      }
      cleanup();
    }
  });
});

describe('A01 G 새 화면 a11y·스모크', () => {
  const ALL = ['/', ...NEW_ROUTES.map((r) => r.path), '/report', '/nope'];
  for (const p of ALL)
    it(`${p}: axe 위반 0 · NaN·undefined·금지어 0`, async () => {
      openAt(p);
      const res = await axe(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
      expect(res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`)).toEqual([]);
      const text = document.body.textContent ?? '';
      for (const bad of ['NaN', 'undefined', '[object Object]', 'Infinity']) expect(text, `${p} ${bad}`).not.toContain(bad);
      expect(forbiddenIn(text)).toEqual([]);
      expect(text).not.toMatch(/순위|점수|추천|랭킹/);
    });
});
