/**
 * P19 C 전 화면 스모크 테스트 — 시나리오 1 "기준(조건 안 단지 + 조건 밖 은마)"(src/dev/presets.ts 'baseline').
 * S01 → … → S17을 차례로 렌더해 NaN·undefined·null·Infinity·[object Object]·{{, 숫자 없는 단위, 기준일·근거 표시, 금지어,
 * 개발 표시(Pending·TODO·준비 중), 오류 화면을 검사한다. 허용 목록은 tests/helpers/smokeHarness.tsx(이유와 함께).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { FLOW_ORDER, installFetch, smokeScreen } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';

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

describe('P19 C 스모크 — 기준(조건 안 단지 + 조건 밖 은마)', () => {
  for (const id of FLOW_ORDER) {
    it(`${id} 렌더·텍스트 검사`, async () => {
      const r = await smokeScreen('baseline', id);
      expect(r.problems, `${id}: ${r.problems.join(' | ')}`).toEqual([]);
    });
  }
});
