/**
 * DS3 P1-3 새 화면 공통 틀. data-ui="v2" 범위 · 바탕(--pb-bg + 위쪽 옅은 파랑·보라 번짐 2개, CSS만) ·
 * 데스크톱(≥ 1024px)은 TopNav, 모바일은 MobileTabBar(chrome 'full'만). 조건 넣는 흐름(chrome 'flow')은 아래 탭 없이 위에 "‹ 뒤로"만(시안 02a~02g).
 * 'bare'(로그인)는 모바일에서 메뉴 없이. 라우터를 모른다 — 뒤로 가기는 onBack으로 받는다.
 */
import type { ReactNode } from 'react';
import { plain } from '../copy/plain';
import MobileTabBar from './MobileTabBar';
import TopNav from './TopNav';
import type { TabKey, TopNavKey } from './navItems';
import './tokens.css';
import './V2Shell.css';

export interface V2ShellProps {
  /** map(DS4 `/list`): 지도가 화면 전체 — 위 메뉴는 지도 위에 뜨고, 아래 탭은 화면이 그린다(목록 시트를 전체로 펼쳤을 때만) */
  chrome: 'full' | 'flow' | 'bare' | 'map';
  onBack?: () => void;
  navActive?: TopNavKey;
  tabActive?: TabKey;
  /** DS13 H2(D607) 홈 화면(위 메뉴 오른쪽 단추가 다름 · 바탕 번짐 없음) */
  home?: boolean;
  /** 로그인 흔적(저장소 키 이름만 — startPopupGate.hasSessionHint) */
  signedIn?: boolean;
  children?: ReactNode;
}

export default function V2Shell({ chrome, onBack, navActive, tabActive, home = false, signedIn = false, children }: V2ShellProps) {
  return (
    <div data-ui="v2" className={`pb-shell pb-shell--${chrome}${home ? ' pb-shell--home' : ''}`} data-pb="v2-shell" data-chrome={chrome} data-testid="v2-shell">
      <div className="pb-shell__glow" aria-hidden="true" />
      <TopNav active={navActive} home={home} signedIn={signedIn} />
      {chrome === 'flow' && (
        <div className="pb-shell__flowbar" data-testid="v2-flowbar">
          <button type="button" className="pb-shell__back" onClick={onBack} data-testid="v2-back">
            <span aria-hidden="true">‹ </span>
            {/* DS10 S11(D540) 눈에는 ‹ 만(누름 칸은 그대로), 이름은 읽기 프로그램에 */}
            <span className="pb-sr">{plain.common.back}</span>
          </button>
        </div>
      )}
      <main className="pb-shell__main" data-testid="v2-main">
        {children}
      </main>
      {chrome === 'full' && <MobileTabBar active={tabActive} />}
    </div>
  );
}
