/**
 * DS5-1 G(D462) `npm run copy:sentence` — 새 디자인 화면(V2_SCREENS)의 문장 자리가 이름꼴(필요·가능·예정·에서·하면·중)로 끝나지 않는다.
 * 동작 시험: 나쁜 끝은 실패, 제목·버튼·배지·칩·데이터 이름은 보지 않음, 예외 목록은 까닭이 있어야 함.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { screenRoots } from '../../src/copy/check';
import { SENTENCE_EXCEPTIONS, checkSentences, sentenceEndProblem } from '../../src/copy/sentence';
import { V2_SCREENS } from '../../src/copy/v2Screens';

afterEach(cleanup);
const dom = (html: string) => {
  const d = document.createElement('div');
  d.innerHTML = html;
  document.body.append(d);
  return d;
};

describe('copy:sentence — 새 디자인 화면', () => {
  it.each(V2_SCREENS.flatMap((s) => (['mobile', 'desktop'] as const).map((vp) => [s.id, vp, s] as const)))('%s %s: 이름꼴로 끝나는 문장 0', (_id, vp, s) => {
    const { container } = render(<MemoryRouter initialEntries={[s.route]}>{s.render(vp)}</MemoryRouter>);
    for (const r of screenRoots(container)) expect(checkSentences(r)).toEqual([]);
  });
});

describe('copy:sentence 동작', () => {
  it('나쁜 끝: 필요·가능·예정·에서·하면·중', () => {
    for (const t of ['살 때 구청 허가 필요', '바로 입주 가능', '공사 예정', '나머지는 자세히 보기에서', '확인을 요청하면', '단지를 찾는 중']) expect(sentenceEndProblem(t), t).toBe(true);
    for (const t of ['살 때 구청 허가를 받아야 해요', "나머지는 '자세히 보기'에서 볼 수 있어요", '확인 불가 ?', '거래 기록이 없어요 · 확인 불가 ?', '12억 3,000만 원', '지하철 대치역 362m (3호선)']) expect(sentenceEndProblem(t), t).toBe(false);
  });
  it('제목·버튼·배지·칩·이름은 보지 않음', () => {
    const d = dom(
      '<div data-ui="v2"><h2>확인을 요청하면</h2><button>보내는 중</button><span data-badge="x"><p>확인 중</p></span><span data-chip><p>가능</p></span><p><span data-role="name">강남 중</span> 단지예요</p><p data-copy="card-line">살 때 구청 허가 필요</p></div>',
    );
    expect(checkSentences(screenRoots(d)[0]!).map((p) => p.text)).toEqual(['살 때 구청 허가 필요']);
  });
  it('예외는 까닭과 함께', () => {
    for (const x of SENTENCE_EXCEPTIONS) expect(x.reason.length, x.text).toBeGreaterThan(5);
  });
});
