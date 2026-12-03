/**
 * DS2-2 `npm run copy:plain` — 새 디자인 화면(V2_SCREENS, ui.v2가 켜진 화면)을 그려서 닫힌 더보기 밖 전문 용어·금지어가 없음을 본다.
 * 동작 시험: 더보기 밖 전문 용어는 실패, 더보기 안 전문 용어는 통과, 금지어는 더보기 안에서도 실패, 무시 표시·데이터 이름은 뺌.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FEATURES } from '../../src/config/features';
import { checkPlain, screenRoots } from '../../src/copy/check';
import { BANNED_WORDS, GLOSSARY } from '../../src/copy/glossary';
import { V2_SCREENS } from '../../src/copy/v2Screens';
import MoreRow from '../../src/ui/MoreRow';

afterEach(cleanup);
const dom = (html: string) => {
  const d = document.createElement('div');
  d.innerHTML = html;
  document.body.append(d);
  return d;
};

describe('copy:plain — 새 디자인 화면', () => {
  it('ui.v2가 켜진 주소마다 V2_SCREENS 항목이 있음', () => {
    const on = Object.entries(FEATURES.uiV2 as Readonly<Record<string, boolean>>)
      .filter(([, v]) => v)
      .map(([k]) => k);
    for (const r of on) expect(V2_SCREENS.map((s) => s.route), r).toContain(r);
  });
  it.each(V2_SCREENS.flatMap((s) => (['mobile', 'desktop'] as const).map((vp) => [s.id, vp, s] as const)))('%s %s: 전문 용어(더보기 밖)·금지어 0', (_id, vp, s) => {
    const { container } = render(<MemoryRouter initialEntries={[s.route]}>{s.render(vp)}</MemoryRouter>);
    const roots = screenRoots(container);
    expect(roots.length).toBeGreaterThan(0);
    for (const r of roots) expect(checkPlain(r)).toEqual([]);
  });
});

describe('copy:plain 동작', () => {
  it('사전 15줄 + 금지어 5개(지시 표 16줄 — 마지막 줄이 금지어)', () => {
    expect(GLOSSARY.length).toBe(15);
    expect(BANNED_WORDS).toEqual(['점수', '순위', '추천', '도보', '걸어서']);
    for (const g of GLOSSARY) expect(g.allowedInMore).toBe(true);
  });
  it('더보기 밖 전문 용어 → 실패(대신 쓸 말 안내)', () => {
    const d = dom('<div data-ui="v2"><p>호가 23억</p></div>');
    expect(checkPlain(screenRoots(d)[0]!)).toEqual([expect.objectContaining({ rule: 'jargon', text: '호가', detail: expect.stringMatching(/부르는 가격/) })]);
  });
  it('열린 더보기 안 전문 용어 → 통과', () => {
    const { container } = render(
      <div data-ui="v2">
        <MoreRow status="ok" title="최근 팔린 가격" bullets={['실거래가 기준', '공시가격은 따로']} defaultOpen />
      </div>,
    );
    expect(checkPlain(screenRoots(container)[0]!)).toEqual([]);
  });
  it('닫힌 더보기는 개조식을 그리지 않음 → 통과(결론 줄은 밖이라 검사됨)', () => {
    const { container } = render(
      <div data-ui="v2">
        <MoreRow status="ok" title="입주 가능" bullets={['실거래가 기준']} />
      </div>,
    );
    expect(checkPlain(screenRoots(container)[0]!).map((p) => p.text)).toEqual(['입주']);
  });
  it('금지어는 더보기 안에서도 실패', () => {
    for (const w of ['추천', '도보', '걸어서', '점수', '순위']) {
      const d = dom(`<div data-ui="v2"><div data-more="body"><ul><li>${w} 예시</li></ul></div></div>`);
      expect(checkPlain(screenRoots(d)[0]!), w).toEqual([expect.objectContaining({ rule: 'banned', text: w })]);
    }
  });
  it('무시 표시·데이터 이름·v2 밖은 보지 않음, 안쪽 v2는 바깥 화면 하나로', () => {
    const d = dom(
      '<div data-ui="v2" data-copy-ignore><p>호가</p></div>' +
        '<p>호가(v2 밖)</p>' +
        '<div data-ui="v2"><p data-role="name">입주마을아파트</p><div data-ui="v2"><p>매물</p></div></div>',
    );
    const roots = screenRoots(d);
    expect(roots.length).toBe(1);
    expect(checkPlain(roots[0]!).map((p) => p.text)).toEqual(['매물']);
  });
});
