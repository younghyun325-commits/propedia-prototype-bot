/**
 * DS3-1 새 홈 `/`: 첫 방문·재방문 갈림(D389), 문구 = plain.home, 요금 = pricing.json, 데스크톱 아래 영역 · 모바일 더보기 하나, 지도 라이브러리 없음,
 * 개발 모드 ?ui=v1이면 옛 시작 화면, 새 셸(V2Shell)로 그려짐.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { buildRoutes } from '../../src/router';
import { useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';
import { nowIso, saveIntake } from '../../src/lib/intakeStore';
import { setIntakeField } from '../../src/domain/intakeProfile';
import { setUiForce } from '../../src/ui/uiV2';
import { plainHome } from '../../src/copy/plainHome';
import pricing from '../../src/data/pay/pricing.json';
import { HomeV2View } from '../../src/app/v2/HomeV2';
import { HOME_WAYS, homePriceText, questionsLine } from '../../src/app/v2/home/homeRules';
import HomeGuide from '../../src/app/v2/home/HomeGuide';
import { TOTAL } from '../../src/app/v2/steps';
import { hasConfirmedNonMoney, homeRedirectTarget } from '../../src/app/v2/homeGate';

const ROOT = path.resolve(__dirname, '../..');
const H = plainHome;

function openAt(entry: string) {
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [entry] });
  render(<RouterProvider router={r} />);
  return r;
}
const at = () => new Date().toISOString();

beforeEach(() => {
  setUiForce(null);
  clearAllState();
  useAnalysisStore.setState({ profile: null, profileHistory: [] });
  vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setUiForce('v1');
});

describe('DS3-1 첫 방문·재방문(D389)', () => {
  it('조건 없음 → 새 홈(새 셸, data-ui="v2")', () => {
    const r = openAt('/');
    expect(r.state.location.pathname).toBe('/');
    expect(screen.getByTestId('home-v2')).toBeInTheDocument();
    expect(screen.getByTestId('v2-shell').getAttribute('data-ui')).toBe('v2');
    expect(screen.queryByTestId('home-shell')).toBeNull();
  });
  it('확인된 조건 하나 → /list(replace)', () => {
    saveIntake((p) => setIntakeField(p, 'use', 'live', 'user', { at: nowIso() }));
    const r = openAt('/');
    expect(r.state.location.pathname).toBe('/list');
    expect(r.state.historyAction).toBe('REPLACE');
  });
  it('?home=1(로고·홈 탭) → 조건이 있어도 홈', () => {
    saveIntake((p) => setIntakeField(p, 'use', 'live', 'user', { at: nowIso() }));
    const r = openAt('/?home=1');
    expect(r.state.location.pathname).toBe('/');
    expect(screen.getByTestId('home-v2')).toBeInTheDocument();
  });
  it('돈 값만 있음 → 홈(돈 칸은 보지 않음)', () => {
    saveIntake((p) => setIntakeField(setIntakeField(p, 'cash_band', 'c4', 'user', { at: nowIso() }), 'income_band', 'i4', 'user', { at: nowIso() }));
    const r = openAt('/');
    expect(r.state.location.pathname).toBe('/');
  });
  it('확인 안 된 값(AI 기억)만 → 홈', () => {
    saveIntake((p) => setIntakeField(p, 'use', 'live', 'llm', { at: nowIso() }));
    expect(openAt('/').state.location.pathname).toBe('/');
  });
  it('순수 함수', () => {
    expect(hasConfirmedNonMoney({})).toBe(false);
    expect(homeRedirectTarget({ use: { value: 'live', source: 'user', confirmed: true, at: at() } }, '')).toBe('/list');
    expect(homeRedirectTarget({ use: { value: 'live', source: 'user', confirmed: true, at: at() } }, '?home=1')).toBeNull();
    expect(homeRedirectTarget({ cash_band: { value: 'c4', source: 'user', confirmed: true, at: at() } }, '')).toBeNull();
  });
  it('개발 모드 ?ui=v1 → 옛 시작 화면(옛 셸)', () => {
    openAt('/?ui=v1');
    expect(screen.getByTestId('start-choice')).toBeInTheDocument();
    expect(screen.getByTestId('home-shell')).toBeInTheDocument();
  });
  it('지도 기존 링크 매개변수는 그대로 /pro로(RootGate)', () => {
    const r = openAt('/?bjd=1168010300');
    expect(r.state.location.pathname).toBe('/pro');
  });
});

describe('DS3-1 홈 문구·구성', () => {
  const renderVp = (vp: 'mobile' | 'desktop') =>
    render(
      <MemoryRouter>
        <div data-ui="v2">
          <HomeV2View viewport={vp} />
        </div>
      </MemoryRouter>,
    );
  // DS13(D604) 제목(바뀜) · 토글 · 검색창 또는 카드 둘 · 바닥글. 옛 아래 상자는 '이용 방법' 안내 묶음(D606)
  it('처음: 첫 문장 제목 · 토글(봐둔 곳 선택) · 검색창 · 카드 없음 · 옛 상자 없음', () => {
    renderVp('mobile');
    expect(screen.getByTestId('home-hero').getAttribute('data-mode')).toBe('known');
    expect(screen.getByTestId('home-hero').getAttribute('data-idx')).toBe('0');
    expect(screen.getByRole('tab', { name: H.toggle.known })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('home-search-input').getAttribute('placeholder')).toBe(H.search.placeholder);
    expect(screen.queryByTestId('home-ways')).toBeNull();
    for (const id of ['home-art', 'home-desktop-more', 'home-guide', 'home-promises', 'home-faq']) expect(screen.queryByTestId(id), id).toBeNull();
    expect(screen.getByTestId('home-footer-sources').getAttribute('href')).toBe('/sources');
    expect(screen.getByTestId('home-footer-how').getAttribute('href')).toBe('/?home=1#how');
  });
  it('못 정함: 카드 둘(질문 · AI 대화) — N은 질문 수, 카드 전체가 링크', () => {
    renderVp('desktop');
    act(() => screen.getByRole('tab', { name: H.toggle.unknown }).click());
    const ways = within(screen.getByTestId('home-ways')).getAllByRole('link');
    expect(ways.map((a) => a.getAttribute('href'))).toEqual(HOME_WAYS.map((w) => w.to));
    expect(questionsLine()).toBe(`${TOTAL}가지 질문, 3분이면 끝나요`);
    expect(screen.getByTestId('home-way-start').textContent).toContain(questionsLine());
    expect(screen.getByTestId('home-way-start').textContent).toContain(H.ways.start.badge);
    expect(screen.queryByTestId('home-search')).toBeNull();
    expect(screen.queryByTestId('home-has-cond')).toBeNull();
    expect(screen.getByTestId('home-hero').getAttribute('data-mode')).toBe('unknown');
  });
  it('이용 방법 안내(옮긴 상자): 도와드려요 4 · 지켜요 3 · 요금 · 묻는 질문 4(모두 닫힘)', () => {
    render(
      <MemoryRouter>
        <div data-ui="v2">
          <HomeGuide focus="how" onClose={() => {}} />
        </div>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('home-guide').querySelectorAll('ol li').length).toBe(4);
    expect(screen.getByTestId('home-promises').querySelectorAll('li').length).toBe(3);
    const faq = within(screen.getByTestId('home-faq')).getAllByRole('button');
    expect(faq.length).toBe(4);
    for (const b of faq) expect(b).toHaveAttribute('aria-expanded', 'false');
  });
  it('요금은 pricing.json(하드코딩 없음)', () => {
    render(
      <MemoryRouter>
        <HomeGuide focus="pricing" onClose={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('home-price-value').textContent).toBe(`1곳 ${pricing.unit_price_per_item.toLocaleString('ko-KR')}원`);
    expect(homePriceText()).toBe('1곳 4,900원');
    for (const f of ['src/app/v2/HomeV2.tsx', 'src/app/v2/home/HomeGuide.tsx']) expect(fs.readFileSync(path.join(ROOT, f), 'utf8')).not.toMatch(/4,?900/);
  });
  it('지도 라이브러리·지도 코드를 불러오지 않음', () => {
    for (const f of ['HomeV2.tsx', 'parts.tsx', 'homeGate.ts', 'V2Pages.tsx', 'uiRoute.tsx', 'home/HeroTitle.tsx', 'home/HomeSearch.tsx', 'home/HomeGuide.tsx', 'home/homeSearchData.ts']) {
      const src = fs.readFileSync(path.join(ROOT, 'src/app/v2', f), 'utf8');
      expect(src, f).not.toMatch(/maplibre|react-map-gl|features\/map/);
    }
  });
  it.each(['mobile', 'desktop'] as const)('%s 접근성(axe)', async (vp) => {
    const { container } = renderVp(vp);
    let res: Awaited<ReturnType<typeof axe>> | undefined;
    await act(async () => {
      res = await axe(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    });
    expect(res!.violations.map((v) => v.id)).toEqual([]);
  });
});
