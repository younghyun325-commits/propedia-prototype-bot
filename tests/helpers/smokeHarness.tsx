/**
 * P19 C 전 화면 스모크 테스트 공용 도구(tests/smoke-all-*.test.tsx). 실제 public/data를 /data/ 경로로 그대로 돌려준다(fetch 가짜).
 * 시나리오(src/dev/presets.ts)로 store를 채우고 S01 → … → S17을 차례로 렌더해 본문 텍스트를 검사한다.
 *
 * 허용 목록은 이유와 함께 이 파일에만 둔다. 금지어 예외는 src/config/wordingAllowlist.ts만 쓴다(forbiddenIn이 처리).
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
// P38: 분석 화면 내용 검사는 기존 흐름 라우트(S01~S17이 AppShell 안)로. 대시보드 모드의 숨긴 주소 보내기는 tests/p38-routing
import { legacyRoutes as routes } from '../../src/router';
import { resetAllDataCaches } from '../../src/data/resetData';
import { SCREENS, type ScreenId } from '../../src/screens';
import { applyPresetState, presetById, type PresetId, type PresetState } from '../../src/dev/presets';
import { forbiddenIn, forbiddenInFundingMix } from '../../src/lib/wording';
import { DATA_ERROR_TEXT } from '../../src/components/DataError';

const DATA = path.resolve(__dirname, '../../public/data');
const cache = new Map<string, string | null>();
function serve(url: string): string | null {
  const u = url.split('?')[0]!;
  if (!u.startsWith('/data/')) return null;
  if (!cache.has(u)) {
    const f = path.join(DATA, ...u.slice('/data/'.length).split('/'));
    cache.set(u, fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f, 'utf8') : null);
  }
  return cache.get(u)!;
}

export const requested: string[] = [];
/** P20 C-5 실패를 흉내 낼 파일(경로 → 방식). 비어 있으면 정상 */
export type FailMode = '404' | 'network' | 'broken';
export const failing = new Map<string, FailMode>();
/** P20 E-3 파일 내용 바꿔치기(경로 → 본문) */
export const overrideBody = new Map<string, string>();

export function installFetch(): void {
  requested.length = 0;
  failing.clear();
  overrideBody.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      requested.push(String(url));
      const f = failing.get(String(url).split('?')[0]!);
      if (f === 'network') throw new TypeError('Failed to fetch');
      if (f === '404') return new Response('not found', { status: 404 });
      if (f === 'broken') return new Response('{"broken": ', { status: 200, headers: { 'Content-Type': 'application/json' } });
      const body = overrideBody.get(String(url).split('?')[0]!) ?? serve(String(url));
      return body === null
        ? new Response('not found', { status: 404 })
        : new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
    }),
  );
}

/** 본문에 있으면 안 되는 표기 */
export const BAD_TOKENS: readonly { re: RegExp; why: string }[] = [
  { re: /NaN/, why: 'NaN' },
  { re: /undefined/, why: 'undefined' },
  { re: /(^|[^A-Za-z_])null([^A-Za-z_]|$)/, why: 'null' },
  { re: /-?Infinity/, why: 'Infinity' },
  { re: /\[object Object\]/, why: '[object Object]' },
  { re: /\{\{/, why: '{{' },
];

/** 단위만 있고 앞에 숫자가 없는 표기(예: ": 원", "· %", "(곳"). 구분 기호 바로 뒤에 단위가 홀로 오면 숫자가 빠진 것 */
export const ORPHAN_UNIT_RE = /(?:^|[:·(~\-–])\s*(원|㎡|%|곳)(?=$|[\s)·,.])/;

/** 열 머리·입력 칸의 괄호 단위 표기(검사에서 뺌) */
export const HEADER_UNIT_RE = /\([^()]{0,12}(?:원|㎡|%|%p|곳|개)\)/g;

/** 화면에 남으면 안 되는 개발 표시 */
export const NOT_READY_RE = /Pending|TODO|준비 중/g;

/**
 * '준비 중' 허용 목록(의도적으로 꺼 둔 기능, 이유). 다른 화면에서 나오면 실패한다.
 * - S01: 매물 유형 빌라·다세대·단독·다가구·재건축·재개발과 선호 조건 '세대·주거 환경'·'가격·권리·입주' 카테고리,
 *   판정 기준이 없는 선호 항목('판정 준비 중'). 자료·판정 기준이 없어 고를 수 없음(HUMAN_TODO H-44, /dev/status 꺼 둔 기능).
 *   문구를 "지금은 쓰지 않아요 + 이유"로 바꾸는 일은 P19 범위(A만 화면 변경) 밖이라 남겼다.
 */
export const NOT_READY_ALLOW: Partial<Record<ScreenId, string>> = {
  S01: '매물 유형(빌라·단독·재건축)·선호 조건 카테고리: 자료·판정 기준 없음(H-44). P31 시작 카드 "AI 대화로 채우기"(P39에서 엶)',
};

/**
 * '기준일'·'근거' 표시가 없어도 되는 화면(이유). 그 밖의 화면은 본문에 '기준일' 또는 '근거'(근거 보기 버튼)·'기준 YYYY'가 있어야 한다.
 */
export const EVIDENCE_EXEMPT: Partial<Record<ScreenId, string>> = {
  S02: '입력 화면(보유 현금·처분 자산·대출 여부), 계산 결과 없음',
  S04: '대출 없이 진행 안내 화면(건너뛰는 단계 목록), 계산 결과 없음',
  S05: '입력 화면(직업·재직 기간, 저장만), 계산 결과 없음',
  S16: '통화 준비(입력·대본). 참고 정보 줄마다 "(기준 YYYY-MM-DD)"를 붙이고 담은 사무소가 없으면 빈 상태',
  S17: '통화 기록(사용자 입력), 계산 결과는 호가 위치뿐이며 기준월을 함께 적음',
};
const EVIDENCE_RE = /기준일|근거|기준 \d{4}|\d{4}-\d{2}(-\d{2})? 기준|기준월/;

/** 판단 표시 금지어를 더 넓게 검사하는 화면(P15 B: 자금 구성 도우미가 있는 화면) */
const FUNDING_MIX_SCREENS: ScreenId[] = ['S09'];

const LOADING_RE = /불러오는 중|화면을 불러오는 중이에요/;

/** 화면이 다 그려졌다고 볼 요소(지연 묶음이 늦게 오는 화면). 없으면 로딩 문구가 사라질 때까지만 기다린다 */
export const READY_SELECTOR: Partial<Record<ScreenId, string>> = {
  S13: '[data-testid="dong-summary-panel"]',
  S15: '[data-testid="s15-head"]',
};

export interface ScreenResult {
  id: ScreenId;
  text: string;
  problems: string[];
}

/** 화면 하나: 시나리오 상태로 렌더 → 자료를 다 받을 때까지 기다림 → 텍스트 검사 */
/** 시나리오 상태로 화면을 렌더하고 자료를 다 받을 때까지 기다린다(정리하지 않음 — 부른 쪽이 cleanup) */
export async function renderReady(presetId: PresetId, id: ScreenId, mutate?: (s: PresetState) => void, search = ''): Promise<void> {
  resetAllDataCaches();
  localStorage.clear();
  const st = presetById(presetId).build();
  mutate?.(st);
  applyPresetState(st);
  const screen = SCREENS.find((s) => s.id === id)!;
  const router = createMemoryRouter(routes, { initialEntries: [`${screen.path}${search}`] });
  render(<RouterProvider router={router} />);
  await waitFor(
    () => {
      const t = document.body.textContent ?? '';
      expect(t.length).toBeGreaterThan(50);
      expect(t).not.toMatch(LOADING_RE);
      const sel = READY_SELECTOR[id];
      if (sel) expect(document.querySelector(sel)).not.toBeNull();
    },
    { timeout: 20_000, interval: 100 },
  );
  await new Promise((r) => setTimeout(r, 50));
}

export async function smokeScreen(presetId: PresetId, id: ScreenId): Promise<ScreenResult> {
  return smokeScreenWith(() => applyPresetState(presetById(presetId).build()), id);
}

/** P31 시작 상태를 직접 만드는 함수로 화면 하나를 검사(질문 3개만 답한 상태 등 테스트 전용 고정 자료) */
export async function smokeScreenWith(setup: () => void, id: ScreenId): Promise<ScreenResult> {
  resetAllDataCaches();
  localStorage.clear();
  setup();
  const screen = SCREENS.find((s) => s.id === id)!;
  const router = createMemoryRouter(routes, { initialEntries: [screen.path] });
  render(<RouterProvider router={router} />);
  await waitFor(
    () => {
      const t = document.body.textContent ?? '';
      expect(t.length).toBeGreaterThan(50);
      expect(t).not.toMatch(LOADING_RE);
      const sel = READY_SELECTOR[id];
      if (sel) expect(document.querySelector(sel)).not.toBeNull();
    },
    { timeout: 20_000, interval: 100 },
  );
  // 늦게 오는 묶음(요약 패널 등)을 한 번 더 기다린다
  await new Promise((r) => setTimeout(r, 50));
  const text = (document.body.textContent ?? '').replace(/\s+/g, ' ');
  const problems: string[] = [];
  for (const b of BAD_TOKENS) {
    const m = b.re.exec(text);
    if (m) problems.push(`${b.why}: …${text.slice(Math.max(0, m.index - 40), m.index + 40)}…`);
  }
  // 열 머리·입력 칸 단위 표기 "(%)"·"(만 원)"·"(첫 달, 만 원)"·"(㎡)"는 P11 A-4 규칙(단위는 열 머리로)이라 빼고 본다
  const unitText = text.replace(HEADER_UNIT_RE, ' ');
  const orphan = ORPHAN_UNIT_RE.exec(unitText);
  if (orphan) problems.push(`숫자 없는 단위: …${unitText.slice(Math.max(0, orphan.index - 40), orphan.index + 20)}…`);
  if (!EVIDENCE_EXEMPT[id] && !EVIDENCE_RE.test(text)) problems.push('기준일·근거 표시 없음');
  const words = FUNDING_MIX_SCREENS.includes(id) ? forbiddenInFundingMix(text) : forbiddenIn(text);
  if (words.length) problems.push(`금지어: ${words.join(', ')}`);
  const nr = [...text.matchAll(NOT_READY_RE)];
  if (nr.length && !NOT_READY_ALLOW[id])
    problems.push(`개발 표시: ${nr.map((m) => `${m[0]}(…${text.slice(Math.max(0, m.index! - 30), m.index! + 10)}…)`).join(' / ')}`);
  if (text.includes(DATA_ERROR_TEXT)) problems.push('데이터 오류 화면');
  if (text.includes('자료를 불러오지 못했어요')) problems.push('자료 불러오기 실패 안내(정상 데이터에서)');
  if (/페이지를 찾을 수 없어요/.test(text)) problems.push('404');
  cleanup();
  return { id, text, problems };
}

export const FLOW_ORDER: readonly ScreenId[] = SCREENS.map((s) => s.id);
