/**
 * A05-1 G `/list` 스모크: 프리셋 4개(모두 확인됨 판) × 탭 2개 — NaN·undefined·null·금지어·"도보"·"걸어서"·점수·순위 말 0, 첫 카드 조건별 펼침 포함.
 * + 새 화면 접근성(axe, jsdom에서 안 되는 규칙은 P20 a11y와 같이 끔) 위반 0 · 규칙 숫자(대출·세금 rules.yaml)는 카드에 숫자로 보이지 않음(확인 전 배지만).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { openList, ready, seed } from './listHarness';
import { BAD_TOKENS } from '../../helpers/smokeHarness';
import { forbiddenIn } from '../../../src/lib/wording';

/** tests/a11y.test.tsx와 같이 jsdom에서 안 되는 규칙만 끔(그 파일을 가져오면 그 검사 전체가 여기서 또 돈다) */
const EXCLUDED_RULES = { 'color-contrast': 'jsdom', 'color-contrast-enhanced': 'jsdom', region: '셸 구조' };

vi.setConfig({ testTimeout: 60_000 });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const PRESETS = ['N1c', 'N2c', 'N3c', 'N4c'];
const TABS = ['apt', 'officetel'] as const;

describe('A05-1 /list 스모크', () => {
  for (const p of PRESETS)
    for (const t of TABS)
      it(`${p} ${t}`, async () => {
        seed(p);
        openList(`/list?type=${t}`);
        await ready();
        const first = screen.queryAllByTestId('complex-card')[0];
        if (first) fireEvent.click(within(first).getByTestId('card-conds-toggle'));
        const text = screen.getByTestId('home-main').textContent ?? '';
        for (const b of BAD_TOKENS) expect(b.re.test(text), `${p} ${t} ${b.why}`).toBe(false);
        expect(forbiddenIn(text), `${p} ${t}`).toEqual([]);
        expect(text).not.toMatch(/도보|걸어서|분 거리|점수|순위|\d+위|베스트/);
        // 대출·세금 규칙(rules.yaml) 숫자는 카드에 없다 — 돈 구간에서 나온 문장은 '확인 전' 배지와 함께.
        // (예산 여유 기준 95%는 리스트 화면 기본값 data-src/listup-conditions.yaml이라 규칙 숫자가 아님)
        expect(text).not.toMatch(/LTV|DSR|스트레스|금리|취득세|양도세/);
        for (const m of screen.queryAllByTestId('card-margin')) expect(within(m).getByTestId('card-rule-badge').textContent).toMatch(/확인 전|확인됨/);
      });
  it('접근성(axe) 위반 0 — N2c 아파트 탭(조건별 펼침·묶음 2 펼침)', async () => {
    seed('N2c');
    openList('/list?open=1');
    await ready();
    await waitFor(() => expect(screen.getAllByTestId('complex-card').length).toBeGreaterThan(10));
    fireEvent.click(within(screen.getAllByTestId('complex-card')[0]!).getByTestId('card-conds-toggle'));
    const res = await axe(document.body, { rules: Object.fromEntries(Object.keys(EXCLUDED_RULES).map((k) => [k, { enabled: false }])) });
    expect(res.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]);
  });
  it('접근성(axe) 위반 0 — 빈 상태', async () => {
    seed(null);
    openList();
    await ready();
    const res = await axe(document.body, { rules: Object.fromEntries(Object.keys(EXCLUDED_RULES).map((k) => [k, { enabled: false }])) });
    expect(res.violations.map((v) => v.id)).toEqual([]);
  });
});
