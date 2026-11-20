import '@testing-library/jest-dom/vitest';
import { beforeAll } from 'vitest';

/**
 * P18 A: 화면은 React.lazy 묶음이다. 기존 화면 테스트는 동기 렌더를 기대하므로 파일마다 시작 전에 모든 화면을 미리 받는다
 * (한 번 받은 화면은 lazyWithPreload가 Suspense 없이 바로 그린다). 지연 로드 자체는 tests/p18-lazy.test.tsx가
 * 미리 받지 않은 상태로 검사한다(파일 이름에 'p18-lazy'가 있으면 건너뜀).
 */
beforeAll(async () => {
  const path = expect.getState().testPath ?? '';
  if (path.includes('p18-lazy')) return;
  if (!/\.tsx$/.test(path)) return;
  const { preloadAllScreens, GlossaryLazy } = await import('../src/lazyScreens');
  // P29: 용어 사전 화면과 쉬운 설명 자세한 글 묶음도 미리 받는다(설명 창이 바로 열리게)
  const { loadTermDetails } = await import('../src/lib/termDetails');
  await Promise.all([preloadAllScreens(), GlossaryLazy.load(), loadTermDetails()]);
}, 60_000);
