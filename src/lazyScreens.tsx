/**
 * 화면 단위 지연 로드(P18 A의 lazyWithPreload). DS8(D511): `/pro`·옛 화면을 지운 뒤 남은 것은 새 화면 묶음 입구(V2Pages) 하나와
 * 자료 출처 화면(`/sources`)뿐이다. 엔트리(첫 화면 JS)에는 껍데기·라우터·이 표만 남는다(npm run check:dist).
 *
 * lazyWithPreload: 한 번 받은 화면은 Suspense 없이 바로 그린다(미리 받기·테스트 setup의 preloadAllScreens).
 * 네트워크 요청은 같은 출처의 정적 JS 파일(import())뿐이다.
 */
import { lazy, type ComponentType } from 'react';
import type { V2Route } from './app/v2/uiRoute';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loader<P = any> = () => Promise<{ default: ComponentType<P> }>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface PreloadableComponent<P = any> {
  Component: ComponentType<P>;
  load: () => Promise<unknown>;
  /** 이미 받았는지(테스트·미리 받기 확인용) */
  loaded: () => boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithPreload<P extends Record<string, any>>(
  loader: Loader<P>,
): PreloadableComponent<P> {
  let Comp: ComponentType<P> | null = null;
  let pending: Promise<{ default: ComponentType<P> }> | null = null;
  const load = () => {
    pending ??= loader().then((m) => {
      Comp = m.default;
      return m;
    });
    return pending;
  };
  const Lazy = lazy(load);
  function Screen(props: P) {
    const C = Comp;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const L = Lazy as unknown as ComponentType<any>;
    return C ? <C {...props} /> : <L {...props} />;
  }
  return { Component: Screen, load, loaded: () => Comp !== null };
}

/** P19 F 자료 출처 화면(/sources, 공개). 첫 화면 묶음에 넣지 않는다 */
export const SourcesLazy = lazyWithPreload(() => import('./pages/SourcesPage'));

/** 새 셸 + 화면 묶음 입구(엔트리에는 이 이름 하나 — D399). 화면은 이 묶음 안에서 다시 지연 로드한다 */
export const APP_V2_SCREENS = {
  pages: lazyWithPreload<{ route: V2Route }>(() => import('./app/v2/V2Pages')),
} as const;

/** 모든 화면을 미리 받는다(테스트 setup에서 동기 렌더용) */
export function preloadAllScreens(): Promise<unknown[]> {
  return Promise.all([
    SourcesLazy.load(),
    APP_V2_SCREENS.pages.load().then((m) => (m as { preloadV2Pages: () => Promise<unknown> }).preloadV2Pages()),
  ]);
}
