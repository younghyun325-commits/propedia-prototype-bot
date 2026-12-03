/**
 * P19 C 전 화면 스모크 테스트 — 시나리오 4 "경계값"(src/dev/presets.ts 'boundary').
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

describe('P19 C 스모크 — 경계값', () => {
  for (const id of FLOW_ORDER) {
    it(`${id} 렌더·텍스트 검사`, async () => {
      const r = await smokeScreen('boundary', id);
      expect(r.problems, `${id}: ${r.problems.join(' | ')}`).toEqual([]);
    });
  }
});

/**
 * 경계값: 소득 0·자산 0·1주택 이상 유지(구입 목적 주담대 제한)·시세 0. 숫자를 만들지 않고 "계산하지 않은 이유"를 말해야 한다.
 * 화면 문구는 "계산할 수 없어요" 대신 화면마다 이유를 직접 말한다(아래 정규식). 오류 화면이 뜨지 않는다(위 검사의 '데이터 오류 화면').
 */
const REASONS: Record<'S03' | 'S06' | 'S09' | 'S10' | 'S11', RegExp> = {
  S03: /연 소득 0원 × 40%연 0원까지/,
  S06: /구입 목적 주택담보대출 제한/,
  S09: /시세를 넣지 않아 필요 금액과 비교하지 않았어요/,
  S10: /매입가와 대출이 정해져야 기회비용을 계산해요/,
  S11: /먼저 매입가\(S06 시세 또는 S09 최대 시세\)을\(를\) 채워 주세요/,
};
describe('P19 C 경계값 — 계산하지 않은 이유', () => {
  for (const [id, re] of Object.entries(REASONS)) {
    it(`${id}: 이유 문구`, async () => {
      const r = await smokeScreen('boundary', id as keyof typeof REASONS);
      expect(r.text).toMatch(re);
      expect(r.problems).toEqual([]);
    });
  }
});
