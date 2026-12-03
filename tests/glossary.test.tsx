/**
 * P24 B-3 '내 돈' 세 개념(src/config/glossary.ts).
 * - 렌더 텍스트에 같은 개념의 다른 이름(내 자본·투입금·자기 자금)이 없다(시나리오 4개 × '내 돈'이 나오는 화면).
 *   (전 화면 금지어 검사는 smoke-all이 wording.ts FORBIDDEN_WORDS로 함께 본다.)
 * - 숨은 표식 ConceptMark(data-testid="money-concept"): "필요한 내 돈"은 계산식에 보증금 차감 단계가 있고, "자기자본"은 없다.
 * - 정의 문장은 S09 도우미·S10 위쪽에 한 번.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { PRESETS } from '../src/dev/presets';
import type { ScreenId } from '../src/screens';
import {
  MONEY_CONCEPTS,
  MONEY_TERM_FORBIDDEN,
  formulaDeductsDeposit,
} from '../src/config/glossary';
import { FORBIDDEN_WORDS } from '../src/lib/wording';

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

/** TERMS.md '내 돈' 묶음이 나온 화면 + S14 */
const MONEY_SCREENS: ScreenId[] = ['S02', 'S04', 'S09', 'S10', 'S11', 'S12', 'S14'];

function marks(): { concept: string; formula: string }[] {
  return [...document.querySelectorAll<HTMLElement>('[data-testid="money-concept"]')].map((el) => ({
    concept: el.dataset.concept ?? '',
    formula: el.dataset.formula ?? '',
  }));
}

describe('P24 B 내 돈 세 개념', () => {
  it('정의 표: 이름 세 개, 금지 이름은 wording 금지어에 들어 있다', () => {
    expect(Object.values(MONEY_CONCEPTS).map((c) => c.name)).toEqual(['현금', '자기자본', '필요한 내 돈']);
    for (const w of MONEY_TERM_FORBIDDEN) expect(FORBIDDEN_WORDS).toContain(w);
    expect(formulaDeductsDeposit('매입가 16억 + 취득비용 반영 안 됨 − 받을 보증금 5억 = 11억')).toBe(true);
    expect(formulaDeductsDeposit('16억 + 취득 부대비용 0원 − 대출 4억 = 12억')).toBe(false);
  });

  for (const p of PRESETS)
    it(`${p.name}: '내 돈' 화면에 금지 이름이 없고, 표식의 계산식이 개념과 맞다`, async () => {
      const seen: string[] = [];
      for (const id of MONEY_SCREENS) {
        await renderReady(p.id, id);
        const text = (document.body.textContent ?? '').replace(/\s+/g, ' ');
        for (const w of MONEY_TERM_FORBIDDEN) expect(text, `${id}: ${w}`).not.toContain(w);
        for (const m of marks()) {
          seen.push(`${id}:${m.concept}`);
          expect(m.formula, `${id} ${m.concept} 계산식이 비었어요`).not.toBe('');
          if (m.concept === 'netOutOfPocket')
            expect(formulaDeductsDeposit(m.formula), `${id} 필요한 내 돈: ${m.formula}`).toBe(true);
          if (m.concept === 'equity')
            expect(formulaDeductsDeposit(m.formula), `${id} 자기자본: ${m.formula}`).toBe(false);
        }
        // 경계값 시나리오는 S09 계산 전이라 S10 본문이 막혀 있다(flow entryBlock)
        if (id === 'S10' && p.id !== 'boundary') expect(document.querySelector('[data-testid="money-terms-s10"]')).not.toBeNull();
        cleanup();
      }
      // S11 기준 가격 줄의 자기자본 표식은 시나리오마다(계산이 되는 시나리오), 전세·월세 시나리오는 필요한 내 돈 표식도
      if (p.id === 'hanyang7_jeonse') {
        expect(seen).toContain('S11:equity');
        expect(seen).toContain('S11:netOutOfPocket');
      }
      if (p.id === 'baseline') {
        expect(seen).toContain('S11:equity');
        expect(seen).not.toContain('S11:netOutOfPocket');
      }
    }, 120_000);

  it('S09 도우미에 정의 문장이 한 번 있다', async () => {
    await renderReady('baseline', 'S09');
    const notes = document.querySelectorAll('[data-testid="money-terms-s09"]');
    expect(notes.length).toBe(1);
    const t = notes[0]!.textContent ?? '';
    for (const c of Object.values(MONEY_CONCEPTS)) expect(t).toContain(c.definition);
  }, 60_000);
});
