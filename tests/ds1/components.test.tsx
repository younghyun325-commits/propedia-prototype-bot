/** DS1-2 부품 12개: 상태별 렌더 · 역할·aria · 키보드 · MoreRow 개조식 한도 · PricePin DOM 요소 · a11y(axe). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { useState, type ReactNode } from 'react';
import BottomSheet from '../../src/ui/BottomSheet';
import Button from '../../src/ui/Button';
import Chip from '../../src/ui/Chip';
import ComplexCard from '../../src/ui/ComplexCard';
import GlassCard from '../../src/ui/GlassCard';
import Logo from '../../src/ui/Logo';
import { LOGO_FILES } from '../../src/ui/logoFiles';
import MobileTabBar from '../../src/ui/MobileTabBar';
import MoreRow from '../../src/ui/MoreRow';
import PricePin from '../../src/ui/PricePin';
import { createPricePinElement } from '../../src/ui/pricePinDom';
import Segmented from '../../src/ui/Segmented';
import StatusBadge from '../../src/ui/StatusBadge';
import TopNav from '../../src/ui/TopNav';
import { moreBulletProblems } from '../../src/ui/moreRules';
import { SHEET_DRAG_PX, nextSnap, type SheetSnap } from '../../src/ui/sheetRules';
import { TAB_ITEMS, TOP_NAV_LINKS } from '../../src/ui/navItems';
import { forbiddenIn } from '../../src/lib/wording';
import fs from 'node:fs';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const V2 = ({ children }: { children: ReactNode }) => <div data-ui="v2">{children}</div>;
const r = (ui: ReactNode) => render(<V2>{ui}</V2>);

describe('Button', () => {
  it('primary·glass, md 52·sm 44, full, disabled, 기본 type=button', () => {
    r(
      <>
        <Button>다음</Button>
        <Button variant="glass" size="sm" full>
          잘 모르겠어요
        </Button>
        <Button disabled>막힘</Button>
      </>,
    );
    const [a, b, c] = screen.getAllByRole('button');
    expect(a).toHaveClass('pb-button--primary', 'pb-button--md');
    expect(a).toHaveAttribute('type', 'button');
    expect(b).toHaveClass('pb-button--glass', 'pb-button--sm', 'pb-button--full');
    expect(c).toBeDisabled();
    const css = fs.readFileSync('src/ui/Button.css', 'utf8');
    expect(css).toMatch(/\.pb-button--md \{\s*height: 52px;/);
    expect(css).toMatch(/\.pb-button--sm \{\s*height: 44px;/);
    expect(css).toMatch(/min-width: 44px;/);
  });
});

describe('GlassCard', () => {
  it('as·pad·radius', () => {
    r(
      <GlassCard as="section" pad="lg" radius="small" aria-label="상자">
        안
      </GlassCard>,
    );
    const el = screen.getByRole('region', { name: '상자' });
    expect(el.tagName).toBe('SECTION');
    expect(el).toHaveClass('pb-glass', 'pb-glass--pad-lg', 'pb-glass--r-small');
  });
});

describe('Chip', () => {
  it('aria-pressed, 누르면 다음 값으로 onToggle, 키보드(Space)', async () => {
    const on = vi.fn();
    r(
      <>
        <Chip selected onToggle={on}>
          1억~2억
        </Chip>
        <Chip onToggle={on}>2억~3억</Chip>
      </>,
    );
    const [a, b] = screen.getAllByRole('button');
    expect(a).toHaveAttribute('aria-pressed', 'true');
    expect(b).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(a!);
    expect(on).toHaveBeenLastCalledWith(false);
    b!.focus();
    await userEvent.keyboard(' ');
    expect(on).toHaveBeenLastCalledWith(true);
  });
});

describe('StatusBadge', () => {
  it.each([
    ['ok', '✓'],
    ['unknown', '?'],
    ['no', '–'],
  ] as const)('%s withMark → %s 앞에(기호는 aria-hidden)', (kind, mark) => {
    const { container } = r(
      <StatusBadge kind={kind} withMark>
        예산 안
      </StatusBadge>,
    );
    const b = container.querySelector('[data-badge]')!;
    expect(b.textContent).toBe(`${mark}예산 안`);
    expect(b.querySelector('[aria-hidden="true"]')?.textContent).toBe(mark);
  });
  it('withMark 없으면 글만', () => {
    const { container } = r(<StatusBadge kind="no">예산 밖</StatusBadge>);
    expect(container.querySelector('[data-badge]')!.textContent).toBe('예산 밖');
  });
});

describe('MoreRow', () => {
  it('닫힘: 결론 + 자세히, 개조식은 그리지 않음 · 열림: aria-expanded·aria-controls, 개조식', async () => {
    r(<MoreRow status="ok" title="예산 안에 들어와요" bullets={['최근 팔린 가격 23억~27억']} />);
    const btn = screen.getByRole('button', { name: /예산 안에 들어와요/ });
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    expect(btn.textContent).toContain('자세히');
    expect(screen.queryByRole('listitem')).toBeNull();
    const body = document.getElementById(btn.getAttribute('aria-controls')!)!;
    expect(body).toHaveAttribute('data-more', 'body');
    expect(body.hidden).toBe(true);
    await userEvent.click(btn);
    expect(btn).toHaveAttribute('aria-expanded', 'true');
    expect(btn.textContent).toContain('접기');
    expect(screen.getAllByRole('listitem').map((x) => x.textContent)).toEqual(['최근 팔린 가격 23억~27억']);
    expect(body.hidden).toBe(false);
  });
  it('키보드(Enter)로 열고 닫음, defaultOpen', async () => {
    r(<MoreRow status="unknown" title="확인 불가" bullets={['자료가 없어요']} defaultOpen />);
    const btn = screen.getByRole('button');
    expect(btn).toHaveAttribute('aria-expanded', 'true');
    btn.focus();
    await userEvent.keyboard('{Enter}');
    expect(btn).toHaveAttribute('aria-expanded', 'false');
  });
  it('상태는 읽기 프로그램용 글로도', () => {
    r(<MoreRow status="no" title="예산보다 높아요" bullets={[]} />);
    expect(screen.getByRole('button').textContent).toContain('안 맞아요');
  });
  it('개조식 한도: 3줄·줄마다 25자(공백 제외) — 넘으면 문제 목록 + 개발 모드 콘솔 경고', () => {
    expect(moreBulletProblems(['가', '나', '다'])).toEqual([]);
    expect(moreBulletProblems(['가', '나', '다', '라'])).toEqual([expect.stringMatching(/4줄/)]);
    const long = '가'.repeat(26);
    expect(moreBulletProblems([long])).toEqual([expect.stringMatching(/26자/)]);
    expect(moreBulletProblems(['가 '.repeat(25)])).toEqual([]);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    r(<MoreRow status="ok" title="넘침" bullets={['가', '나', '다', '라']} />);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\[MoreRow\] 개조식 한도/));
  });
});

describe('Segmented', () => {
  function Demo() {
    const [v, setV] = useState<'a' | 'b' | 'c'>('a');
    return (
      <Segmented
        label="보기"
        value={v}
        onChange={setV}
        options={[
          { value: 'a', label: '지도' },
          { value: 'b', label: '목록' },
          { value: 'c', label: '함께' },
        ]}
      />
    );
  }
  it('tablist·tab·aria-selected, ←/→·Home·End로 옮기며 고름(포커스 하나)', async () => {
    r(<Demo />);
    expect(screen.getByRole('tablist', { name: '보기' })).toBeTruthy();
    const tabs = () => screen.getAllByRole('tab');
    expect(tabs().map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    expect(tabs().map((t) => t.tabIndex)).toEqual([0, -1, -1]);
    tabs()[0]!.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(tabs()[1]).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(tabs()[1]);
    await userEvent.keyboard('{End}');
    expect(tabs()[2]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowRight}');
    expect(tabs()[0]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowLeft}');
    expect(tabs()[2]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Home}');
    expect(tabs()[0]).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(tabs()[1]!);
    expect(tabs()[1]).toHaveAttribute('aria-selected', 'true');
  });
});

describe('ComplexCard', () => {
  it('가격·이름·맞음 배지·태그 · 점수·순위·추천 없음', () => {
    const { container } = r(<ComplexCard price="매매 17억~19억" name="도곡 숲속마을" match={{ kind: 'ok', label: '모두 맞아요' }} tags={['역까지 직선 350m', '30평대']} />);
    const t = container.textContent ?? '';
    expect(t).toContain('매매 17억~19억');
    expect(t).toContain('✓모두 맞아요');
    expect(screen.getAllByRole('listitem').map((x) => x.textContent)).toEqual(['역까지 직선 350m', '30평대']);
    expect(forbiddenIn(t)).toEqual([]);
    expect(t).not.toMatch(/점수|순위|추천|도보|걸어서/);
  });
  it('가격 없음 → "가격 확인 불가 ?" 회색', () => {
    const { container } = r(<ComplexCard price={null} name="단지" match={{ kind: 'unknown', label: '확인 불가' }} />);
    const p = container.querySelector('.pb-cx__price')!;
    expect(p.textContent).toBe('가격 확인 불가 ?');
    expect(p).toHaveClass('pb-cx__price--none');
  });
});

describe('PricePin', () => {
  it('DOM 요소 만들기(지도 라이브러리 없이) — 기본·선택', () => {
    const a = createPricePinElement({ label: '17억' });
    const b = createPricePinElement({ label: '17억', selected: true });
    expect(a.className).toBe('pb-pin');
    expect(b.className).toBe('pb-pin pb-pin--on');
    expect(a.querySelector('.pb-pin__label')!.textContent).toBe('17억');
    expect(a.getAttribute('aria-hidden')).toBe('true');
    for (const f of ['src/ui/PricePin.tsx', 'src/ui/pricePinDom.ts']) expect(fs.readFileSync(f, 'utf8')).not.toMatch(/from ['"](maplibre|react-map-gl)/);
  });
  it('React 부품도 같은 모양', () => {
    const { container } = r(<PricePin label="21억" selected />);
    expect(container.querySelector('.pb-pin.pb-pin--on .pb-pin__label')!.textContent).toBe('21억');
  });
});

describe('BottomSheet', () => {
  function Demo({ start = 'half' as SheetSnap }) {
    const [s, setS] = useState<SheetSnap>(start);
    return (
      <BottomSheet title="단지 목록" snap={s} onSnapChange={setS}>
        안
      </BottomSheet>
    );
  }
  it('자리 규칙: 위로 40px 이상 → 전체, 아래로 → 반, 짧으면 그대로', () => {
    expect(SHEET_DRAG_PX).toBe(40);
    expect(nextSnap('half', -40)).toBe('full');
    expect(nextSnap('full', 40)).toBe('half');
    expect(nextSnap('half', -39)).toBe('half');
    expect(nextSnap('full', 10)).toBe('full');
  });
  it('손잡이 버튼(aria-expanded)·제목으로 영역 이름, 누르기·Enter로 바꿈', async () => {
    r(<Demo />);
    const sheet = screen.getByRole('region', { name: '단지 목록' });
    expect(sheet).toHaveAttribute('data-snap', 'half');
    const h = screen.getByRole('button', { name: '단지 목록 크게 보기' });
    expect(h).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(h);
    expect(sheet).toHaveAttribute('data-snap', 'full');
    h.focus();
    await userEvent.keyboard('{Enter}');
    expect(sheet).toHaveAttribute('data-snap', 'half');
  });
  it('끌기로 바꾼 뒤 따라오는 click은 무시', () => {
    r(<Demo />);
    const h = screen.getByRole('button');
    fireEvent.pointerDown(h, { clientY: 300 });
    fireEvent.pointerUp(h, { clientY: 200 });
    fireEvent.click(h);
    expect(screen.getByRole('region')).toHaveAttribute('data-snap', 'full');
  });
  it('움직임 줄이기면 애니메이션 없음(CSS)', () => {
    expect(fs.readFileSync('src/ui/BottomSheet.css', 'utf8')).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\[data-ui='v2'\] \.pb-sheet \{\s*transition: none;/);
  });
});

describe('TopNav·MobileTabBar', () => {
  it('TopNav: 로고·단지 찾기·확인 요청·이용 방법·요금·로그인·조건 입력/수정(D586 → /profile), 현재 항목 aria-current, /pro 없음(D387)', () => {
    r(<TopNav active="find" />);
    const nav = screen.getByRole('navigation', { name: '주 메뉴' });
    const links = [...nav.querySelectorAll('a')];
    expect(links.map((a) => a.textContent)).toEqual(['', '단지 찾기', '확인 요청', '이용 방법', '요금', '로그인', '조건 입력/수정']);
    expect(links[6]!.getAttribute('href')).toBe('/profile');
    expect(links[0]!.querySelector('img')).toHaveAttribute('alt', 'propedia');
    expect(screen.getByRole('link', { name: '단지 찾기' })).toHaveAttribute('aria-current', 'page');
    expect(links.filter((a) => a.getAttribute('aria-current')).length).toBe(1);
    expect(TOP_NAV_LINKS.some((l) => l.href.startsWith('/pro'))).toBe(false);
  });
  it('MobileTabBar: 홈·단지 찾기·찜·확인 결과·내 정보, aria-current, 누름 칸 52px', () => {
    r(<MobileTabBar active="me" />);
    const nav = screen.getByRole('navigation', { name: '아래 메뉴' });
    expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['홈', '단지 찾기', '찜', '확인 결과', '내 정보']);
    expect(screen.getByRole('link', { name: '내 정보' })).toHaveAttribute('aria-current', 'page');
    expect(TAB_ITEMS.some((t) => t.href.startsWith('/pro'))).toBe(false);
    expect(fs.readFileSync('src/ui/MobileTabBar.css', 'utf8')).toMatch(/min-height: 52px/);
  });
});

describe('Logo', () => {
  it.each(['icon', 'wordmark', 'white'] as const)('%s: public/brand webp, alt propedia, 높이에 맞춘 폭', (v) => {
    const { container } = r(<Logo variant={v} height={30} />);
    const img = container.querySelector('img')!;
    expect(img).toHaveAttribute('alt', 'propedia');
    expect(img.getAttribute('src')).toBe(LOGO_FILES[v].src);
    expect(fs.existsSync(`public${LOGO_FILES[v].src}`)).toBe(true);
    expect(img).toHaveAttribute('width', String(Math.round(30 * LOGO_FILES[v].ratio)));
  });
});

describe('a11y(axe)', () => {
  it('부품 모음에 위반 없음', async () => {
    function All() {
      const [s, setS] = useState<SheetSnap>('half');
      return (
        <main>
          <TopNav active="find" />
          <h1>부품</h1>
          <Button>다음</Button>
          <Chip selected>1억~2억</Chip>
          <StatusBadge kind="ok" withMark>
            예산 안
          </StatusBadge>
          <MoreRow status="ok" title="예산 안" bullets={['최근 팔린 가격']} defaultOpen />
          <Segmented label="보기" value="a" onChange={() => {}} options={[{ value: 'a', label: '지도' }]} />
          <ComplexCard price={null} name="단지" match={{ kind: 'unknown', label: '확인 불가' }} />
          <div style={{ position: 'relative', height: 300 }}>
            <BottomSheet title="목록" snap={s} onSnapChange={setS} />
          </div>
          <MobileTabBar active="home" />
        </main>
      );
    }
    const { container } = r(<All />);
    const res = await axe(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(res.violations.map((v) => v.id)).toEqual([]);
  });
});
