/**
 * DS2-2 `npm run copy:budget` — 새 디자인 화면(V2_SCREENS)을 모바일 402·데스크톱 1440 한도로 본다.
 * 동작 시험: 위반 예시(CopyViolationSample)는 실패, 무시 표시면 제외, 한도 경계값.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { COPY_BUDGET, checkBudget, numbersInLine, screenRoots, type Viewport } from '../../src/copy/check';
import { CopyPassSample, CopyViolationSample } from '../../src/copy/CopySamples';
import { V2_SCREENS } from '../../src/copy/v2Screens';

afterEach(cleanup);
const dom = (html: string) => {
  const d = document.createElement('div');
  d.innerHTML = html;
  document.body.append(d);
  return d;
};
const VPS: Viewport[] = ['mobile', 'desktop'];

describe('copy:budget — 새 디자인 화면', () => {
  it.each(V2_SCREENS.flatMap((s) => VPS.map((vp) => [s.id, vp, s] as const)))('%s %s: 한도 안', (_id, vp, s) => {
    const { container } = render(<MemoryRouter initialEntries={[s.route]}>{s.render(vp)}</MemoryRouter>);
    for (const r of screenRoots(container)) expect(checkBudget(r, vp)).toEqual([]);
  });
});

describe('copy:budget 동작', () => {
  it('한도 숫자(지시 그대로)', () => {
    expect(COPY_BUDGET).toMatchObject({ h1Chars: 20, h1Lines: 2, descMax: 1, descChars: 35, cardLineChars: 22, cardLineNumbers: 1, buttonChars: 10, moreBullets: 3, moreBulletChars: 25 });
    expect(COPY_BUDGET.sentences).toEqual({ mobile: 5, desktop: 8 });
  });
  it('위반 예시: 제목·설명 개수·카드 숫자·버튼·더보기 줄 수가 모두 걸림', () => {
    const { container } = render(<CopyViolationSample ignore={false} />);
    const rules = checkBudget(screenRoots(container)[0]!, 'mobile').map((p) => p.rule);
    for (const r of ['h1', 'desc-count', 'card-numbers', 'button', 'more-count']) expect(rules, r).toContain(r);
  });
  it('무시 표시(data-copy-ignore)면 화면으로 보지 않음 — /dev/ui의 위반 예시', () => {
    const { container } = render(
      <>
        <CopyPassSample />
        <CopyViolationSample />
      </>,
    );
    expect(screenRoots(container).map((r) => r.getAttribute('data-testid'))).toEqual(['copy-sample-pass']);
  });
  it('문장 수: 모바일 5·데스크톱 8, 버튼·배지·칩·메뉴·카드 줄·더보기 안은 세지 않음', () => {
    const six = '<p>하나</p><p>둘</p><p>셋</p><p>넷</p><p>다섯</p><p>여섯</p>';
    const d = dom(`<div data-ui="v2">${six}<button>버튼</button><span data-badge="ok"><p>배지</p></span><nav><ul><li>메뉴</li></ul></nav><p data-copy="card-line">17억</p><div data-more="body"><ul><li>안</li></ul></div></div>`);
    const r = screenRoots(d)[0]!;
    expect(checkBudget(r, 'mobile').map((p) => p.rule)).toEqual(['sentences']);
    expect(checkBudget(r, 'desktop')).toEqual([]);
  });
  it('제목 20자(공백 제외)·줄 수는 브라우저가 잰 값이 있을 때만', () => {
    const ok = dom('<div data-ui="v2"><h1>가나다라마바사아자차 카타파하가나다라마바</h1></div>');
    expect(checkBudget(screenRoots(ok)[0]!, 'mobile')).toEqual([]);
    const lines = dom('<div data-ui="v2"><h1 data-copy-lines="3">짧은 제목</h1></div>');
    expect(checkBudget(screenRoots(lines)[0]!, 'mobile').map((p) => p.rule)).toEqual(['h1-lines']);
  });
  it('설명 35자·카드 줄 22자·버튼 10자(공백 포함)·더보기 25자', () => {
    const d = dom(
      `<div data-ui="v2"><p data-copy="desc">${'가'.repeat(36)}</p><p data-copy="card-line">${'나'.repeat(23)}</p>` +
        `<button>열 글자를 넘는 버튼</button><button>공백 포함 열자</button><div data-more="body"><ul><li>${'다'.repeat(26)}</li></ul></div></div>`,
    );
    expect(checkBudget(screenRoots(d)[0]!, 'desktop').map((p) => p.rule)).toEqual(['desc', 'card-line', 'button', 'more-line']);
  });
  it('카드 줄 숫자: 범위는 하나로 셈', () => {
    expect(numbersInLine('매매 23억~27억')).toBe(1);
    expect(numbersInLine('역까지 직선 350m')).toBe(1);
    expect(numbersInLine('매매 17억 · 전세 9억')).toBe(2);
    expect(numbersInLine('개포래미안포레스트')).toBe(0);
    // DS5-1(D452): 한 금액의 억·만 두 덩어리, "n개 중 m개" 비율은 하나
    expect(numbersInLine('12억 3,000만 원')).toBe(1);
    expect(numbersInLine('11억 8천 ~ 12억 5천')).toBe(1);
    expect(numbersInLine('7개 중 4개 맞아요')).toBe(1);
    expect(numbersInLine('12억 · 전세 9억')).toBe(2);
  });
  it('펼침 버튼(더보기 머리)은 버튼 글 한도에서 뺌', () => {
    const d = dom('<div data-ui="v2"><button data-copy-role="disclosure">예산 안에 들어와요 자세히</button></div>');
    expect(checkBudget(screenRoots(d)[0]!, 'mobile')).toEqual([]);
  });
  it('DS5-5(D504) 작은 글씨 링크 모양 버튼(text-link)도 뺌, 그 밖 긴 버튼은 그대로 잡음', () => {
    const ok = dom('<div data-ui="v2"><button data-copy-role="text-link">이 단지를 내 AI에게 물어보기</button></div>');
    expect(checkBudget(screenRoots(ok)[0]!, 'mobile')).toEqual([]);
    const bad = dom('<div data-ui="v2"><button>이 단지를 내 AI에게 물어보기</button></div>');
    expect(checkBudget(screenRoots(bad)[0]!, 'mobile').map((v) => v.rule)).toEqual(['button']);
  });
});
