/**
 * DS3 새 디자인 화면 묶음 입구(지연 묶음 하나 — 첫 화면 엔트리에는 이 묶음 이름 하나만 늘어난다, D399).
 * 이 묶음은 새 셸(src/ui/V2Shell)만, 화면(홈·질문·가져오기·직접 고르기·로그인·리스트)은 여기서 다시 지연 로드한다(D412).
 * 뒤로: 앱 안에서 온 기록이 있으면 history 한 칸, 없으면 홈(`/?home=1` — 다시 온 사람도 홈을 볼 수 있게).
 */
import { Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import RecoveryNotice from '../../components/RecoveryNotice';
import { lazyWithPreload, type PreloadableComponent } from '../../lazyScreens';
import V2Shell from '../../ui/V2Shell';
import { HOME_HREF } from '../../ui/navItems';
import type { V2Chrome, V2Route } from './uiRoute';

/** 주소별 셸 모양(첫 화면 묶음 밖 — DS4 D415) */
export const V2_CHROME: Record<V2Route, V2Chrome> = { '/': 'full', '/start': 'flow', '/import': 'flow', '/profile': 'flow', '/login': 'bare', '/list': 'map', '/watch': 'full' };

/** 주소별 화면 — 모두 주소를 열 때 받는다(이 묶음은 셸만: 로그인 화면이 홈·저장소 코드를 끌고 오지 않게, D412) */
const PAGES: Record<V2Route, PreloadableComponent> = {
  '/': lazyWithPreload(() => import('./HomeV2')),
  '/start': lazyWithPreload(() => import('./QuestionsV2')),
  '/import': lazyWithPreload(() => import('./ImportV2')),
  '/profile': lazyWithPreload(() => import('./ProfileV2')),
  '/login': lazyWithPreload(() => import('./LoginV2')),
  '/list': lazyWithPreload(() => import('./list/ListV2')),
  '/watch': lazyWithPreload(() => import('./watch/WatchV2')),
};

/** 시험·미리 받기: 새 화면 묶음을 모두 받아 둔다(받은 화면은 Suspense 없이 바로 그림) */
export function preloadV2Pages(): Promise<unknown> {
  return Promise.all(Object.values(PAGES).map((p) => p.load()));
}

export default function V2Page({ route }: { route: V2Route }) {
  const navigate = useNavigate();
  const back = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(HOME_HREF);
  };
  const Page = PAGES[route].Component;
  return (
    <V2Shell
      chrome={V2_CHROME[route]}
      onBack={back}
      tabActive={route === '/' ? 'home' : route === '/list' ? 'find' : route === '/watch' ? 'saved' : undefined}
      navActive={route === '/login' ? 'login' : route === '/start' ? 'start' : route === '/list' ? 'find' : undefined}
    >
      <RecoveryNotice />
      <Suspense fallback={<div style={{ minHeight: 96 }} aria-busy="true" data-testid="v2-loading" />}>
        <Page />
      </Suspense>
    </V2Shell>
  );
}
