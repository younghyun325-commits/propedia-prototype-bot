/**
 * DS13 새 홈: 검색(초성·띄어쓰기 무시·8개·결과 없음 → 못 정함), 고르면 담고 확인 요청 1단계로(D611), 검색 자료는 포커스할 때만(D608),
 * 바뀌는 제목(5초·멈춤·움직임 줄이기·접근 이름 고정 — D605), 상단바 홈 단추(D607), 홈에서 시작 팝업 없음.
 */
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { choOf, matchAt, searchHome, type HomeSearchRow } from '../../src/app/v2/home/searchMatch';
import { HomeV2View } from '../../src/app/v2/HomeV2';
import HeroTitle from '../../src/app/v2/home/HeroTitle';
import { HERO_SENTENCES, heroPlain } from '../../src/content/heroCopy';
import TopNav from '../../src/ui/TopNav';
import { HOME_HREF } from '../../src/ui/navItems';
import { HOME_PATH } from '../../src/app/v2/home/homeRules';
import { useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';
import { plainHome } from '../../src/copy/plainHome';

const rows = vi.hoisted(() => [
  { cx_id: 'kapt:A1', url_id: 'kapt-A1', name: '은마', aliases: [], dong_name: '대치동', type: 'apt' },
  { cx_id: 'kapt:A2', url_id: 'kapt-A2', name: '래미안 대치 팰리스', aliases: ['래대팰'], dong_name: '대치동', type: 'apt' },
  { cx_id: 'of:1', url_id: 'OF-1', name: '강남역 우정에쉐르', aliases: [], dong_name: '역삼동', type: 'officetel' },
  { cx_id: 'kapt:A3', url_id: 'kapt-A3', name: '옛 단지', aliases: [], dong_name: '역삼동', type: 'apt', retired: true },
]);
const loaded = vi.hoisted(() => ({ n: 0 }));
vi.mock('../../src/app/v2/home/homeSearchData', async (orig) => {
  const real = await orig<typeof import('../../src/app/v2/home/homeSearchData')>();
  return {
    ...real,
    loadHomeSearchRows: async () => {
      loaded.n += 1;
      return rows;
    },
  };
});

const H = plainHome;
function Where() {
  const l = useLocation();
  return <div data-testid="where">{l.pathname + l.search}</div>;
}
const renderHome = () =>
  render(
    <MemoryRouter initialEntries={['/']}>
      <div data-ui="v2">
        <Routes>
          <Route path="/" element={<HomeV2View viewport="desktop" />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </div>
    </MemoryRouter>,
  );
const flush = async () => {
  for (let i = 0; i < 5; i++) await act(async () => {});
};

beforeEach(() => {
  clearAllState();
  loaded.n = 0;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('검색 규칙(순수)', () => {
  it('초성 · 띄어쓰기 무시 · 섞기', () => {
    expect(choOf('은')).toBe('ㅇ');
    expect(matchAt('은마', 'ㅇㅁ')).toBe(0);
    expect(matchAt('래미안 대치 팰리스', '대치팰')).toBe(3);
    expect(matchAt('래미안 대치 팰리스', 'ㄷㅊㅍ')).toBe(3);
    expect(matchAt('은마', '은ㅁ')).toBe(0);
    expect(matchAt('은마', 'ㅁㅇ')).toBe(-1);
  });
  it('앞에서 맞는 이름 먼저 · 별칭 · 옛 단지 빼기 · 최대 8개', () => {
    expect(searchHome('대치', rows as HomeSearchRow[]).map((r) => r.name)).toEqual(['래미안 대치 팰리스']);
    expect(searchHome('래대팰', rows as HomeSearchRow[]).map((r) => r.cx_id)).toEqual(['kapt:A2']);
    expect(searchHome('옛', rows as HomeSearchRow[])).toEqual([]);
    const many = Array.from({ length: 20 }, (_, i) => ({ cx_id: `x${i}`, url_id: `x${i}`, name: `단지${i}`, aliases: [], dong_name: '대치동', type: 'apt' }));
    expect(searchHome('단지', many).length).toBe(8);
    expect(searchHome('  ', many)).toEqual([]);
  });
});

describe('홈 검색 화면', () => {
  it('단지 목록은 처음 포커스할 때만 받는다', async () => {
    renderHome();
    await flush();
    expect(loaded.n).toBe(0);
    fireEvent.focus(screen.getByTestId('home-search-input'));
    await waitFor(() => expect(loaded.n).toBe(1));
  });
  it('후보 줄 = 이름 · 동 · 종류, 고르면 담기에 넣고 확인 요청 1단계로', async () => {
    renderHome();
    const input = screen.getByTestId('home-search-input');
    fireEvent.focus(input);
    await waitFor(() => expect(loaded.n).toBe(1));
    await flush();
    fireEvent.change(input, { target: { value: 'ㅇㅁ' } });
    const hits = screen.getAllByTestId('home-search-hit');
    expect(hits.map((h) => h.textContent)).toEqual(['은마대치동 · 아파트']);
    fireEvent.click(hits[0]!);
    expect(screen.getByTestId('where').textContent).toBe('/check/new?step=1');
    expect(useAnalysisStore.getState().checkCart.map((c) => c.cx_id)).toEqual(['kapt:A1']);
  });
  it('Enter = 첫 후보 · 오피스텔 종류 이름', async () => {
    renderHome();
    const input = screen.getByTestId('home-search-input');
    fireEvent.focus(input);
    await waitFor(() => expect(loaded.n).toBe(1));
    await flush();
    fireEvent.change(input, { target: { value: '우정' } });
    expect(screen.getByTestId('home-search-hit').textContent).toContain(H.search.types.officetel);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByTestId('where').textContent).toBe('/check/new?step=1');
  });
  it('결과 없음 → 안내 + [조건으로 찾아볼게요]가 토글을 못 정함으로', async () => {
    renderHome();
    const input = screen.getByTestId('home-search-input');
    fireEvent.focus(input);
    await waitFor(() => expect(loaded.n).toBe(1));
    await flush();
    fireEvent.change(input, { target: { value: '없는단지' } });
    expect(screen.getByTestId('home-search-empty').textContent).toContain(H.search.empty);
    fireEvent.click(screen.getByTestId('home-search-to-unknown'));
    expect(screen.getByTestId('home-ways')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: H.toggle.unknown })).toHaveAttribute('aria-selected', 'true');
  });
  it('마이크는 음성 인식을 지원할 때만', () => {
    renderHome();
    expect(screen.queryByTestId('home-search-mic')).toBeNull();
    cleanup();
    (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = function () {};
    try {
      localStorage.removeItem('propedia-voice-note-seen');
      renderHome();
      expect(screen.getByTestId('home-search-mic')).toBeInTheDocument();
      // D615 처음 누를 때 한 번만 안내 줄(다시 그려도 다음에는 없음)
      expect(screen.queryByTestId('home-search-micnote')).toBeNull();
      fireEvent.click(screen.getByTestId('home-search-mic'));
      expect(screen.getByTestId('home-search-micnote').textContent).toBe(H.search.micNote);
      cleanup();
      renderHome();
      fireEvent.click(screen.getByTestId('home-search-mic'));
      expect(screen.queryByTestId('home-search-micnote')).toBeNull();
    } finally {
      delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    }
  });
  it('음성 코드는 서버로 보내지 않는다(fetch·sendBeacon·WebSocket 없음)', () => {
    const src = fs.readFileSync('src/app/v2/home/voice.ts', 'utf8');
    expect(src).not.toMatch(/fetch\(|sendBeacon|WebSocket|XMLHttpRequest/);
  });
});

describe('바뀌는 제목(D605)', () => {
  it('5초마다 다음 문장 · 이름은 묶음 첫 문장으로 고정 · 마우스 올리면 멈춤', () => {
    vi.useFakeTimers();
    render(<HeroTitle mode="known" />);
    const h = screen.getByTestId('home-hero');
    expect(h.getAttribute('aria-label')).toBe(heroPlain(HERO_SENTENCES.known[0]!));
    expect(h.getAttribute('aria-live')).toBe('off');
    act(() => vi.advanceTimersByTime(5000));
    act(() => vi.advanceTimersByTime(300));
    expect(h.getAttribute('data-idx')).toBe('1');
    expect(h.getAttribute('aria-label')).toBe(heroPlain(HERO_SENTENCES.known[0]!));
    fireEvent.mouseEnter(h);
    act(() => vi.advanceTimersByTime(20000));
    expect(h.getAttribute('data-idx')).toBe('1');
    fireEvent.mouseLeave(h);
    act(() => vi.advanceTimersByTime(5300));
    expect(h.getAttribute('data-idx')).toBe('2');
  });
  it('검색창에 쓰는 중이면 멈춤 · 묶음을 바꾸면 첫 문장부터', () => {
    vi.useFakeTimers();
    const { rerender } = render(<HeroTitle mode="known" paused />);
    act(() => vi.advanceTimersByTime(20000));
    expect(screen.getByTestId('home-hero').getAttribute('data-idx')).toBe('0');
    rerender(<HeroTitle mode="known" />);
    act(() => vi.advanceTimersByTime(5300));
    expect(screen.getByTestId('home-hero').getAttribute('data-idx')).toBe('1');
    rerender(<HeroTitle mode="unknown" />);
    expect(screen.getByTestId('home-hero').getAttribute('data-idx')).toBe('0');
    expect(screen.getByTestId('home-hero').querySelector('mark')!.textContent).toBe('맞는 단지');
  });
  it('움직임 줄이기면 첫 문장 고정', () => {
    vi.useFakeTimers();
    const mm = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      render(<HeroTitle mode="known" />);
      act(() => vi.advanceTimersByTime(30000));
      expect(screen.getByTestId('home-hero').getAttribute('data-idx')).toBe('0');
    } finally {
      window.matchMedia = mm;
    }
  });
  it('강조는 문장마다 하나(mark)', () => {
    render(<HeroTitle mode="known" />);
    expect(screen.getByTestId('home-hero').querySelectorAll('mark').length).toBe(1);
    expect(screen.getByTestId('home-hero').querySelector('mark')!.textContent).toBe('알짜 매물');
  });
});

describe('상단바 홈 단추(D607)', () => {
  it('로그인 안 함: 로그인 + 회원가입, 조건 입력/수정 없음', () => {
    render(<TopNav home />);
    expect(screen.getByTestId('topnav-login').getAttribute('href')).toBe('/login');
    expect(screen.getByTestId('topnav-signup').textContent).toBe('회원가입');
    expect(screen.queryByTestId('topnav-start')).toBeNull();
  });
  it('로그인 함: 내 정보 + 조건 입력/수정', () => {
    render(<TopNav home signedIn />);
    expect(screen.getByTestId('topnav-me').getAttribute('href')).toBe('/me');
    expect(screen.getByTestId('topnav-start').getAttribute('href')).toBe('/profile');
    expect(screen.queryByTestId('topnav-signup')).toBeNull();
  });
  it('다른 화면은 그대로: 로그인 + 조건 입력/수정', () => {
    render(<TopNav />);
    expect(screen.getByTestId('topnav-login')).toBeInTheDocument();
    expect(screen.getByTestId('topnav-start')).toBeInTheDocument();
  });
  it('홈 주소 상수 = navItems HOME_HREF', () => {
    expect(HOME_PATH).toBe(HOME_HREF);
  });
  it('이용 방법·요금은 홈 안내 자리로', () => {
    render(<TopNav />);
    expect(screen.getByRole('link', { name: '이용 방법' }).getAttribute('href')).toBe('/?home=1#how');
    expect(screen.getByRole('link', { name: '요금' }).getAttribute('href')).toBe('/?home=1#pricing');
  });
  it('홈에서는 시작 팝업을 띄우지 않음(V2Pages)', () => {
    expect(fs.readFileSync('src/app/v2/V2Pages.tsx', 'utf8')).toMatch(/route !== '\/' && \(V2_CHROME\[route\] === 'full'/);
  });
});
