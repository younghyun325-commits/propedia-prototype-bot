// P63-2 결정 C: 앱과 같은 zod jitless 설정으로 모든 테스트를 돌린다(검증 결과가 같음을 함께 확인)
import '../src/lib/zodJitless';
import '@testing-library/jest-dom/vitest';
import { beforeAll } from 'vitest';
import { setUiForce } from '../src/ui/uiV2';

/**
 * DS3(D398): 새 디자인 스위치가 켜진 주소(`/`·`/start`·`/import`·`/profile`·`/login`)도 기존 시험은 옛 화면을 본다 — 파일마다 옛 화면으로 고정.
 * 새 화면 시험(tests/ds3)은 파일 안에서 setUiForce('v2') 또는 null(스위치 값 그대로)로 바꾼다.
 */
setUiForce('v1');

/**
 * P18 A: 화면은 React.lazy 묶음이다. 기존 화면 테스트는 동기 렌더를 기대하므로 파일마다 시작 전에 모든 화면을 미리 받는다
 * (한 번 받은 화면은 lazyWithPreload가 Suspense 없이 바로 그린다). 지연 로드 자체는 tests/p18-lazy.test.tsx가
 * 미리 받지 않은 상태로 검사한다(파일 이름에 'p18-lazy'가 있으면 건너뜀).
 */
/**
 * P39 A-1 화면을 그리지 않는 부품 테스트(지도 범례·버튼·카드 등 23개 파일)는 화면 묶음을 받지 않는다 — 파일마다 모든 화면을 받는 데 드는
 * 준비 시간(P38 끝 setup 15%)을 줄인다. 판정: 파일 글에 라우터·화면 묶음·화면 하네스·pages 경로가 있으면 받는다(검사 범위·기대값은 그대로).
 */
const SCREEN_USE_RE = /router|lazyScreens|smokeHarness|SCREEN_COMPONENTS|renderScreen|\/pages\//;

beforeAll(async () => {
  const path = expect.getState().testPath ?? '';
  if (path.includes('p18-lazy')) return;
  if (!/\.tsx$/.test(path)) return;
  let screens = true;
  try {
    const { readFile } = await import('node:fs/promises');
    screens = SCREEN_USE_RE.test(await readFile(path, 'utf8'));
  } catch {
    /* 못 읽으면 예전처럼 받는다 */
  }
  if (!screens) {
    // 부품 안의 쉬운 설명(<Term>)이 바로 그려지게 용어 목록·자세한 글만 받는다(작은 묶음)
    const [{ loadGlossaryIndex }, { loadTermDetails }] = await Promise.all([import('../src/lib/glossaryIndexStore'), import('../src/lib/termDetails')]);
    await Promise.all([loadGlossaryIndex(), loadTermDetails()]);
    return;
  }
  const { preloadAllScreens, GlossaryLazy } = await import('../src/lazyScreens');
  // P29: 용어 사전 화면과 쉬운 설명 자세한 글 묶음도 미리 받는다(설명 창이 바로 열리게)
  const { loadTermDetails } = await import('../src/lib/termDetails');
  await Promise.all([preloadAllScreens(), GlossaryLazy.load(), loadTermDetails()]);
}, 60_000);
