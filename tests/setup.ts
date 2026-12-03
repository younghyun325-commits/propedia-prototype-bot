// P63-2 결정 C: 앱과 같은 zod jitless 설정으로 모든 테스트를 돌린다(검증 결과가 같음을 함께 확인)
import '../src/lib/zodJitless';
import '@testing-library/jest-dom/vitest';
import { beforeAll } from 'vitest';

/**
 * P18 A: 화면은 React.lazy 묶음이다. 화면을 그리는 테스트는 동기 렌더를 기대하므로 파일마다 시작 전에 모든 화면을 미리 받는다
 * (한 번 받은 화면은 lazyWithPreload가 Suspense 없이 바로 그린다).
 * DS8(D511): 옛 화면·`ui.v2` 스위치를 지웠다 — 모든 화면이 새 디자인이라 옛 화면 고정(setUiForce)도 없앴다.
 * 판정: 파일 글에 라우터·화면 묶음이 있으면 받는다(.tsx만).
 */
const SCREEN_USE_RE = /router|lazyScreens|V2Pages/;

beforeAll(async () => {
  const path = expect.getState().testPath ?? '';
  if (!/\.tsx$/.test(path)) return;
  let screens = true;
  try {
    const { readFile } = await import('node:fs/promises');
    screens = SCREEN_USE_RE.test(await readFile(path, 'utf8'));
  } catch {
    /* 못 읽으면 예전처럼 받는다 */
  }
  if (!screens) return;
  const { preloadAllScreens } = await import('../src/lazyScreens');
  await preloadAllScreens();
}, 60_000);
