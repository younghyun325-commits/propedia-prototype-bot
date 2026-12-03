/**
 * P25 B P24가 남긴 '내 돈' 문구 정리(숫자 변화 없음).
 * - B-1 S09 도우미 열 "남는 자산(부족액)" + 근거 설명(보유 자산 구성 이름 = S02 입력 칸 이름)
 * - B-2 요약 패널 같은 자리(testid summary-item-equity): 계산 전 "현금"(입력값), 계산 뒤 "보유 자산(합계)"(P26)
 * - B-3 '필요한 내 돈' 정의 = 엔진(매입가 + 부대비용 − 받을 보증금 − 추가 대출), S11 요약 괄호는 추가 대출이 0일 때만
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, waitFor } from '@testing-library/react';
import { failing, installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import {
  ASSETS_LEFT_HEAD,
  ASSETS_LEFT_NOTE,
  MONEY_CONCEPTS,
  NET_OUT_OF_POCKET_NO_LOAN_NOTE,
  S02_ASSET_PART_LABELS,
  equitySlotLabel,
  netOutOfPocketParen,
  s11SummaryNote,
} from '../src/config/glossary';
import { summaryItems } from '../src/lib/summary';
import { PRESETS, presetById } from '../src/dev/presets';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const ROOT = path.resolve(__dirname, '..');

beforeEach(() => {
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');

describe('P25 B-3 필요한 내 돈 정의', () => {
  it('정의 문장이 엔진 식(대출 포함)을 말한다', () => {
    expect(MONEY_CONCEPTS.netOutOfPocket.definition).toBe(
      '매입가와 부대비용에서 받을 보증금과 대출을 뺀, 실제로 꺼내야 하는 돈이에요.',
    );
    expect(NET_OUT_OF_POCKET_NO_LOAN_NOTE).toContain('자기자본 − 받는 보증금');
  });
  it('S11 요약 괄호: 추가 대출 0이면 "자기자본 − 받는 보증금", 아니면 "대출·받는 보증금 반영"', () => {
    expect(netOutOfPocketParen(0)).toBe('자기자본 − 받는 보증금');
    expect(netOutOfPocketParen(5000)).toBe('대출·받는 보증금 반영');
    expect(s11SummaryNote(0)).toContain('필요한 내 돈(자기자본 − 받는 보증금)');
    expect(s11SummaryNote(1)).toContain('필요한 내 돈(대출·받는 보증금 반영)');
    expect(s11SummaryNote(1)).not.toContain('자기자본 − 받는 보증금');
  });
  for (const p of PRESETS.filter((x) => x.id !== 'boundary'))
    it(`${p.name}: S11 요약 안내 괄호가 그 화면 대출 합계와 맞다`, async () => {
      await renderReady(p.id, 'S11');
      const loanEl = document.querySelector('[data-testid="summary-item-loan"] dd');
      const t = text();
      if (!loanEl) {
        // 계산 전(대출 줄 없음)이면 대출 0으로 본다
        expect(t).toContain('필요한 내 돈(자기자본 − 받는 보증금)');
        return;
      }
      const zero = /^0원/.test((loanEl.textContent ?? '').trim());
      expect(t).toContain(zero ? '필요한 내 돈(자기자본 − 받는 보증금)' : '필요한 내 돈(대출·받는 보증금 반영)');
    }, 60_000);
  it('정의 문장이 S09 도우미·S10 위쪽에 있다', async () => {
    await renderReady('baseline', 'S09');
    expect(document.querySelector('[data-testid="money-terms-s09"]')!.textContent).toContain(MONEY_CONCEPTS.netOutOfPocket.definition);
    cleanup();
    await renderReady('baseline', 'S10');
    expect(document.querySelector('[data-testid="money-terms-s10"]')!.textContent).toContain(MONEY_CONCEPTS.netOutOfPocket.definition);
  }, 60_000);
  it('S11 자금 구성 근거 보기에 "추가 대출이 없으면 …" 문장', async () => {
    await renderReady('hanyang7_jeonse', 'S11');
    const el = document.querySelector('[data-testid="funding-composition"]');
    expect(el).not.toBeNull();
    expect(el!.textContent).toContain(NET_OUT_OF_POCKET_NO_LOAN_NOTE);
  }, 60_000);
});

describe('P25 B-1 S09 도우미 남는 자산', () => {
  it('보유 자산 구성 이름은 S02 입력 칸 이름과 같다', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/pages/analyze/S02FundingPage.tsx'), 'utf8');
    for (const l of S02_ASSET_PART_LABELS) {
      expect(src).toContain(`label="${l}"`);
      expect(ASSETS_LEFT_NOTE).toContain(l);
    }
    expect(ASSETS_LEFT_NOTE).toContain('자기자본을 뺀 값이에요. 음수면 그만큼 부족해요.');
  });
  it('S09: 열 이름 "남는 자산(부족액)"과 근거 설명, "남는 현금"은 없다', async () => {
    await renderReady('baseline', 'S09');
    const heads = [...document.querySelectorAll('[data-testid="mix-table"] th')].map((h) => h.textContent ?? '');
    expect(heads).toContain(ASSETS_LEFT_HEAD);
    expect(document.querySelector('[data-testid="mix-assets-left-note"]')!.textContent).toContain(ASSETS_LEFT_NOTE);
    expect(text()).not.toContain('남는 현금');
  }, 60_000);
});

describe('P25 B-2 요약 패널 현금 → 보유 자산(합계)(P26 B-2 이름 변경)', () => {
  it('summaryItems: 자금 모델이 없으면 "현금"(입력값), 있으면 "보유 자산(합계)"', () => {
    const s = presetById('baseline').build().sections;
    const before = summaryItems('S02', s, null).find((i) => i.key === 'equity')!;
    expect(before.label).toBe('현금');
    expect(equitySlotLabel(false)).toBe('현금');
    expect(equitySlotLabel(true)).toBe('보유 자산(합계)');
  });
  it('같은 testid: 규칙을 못 받아 계산 전이면 "현금", 계산 뒤면 "보유 자산(합계)"', async () => {
    failing.set('/data/rules.json', '404');
    await renderReady('baseline', 'S02');
    await waitFor(() => expect(document.querySelector('[data-testid="summary-item-equity"] dt')).not.toBeNull());
    expect(document.querySelector('[data-testid="summary-item-equity"] dt')!.textContent).toBe('현금');
    cleanup();
    installFetch();
    await renderReady('baseline', 'S02');
    await waitFor(() =>
      expect(document.querySelector('[data-testid="summary-item-equity"] dt')!.textContent).toBe('보유 자산(합계)'),
    );
  }, 60_000);
});
