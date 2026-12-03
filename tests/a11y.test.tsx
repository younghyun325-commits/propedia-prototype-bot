/**
 * P20 C-3 접근성 기본 검사(axe-core, vitest-axe). 시나리오 1의 S01~S17을 렌더해 검사한다.
 * jsdom에서 판정할 수 없는 규칙은 끈다(EXCLUDED_RULES, 이유와 함께). 남은 위반 중 "보이는 모양이 바뀌는 것"은 고치지 않고
 * KNOWN_VIOLATIONS에 이유와 함께 둔다(보고 대상). 그 밖의 새 위반이 나오면 실패한다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { FLOW_ORDER, installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import type { ScreenId } from '../src/screens';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

beforeEach(() => {
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** jsdom에서 검사가 안 되는 규칙(끔) */
export const EXCLUDED_RULES: Record<string, string> = {
  'color-contrast': 'jsdom은 글자·배경 색을 계산하지 못한다(실제 브라우저에서 따로 확인)',
  'color-contrast-enhanced': '같은 이유',
  region: '본문 밖 고정 요소(요약 패널 등)를 랜드마크로 묶는 문제는 레이아웃 구조 변경이라 이번 범위 밖(보고)',
};

/** 고치지 않고 남긴 위반(화면 → 규칙 id → 이유). 모양이 바뀌는 수정이라 보고만 */
export const KNOWN_VIOLATIONS: Partial<Record<ScreenId, Record<string, string>>> = {};

export async function axeScreen(id: ScreenId): Promise<{ id: string; impact: string | null | undefined; nodes: string[] }[]> {
  await renderReady('baseline', id);
  const res = await axe(document.body, {
    rules: Object.fromEntries(Object.keys(EXCLUDED_RULES).map((k) => [k, { enabled: false }])),
  });
  return res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.html.slice(0, 120)) }));
}

describe('P20 C-3 접근성(axe)', () => {
  for (const id of FLOW_ORDER)
    it(`${id}`, async () => {
      const vs = await axeScreen(id);
      const known = KNOWN_VIOLATIONS[id] ?? {};
      const fresh = vs.filter((v) => !known[v.id]);
      if (process.env.A11Y_DUMP) console.log(`[${id}] ${JSON.stringify(vs)}`);
      expect(fresh.map((v) => `${v.id}(${v.impact}): ${v.nodes.join(' | ')}`)).toEqual([]);
    }, 60_000);
});
