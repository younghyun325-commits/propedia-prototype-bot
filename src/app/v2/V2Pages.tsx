/**
 * DS3 새 디자인 화면 묶음 입구(지연 묶음 하나 — 첫 화면 엔트리에는 이 묶음 이름 하나만 늘어난다, D399).
 * 새 셸(src/ui/V2Shell) + 홈은 이 묶음에, 무거운 화면(질문·가져오기·직접 고르기·로그인 — 리스트업 엔진·Supabase 등)은 여기서 다시 지연 로드한다.
 * 뒤로: 앱 안에서 온 기록이 있으면 history 한 칸, 없으면 홈(`/?home=1` — 다시 온 사람도 홈을 볼 수 있게).
 */
import { Suspense, type ComponentType } from 'react';
import { useNavigate } from 'react-router-dom';
import RecoveryNotice from '../../components/RecoveryNotice';
import { lazyWithPreload, type PreloadableComponent } from '../../lazyScreens';
import V2Shell from '../../ui/V2Shell';
import HomeV2 from './HomeV2';
import { HOME_FORCE_PATH } from './homeGate';
import { V2_ROUTES, type V2Route } from './uiRoute';

function Missing() {
  return null;
}
const ready = (C: ComponentType): PreloadableComponent => ({ Component: C, load: () => Promise.resolve(), loaded: () => true });

/** 주소별 화면(홈은 이 묶음 안 — 나머지는 주소를 열 때 받음). 아직 새 화면이 없는 주소는 빈 화면(스위치를 켜지 않은 주소 — 옛 화면이 그려짐) */
const PAGES: Record<V2Route, PreloadableComponent> = {
  '/': ready(HomeV2),
  '/start': lazyWithPreload(() => import('./QuestionsV2')),
  '/import': lazyWithPreload(() => import('./ImportV2')),
  '/profile': ready(Missing),
  '/login': lazyWithPreload(() => import('./LoginV2')),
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
    else navigate(HOME_FORCE_PATH);
  };
  const Page = PAGES[route].Component;
  return (
    <V2Shell chrome={V2_ROUTES[route]} onBack={back} tabActive={route === '/' ? 'home' : undefined} navActive={route === '/login' ? 'login' : route === '/start' ? 'start' : undefined}>
      <RecoveryNotice />
      <Suspense fallback={<div style={{ minHeight: 96 }} aria-busy="true" data-testid="v2-loading" />}>
        <Page />
      </Suspense>
    </V2Shell>
  );
}
