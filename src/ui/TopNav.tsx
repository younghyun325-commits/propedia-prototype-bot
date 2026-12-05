/**
 * DS1 TopNav — Figma Web/Nav. 로고 · 단지 찾기 · 확인 요청 · 이용 방법 · 요금 · 로그인 · 조건 입력/수정(DS12-A D586). 1024px 이상에서만 보인다(CSS).
 * DS13 H2(D607) 홈(`home`)에서만 오른쪽이 다르다: 로그인 안 함 = 로그인(흰 바탕) + 회원가입(브랜드 색), 로그인 함 = 내 정보 + 조건 입력/수정.
 */
import { HOME_HREF, TOP_NAV_LINKS, TOP_NAV_LOGIN, TOP_NAV_ME, TOP_NAV_SIGNUP, TOP_NAV_START, type TopNavKey } from './navItems';
import Logo from './Logo';
import './tokens.css';
import './TopNav.css';

export default function TopNav({ active, home = false, signedIn = false }: { active?: TopNavKey; home?: boolean; signedIn?: boolean }) {
  const cur = (k: TopNavKey) => (k === active ? ('page' as const) : undefined);
  const first = home && signedIn ? TOP_NAV_ME : TOP_NAV_LOGIN;
  const second = home && !signedIn ? TOP_NAV_SIGNUP : TOP_NAV_START;
  return (
    <header className={`pb-topnav${home ? ' pb-topnav--home' : ''}`} data-pb="top-nav">
      <nav className="pb-topnav__inner" aria-label="주 메뉴">
        <a href={HOME_HREF} className="pb-topnav__logo">
          <Logo variant="wordmark" height={28} />
        </a>
        <ul className="pb-topnav__links">
          {TOP_NAV_LINKS.map((l) => (
            <li key={l.key}>
              <a href={l.href} aria-current={cur(l.key)} className={l.key === active ? 'pb-topnav__on' : undefined}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="pb-topnav__end">
          <a href={first.href} aria-current={first.key === 'login' ? cur('login') : undefined} className="pb-topnav__login" data-testid={`topnav-${first.key}`}>
            {first.label}
          </a>
          <a href={second.href} aria-current={second.key === 'start' ? cur('start') : undefined} className="pb-topnav__start" data-testid={`topnav-${second.key}`}>
            {second.label}
          </a>
        </div>
      </nav>
    </header>
  );
}
