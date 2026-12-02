/** DS1 MobileTabBar — Figma Tab Bar(유리 알약). 홈 · 단지 찾기 · 찜 · 확인 결과 · 내 정보. 1024px 미만에서만 보인다(CSS). */
import type { ReactElement } from 'react';
import { IconBookmark, IconChat, IconHome, IconSearch, IconUser } from '../components/Icons';
import { TAB_ITEMS, type TabKey } from './navItems';
import './tokens.css';
import './MobileTabBar.css';

const ICONS: Record<TabKey, (p: { className?: string }) => ReactElement> = {
  home: IconHome,
  find: IconSearch,
  saved: IconBookmark,
  result: IconChat,
  me: IconUser,
};

export default function MobileTabBar({ active }: { active?: TabKey }) {
  return (
    <nav className="pb-tabbar" aria-label="아래 메뉴" data-pb="mobile-tab-bar">
      <ul>
        {TAB_ITEMS.map((t) => {
          const Icon = ICONS[t.key];
          const on = t.key === active;
          return (
            <li key={t.key}>
              <a href={t.href} aria-current={on ? 'page' : undefined} className={on ? 'pb-tabbar__on' : undefined}>
                <Icon className="pb-tabbar__icon" />
                <span>{t.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
