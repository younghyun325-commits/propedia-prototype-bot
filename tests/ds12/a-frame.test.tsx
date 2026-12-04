/**
 * DS12-A 화면 틀: 상단바·지도 단추 상자 토큰(D583·D584), 목적·조건 상자 제거와 목적 줄 이동(D585), 조건 입력/수정(D586), 토글 너비(D587), 시작 팝업(D588).
 * 실제 픽셀(상단바·패널 left 차이 1px 이하, 상단바와 단추 상자 겹침 없음)은 화면 검사 `REVIEW_ONLY=ds12-a`가 잰다.
 */
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FIXTURE_FIELDS } from '../../src/app/v2/list/listFixture';
import { decideStartPopup, daysBetween, LAST_VISIT_KEY, POPUP_CLOSED_KEY, REVISIT_DAYS, seoulToday, type StartPopupInput } from '../../src/app/v2/startPopupRule';
import { StartPopupView, summaryLines } from '../../src/app/v2/StartPopup';
import Segmented from '../../src/ui/Segmented';
import { TOP_NAV_START } from '../../src/ui/navItems';
import { useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';

const session = vi.hoisted(() => ({ status: 'signed_in' as 'signed_in' | 'signed_out' | 'loading' }));
const intake = vi.hoisted(() => ({ fields: {} as Record<string, unknown> }));
vi.mock('../../src/features/auth/useSession', () => ({ useSession: () => ({ status: session.status }) }));
vi.mock('../../src/lib/intakeStore', async (orig) => ({ ...(await orig<object>()), useIntakeView: () => ({ fields: intake.fields, profile: null }) }));

const css = (p: string) => fs.readFileSync(p, 'utf8');
const base: StartPopupInput = { signedIn: true, hasConditions: true, lastVisit: null, today: '2026-12-10', closed: false, nopopup: false };

beforeEach(() => {
  clearAllState();
  localStorage.clear();
  sessionStorage.clear();
  session.status = 'signed_in';
  intake.fields = {};
});
afterEach(cleanup);

describe('A1·A2 같은 토큰(D583·D584)', () => {
  it('상단바 좌우 = 패널 왼쪽 = 단추 상자 오른쪽 = --pb-map-edge, 패널·단추 상자 위 = --pb-map-top', () => {
    expect(css('src/ui/tokens.css')).toMatch(/--pb-map-edge: var\(--pb-s6\);/);
    expect(css('src/ui/V2Shell.css')).toMatch(/right: var\(--pb-map-edge\);\s*left: var\(--pb-map-edge\);/);
    const l = css('src/app/v2/list/listV2.css');
    expect(l).toMatch(/\.v2l-panel \{\s*position: absolute;\s*top: var\(--pb-map-top\);[^}]*left: var\(--pb-map-edge\);/);
    expect(l).toMatch(/\.v2l-mapright \{\s*top: var\(--pb-map-top\);\s*right: var\(--pb-map-edge\);/);
    expect(l).not.toMatch(/top: 112px|top: 84px|top: 186px/);
  });
  it('확대·축소 단추는 지도 단추 상자 아래 칸에(MapLibre 모서리 컨트롤 아님) · 44px', () => {
    const src = css('src/app/v2/list/ListMap.tsx');
    expect(src).not.toContain('NavigationControl');
    expect(src).toMatch(/<div className="v2l-mapright"[\s\S]*<FitLegend[\s\S]*className="v2l-zoom"[\s\S]*v2l-zoom-in[\s\S]*v2l-zoom-out/);
    expect(css('src/app/v2/list/listV2.css')).toMatch(/\.v2l-zoom button \{\s*width: 44px;\s*height: 44px;/);
  });
});

describe('A3 토글 너비(D587)', () => {
  it('두 칸이면 같은 너비 칸(grid 1fr) · 늘어나지 않음(fit-content) · 누름 높이 44px', () => {
    render(<Segmented options={[{ value: 'a', label: '아파트' }, { value: 'o', label: '오피스텔' }]} value="a" onChange={() => undefined} />);
    expect(screen.getByRole('tablist').getAttribute('data-n')).toBe('2');
    const s = css('src/ui/Segmented.css');
    expect(s).toMatch(/width: fit-content;/);
    expect(s).toMatch(/\[data-n='2'\] \{\s*display: inline-grid;\s*grid-auto-columns: 1fr;/);
    expect(s).toMatch(/\.pb-seg__item \{\s*min-height: 44px;/);
  });
});

describe('A4·A5 목적·조건(D585·D586)', () => {
  it('상단바 단추 = 조건 입력/수정 → /profile, 지도에는 목적 상자 없음', () => {
    expect(TOP_NAV_START).toMatchObject({ label: '조건 입력/수정', href: '/profile' });
    const list = css('src/app/v2/list/ListV2.tsx');
    expect(list).not.toMatch(/LensBar|data-testid="v2l-lens"|data-testid="v2l-purpose"/);
  });
  it('/profile 첫 줄 = 목적(고르면 store purpose, "?" 안 설명 함께)', async () => {
    const { ProfileV2View } = await import('../../src/app/v2/ProfileV2');
    render(
      <MemoryRouter initialEntries={['/profile']}>
        <ProfileV2View />
      </MemoryRouter>,
    );
    const rows = screen.getByTestId('v2p-rows').querySelectorAll(':scope > li');
    expect(rows[0]!.getAttribute('data-testid')).toBe('v2p-row-purpose');
    fireEvent.click(screen.getByTestId('v2p-head-purpose'));
    expect(screen.getByTestId('v2p-purpose-help')).toBeTruthy();
    fireEvent.click(within(screen.getByTestId('v2p-purpose-move_up')).getByRole('button'));
    expect(useAnalysisStore.getState().purpose).toBe('move_up');
    expect(screen.getByTestId('v2p-val-purpose').textContent).toBe('갈아타기 1주택자');
  });
});

describe('A6 시작 팝업 규칙(D588)', () => {
  it('로그인 + 조건 없음 → 시작', () => expect(decideStartPopup({ ...base, hasConditions: false })).toBe('start'));
  it('로그인 + 조건 있음 + 8일 전 방문 → 확인', () => expect(decideStartPopup({ ...base, lastVisit: '2026-12-02' })).toBe('confirm'));
  it('로그인 + 조건 있음 + 2일 전 방문 → 안 뜸', () => expect(decideStartPopup({ ...base, lastVisit: '2026-12-08' })).toBe('none'));
  it('로그인 안 함 → 안 뜸', () => expect(decideStartPopup({ ...base, signedIn: false, hasConditions: false })).toBe('none'));
  it('닫은 뒤 같은 탭 → 안 뜸 · ?nopopup=1 → 안 뜸', () => {
    expect(decideStartPopup({ ...base, hasConditions: false, closed: true })).toBe('none');
    expect(decideStartPopup({ ...base, hasConditions: false, nopopup: true })).toBe('none');
  });
  it('간격 7일(경계 포함), 날 수 계산, 서울 날짜', () => {
    expect(REVISIT_DAYS).toBe(7);
    expect(decideStartPopup({ ...base, lastVisit: '2026-12-03' })).toBe('confirm');
    expect(decideStartPopup({ ...base, lastVisit: '2026-12-04' })).toBe('none');
    expect(daysBetween('2026-11-30', '2026-12-01')).toBe(1);
    expect(daysBetween('x', '2026-12-01')).toBeNull();
    expect(seoulToday(new Date('2026-12-05T16:00:00Z'))).toBe('2026-12-06');
  });
});

describe('A6 시작 팝업 화면(D588)', () => {
  const mount = async () => {
    const { default: StartPopup } = await import('../../src/app/v2/StartPopup');
    return render(
      <MemoryRouter initialEntries={['/list']}>
        <button type="button">밖</button>
        <StartPopup />
      </MemoryRouter>,
    );
  };
  it('로그인 + 조건 없음 → 뜸(목적 → 조건 넣기), 오늘 날짜만 기록', async () => {
    await mount();
    expect((await screen.findByTestId('v2-startpop')).getAttribute('data-kind')).toBe('start');
    expect(screen.getByTestId('v2-startpop-purpose')).toBeTruthy();
    expect(localStorage.getItem(LAST_VISIT_KEY)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('로그인 + 조건 있음 + 8일 전 → 확인 팝업(조건 3줄 · 그대로 볼게요 · 조건 수정)', async () => {
    intake.fields = FIXTURE_FIELDS as never;
    const t = seoulToday();
    const d = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10) - 8)).toISOString().slice(0, 10);
    localStorage.setItem(LAST_VISIT_KEY, d);
    await mount();
    const box = await screen.findByTestId('v2-startpop');
    expect(box.getAttribute('data-kind')).toBe('confirm');
    expect(screen.getByTestId('v2-startpop-lines').querySelectorAll('li').length).toBe(Math.min(3, summaryLines(FIXTURE_FIELDS).length));
    expect(screen.getByTestId('v2-startpop-keep').textContent).toBe('그대로 볼게요');
    expect(screen.getByTestId('v2-startpop-edit').textContent).toBe('조건 수정');
  });
  it('로그인 + 조건 있음 + 2일 전 → 안 뜸 · 로그인 안 함 → 안 뜸', async () => {
    intake.fields = FIXTURE_FIELDS as never;
    localStorage.setItem(LAST_VISIT_KEY, seoulToday());
    const a = await mount();
    await act(async () => undefined);
    expect(screen.queryByTestId('v2-startpop')).toBeNull();
    a.unmount();
    session.status = 'signed_out';
    intake.fields = {};
    await mount();
    await act(async () => undefined);
    expect(screen.queryByTestId('v2-startpop')).toBeNull();
    expect(localStorage.getItem(LAST_VISIT_KEY)).toBe(seoulToday());
  });
  it('Esc로 닫힘 → 같은 탭에서는 다시 안 뜸', async () => {
    const a = await mount();
    const box = await screen.findByTestId('v2-startpop');
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(screen.queryByTestId('v2-startpop')).toBeNull();
    expect(sessionStorage.getItem(POPUP_CLOSED_KEY)).toBe('1');
    a.unmount();
    await mount();
    await act(async () => undefined);
    expect(screen.queryByTestId('v2-startpop')).toBeNull();
  });
  it('× · 바깥 누르기로 닫힘', async () => {
    const a = await mount();
    fireEvent.click(await screen.findByTestId('v2-startpop-close'));
    expect(screen.queryByTestId('v2-startpop')).toBeNull();
    a.unmount();
    sessionStorage.clear();
    await mount();
    fireEvent.mouseDown(await screen.findByTestId('v2-startpop-back'));
    expect(screen.queryByTestId('v2-startpop')).toBeNull();
  });
  it('접근성: dialog·aria-modal·제목 이름, 포커스가 팝업 안에서만 돎', () => {
    render(
      <MemoryRouter>
        <StartPopupView kind="start" fields={{}} onClose={() => undefined} />
      </MemoryRouter>,
    );
    const dlg = screen.getByRole('dialog', { name: '어떤 목적으로 집을 찾으세요?' });
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    const xs = [...dlg.querySelectorAll<HTMLElement>('button')];
    expect(document.activeElement).toBe(xs[0]);
    xs[xs.length - 1]!.focus();
    fireEvent.keyDown(dlg, { key: 'Tab' });
    expect(document.activeElement).toBe(xs[0]);
    fireEvent.keyDown(dlg, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(xs[xs.length - 1]);
  });
});

describe('A6 묶음 자리', () => {
  it('셸은 로그인 흔적·nopopup 확인 뒤 늦게 받음(아래 탭 있는 화면·지도만)', () => {
    const v = css('src/app/v2/V2Pages.tsx');
    expect(v).toMatch(/const StartPopup = lazy\(\(\) => import\('\.\/StartPopup'\)\)/);
    expect(v).toMatch(/!noPopupParam\(window\.location\.search\) && hasSessionHint\(\)/);
    expect(css('src/app/v2/startPopupRule.ts')).not.toMatch(/store\/analysis|supabase-js/);
  });
});
