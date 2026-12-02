/**
 * DS3 화면 검사 장면 표(순수). `REVIEW_ONLY=ds3-home|ds3-login|ds3-start|ds3-import|ds3-profile npm run review:screens`(npm run build:review 뒤).
 * 장면마다 402(모바일 흉내)·1440: 준비 표시 · 가로 넘침 · 글 검사(copy:plain·copy:budget을 브라우저 렌더로) · 기대 주소 · 기대 요소 · 전체 높이 캡처 docs/screens/ds3/<장면>-<폭>.png.
 * preset = 저장 상태(null이면 빈 저장 — 첫 방문), actions = 준비 뒤 실행할 브라우저 JS(누르기·글 넣기), expect = actions 뒤 있어야 할 요소.
 */
export type Ds3Mode = 'ds3-home' | 'ds3-login' | 'ds3-start' | 'ds3-import' | 'ds3-profile' | 'ds4-list';
export interface Ds3Scene {
  name: string;
  path: string;
  preset: string | null;
  ready: string;
  actions?: string;
  expect?: string;
  /** 열고 난 뒤 주소(pathname)가 이것이어야 함 */
  expectPath?: string;
  /** 글 검사를 하지 않음(갈림만 보는 장면 — 캡처도 안 함) */
  noCopy?: boolean;
  /** 캡처하지 않음(앞 장면과 같은 그림) */
  noShot?: boolean;
}
export const DS3_WIDTHS = [402, 1440] as const;

/** React 입력칸에 글 넣기(값 setter + input 이벤트) */
export const setTextJs = (sel: string, text: string) =>
  `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; const set = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set; set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`;
export const clickJs = (sel: string) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`;

/** 가져오기 결과 장면용 AI 답(가져오기 질문 data-src/import-prompt.md 형식 — 들어갈 때·지금 집은 비움, 가상 값) */
export const IMPORT_SAMPLE = ['```propedia-profile', 'use: live', 'cash_eok: 4-5', 'loan: yes', 'income_eok: 1-1.2', 'workplace: 강남역', 'max_commute_min: 40', 'household: couple_kids', 'kids: 1', '```'].join('\n');

/** DS4 지도 준비(지도 그림 + 핀 자료) — WebGL이 없으면 지도 자리(list-map-none)도 준비로 본다 */
const LIST_READY = '[data-testid="list-map"][data-map-ready="1"], [data-testid="list-map-none"], [data-testid="list-map-failed"]';

export const DS3_SECTIONS: Record<Ds3Mode, { report: string; title: string; scenes: Ds3Scene[]; dir?: string }> = {
  'ds3-home': {
    report: 'DS3_HOME.md',
    title: '새 홈 `/`(DS3-1)',
    scenes: [
      { name: 'home-first', path: '/', preset: null, ready: '[data-testid="home-v2"]', expectPath: '/' },
      { name: 'home-revisit', path: '/', preset: 'N1c', ready: '[data-testid="list-ready"], [data-testid="page-title"]', expectPath: '/list', noCopy: true },
      { name: 'home-forced', path: '/?home=1', preset: 'N1c', ready: '[data-testid="home-v2"]', expectPath: '/', noShot: true },
    ],
  },
  'ds3-login': {
    report: 'DS3_LOGIN.md',
    title: '새 로그인 `/login`(DS3-2)',
    scenes: [
      { name: 'login', path: '/login', preset: null, ready: '[data-testid="login-v2"][data-ready="login"]', expectPath: '/login' },
      { name: 'login-email', path: '/login', preset: null, ready: '[data-testid="login-v2"][data-ready="login"]', actions: clickJs('[data-testid="login-email-summary"]'), expect: '[data-testid="login-email-more"][open]' },
    ],
  },
  'ds3-start': {
    report: 'DS3_START.md',
    title: '새 질문 `/start`(DS3-3)',
    scenes: [
      // 대표 질문(집 쓰임·돈·자주 가는 곳) + 마지막 질문 + 내 조건 패널 세 상태(빈 · 일부 · 거의 다)
      { name: 'start-q1', path: '/start', preset: null, ready: '[data-testid="questions-v2"]', expect: '[data-testid="live-count"][data-n]' },
      { name: 'start-q2-cash', path: '/start?step=2', preset: null, ready: '[data-testid="v2q-cash"]', actions: clickJs('[data-testid="v2q-cash"] button:nth-of-type(3)'), expect: '[data-testid="v2q-cash"] [aria-pressed="true"]' },
      { name: 'start-q3-loan', path: '/start?step=3', preset: null, ready: '[data-testid="v2q-loan"]', actions: clickJs('[data-testid="v2q-loan"] button:nth-of-type(1)'), expect: '[data-testid="v2q-income"]' },
      { name: 'start-q5-commute', path: '/start?step=5', preset: null, ready: '[data-testid="v2q-hub"]', actions: clickJs('[data-testid="v2q-hub"] button:nth-of-type(1)'), expect: '[data-testid="v2q-minutes"]' },
      { name: 'start-q7-last', path: '/start?step=7', preset: 'N1c', ready: '[data-testid="v2q-move-in"]', expect: '[data-testid="live-count"][data-n]' },
    ],
  },
  'ds3-import': {
    report: 'DS3_IMPORT.md',
    title: '새 가져오기 `/import`(DS3-4)',
    scenes: [
      { name: 'import-paste', path: '/import', preset: null, ready: '[data-testid="import-paste-pane"]' },
      // 결과(✓ 넷 이상 · ? 하나 이상 · 추측 하나 이상): 가져오기 질문 형식의 답을 넣고 뽑아내기
      {
        name: 'import-understood',
        path: '/import',
        preset: null,
        ready: '[data-testid="import-paste-pane"]',
        actions: [setTextJs('[data-testid="import-paste"]', IMPORT_SAMPLE), clickJs('[data-testid="import-read"]')].join('\n;;\n'),
        expect: '[data-testid="import-understood"] [data-found="0"]',
      },
      { name: 'import-connect', path: '/import#connect', preset: null, ready: '[data-testid="import-connect-pane"]' },
    ],
  },
  'ds3-profile': {
    report: 'DS3_PROFILE.md',
    title: '새 직접 고르기 `/profile`(DS3-5)',
    scenes: [
      { name: 'profile-empty', path: '/profile', preset: null, ready: '[data-testid="profile-v2"]', expect: '[data-testid="v2p-count"][data-n]' },
      { name: 'profile-n1c-area', path: '/profile?open=area_m2', preset: 'N1c', ready: '[data-testid="v2p-body-area_m2"]', expect: '[data-testid="v2p-count"][data-n]' },
      { name: 'profile-must', path: '/profile?open=must', preset: 'N1c', ready: '[data-testid="v2p-body-must"]', actions: clickJs('[data-testid="v2p-edit-must"] button:nth-of-type(1)'), expect: '[data-testid="v2p-edit-must"] [aria-pressed="true"]' },
    ],
  },
  // DS4 지도 + 목록. 0곳 완화 제안은 프리셋 중 0곳인 것이 없어 이 표에 없음(시험·글 검사는 가상 자료로 봄)
  'ds4-list': {
    report: 'DS4_LIST.md',
    title: '새 리스트 `/list` — 지도 + 목록(DS4)',
    dir: 'ds4',
    scenes: [
      { name: 'list-first', path: '/list', preset: 'N1c', ready: LIST_READY, expect: '[data-testid="v2l-card"]', expectPath: '/list' },
      {
        name: 'list-selected',
        path: '/list',
        preset: 'N1c',
        ready: LIST_READY,
        actions: clickJs('[data-testid="v2l-card"]:nth-of-type(3) [role="button"]'),
        expect: '[data-testid="v2l-selected-card"]',
      },
      {
        name: 'list-why-open',
        path: '/list',
        preset: 'N1c',
        ready: LIST_READY,
        actions: [clickJs('[data-testid="v2l-card"]:nth-of-type(3) [role="button"]'), clickJs('[data-testid="v2l-why"] button')].join('\n;;\n'),
        expect: '[data-testid="v2l-why"] [aria-expanded="true"]',
      },
      { name: 'list-excluded', path: '/list?view=excluded', preset: 'N1c', ready: LIST_READY, expect: '[data-testid="v2l-xrow"]' },
      { name: 'list-layers', path: '/list', preset: 'N1c', ready: LIST_READY, actions: clickJs('[data-testid="v2l-layers-open"]'), expect: '[data-testid="v2l-layers"]' },
      {
        name: 'list-lens',
        path: '/list',
        preset: 'N1c',
        ready: LIST_READY,
        actions: clickJs('[data-testid="v2l-lens"] [data-chip]:nth-of-type(3)'),
        expect: '[data-testid="v2l-lens"] [data-chip][aria-pressed="true"]:nth-of-type(3)',
      },
    ],
  },
};
