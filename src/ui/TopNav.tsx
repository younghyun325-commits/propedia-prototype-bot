/** DS1 TopNav — Figma Web/Nav. 로고 · 단지 찾기 · 확인 요청 · 이용 방법 · 요금 · 로그인 · 조건 입력/수정(DS12-A D586). 1024px 이상에서만 보인다(CSS). */
import { HOME_HREF, TOP_NAV_LINKS, TOP_NAV_LOGIN, TOP_NAV_START, type TopNavKey } from './navItems';
import Logo from './Logo';
import './tokens.css';
import './TopNav.css';

export default function TopNav({ active }: { active?: TopNavKey }) {
  const cur = (k: TopNavKey) => (k === active ? ('page' as const) : undefined);
  return (
    <header className="pb-topnav" data-pb="top-nav">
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
          <a href={TOP_NAV_LOGIN.href} aria-current={cur('login')} className="pb-topnav__login">
            {TOP_NAV_LOGIN.label}
          </a>
          <a href={TOP_NAV_START.href} aria-current={cur('start')} className="pb-topnav__start">
            {TOP_NAV_START.label}
          </a>
        </div>
      </nav>
    </header>
  );
}
