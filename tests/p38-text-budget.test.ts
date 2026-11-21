// @vitest-environment jsdom
/**
 * P38 G-1 글자 예산 측정 도구: 숨김·접힘·aria-hidden·sr-only·공백은 빼고, 데이터 이름은 제목 한도에서 뺀다. 예산 숫자는 src/config/textBudget.ts 한 곳.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { budgetProblems, measureTextBudget, MEASURE_SOURCE } from '../scripts/review/text-budget';
import { TEXT_BUDGET, TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';

function doc(html: string): Document {
  document.body.innerHTML = html;
  return document;
}

describe('P38 G-1 측정', () => {
  it('보이는 글자만(공백 제외), hidden·aria-hidden·display:none·visibility:hidden·sr-only 제외', () => {
    const [m] = measureTextBudget(
      doc(`<div data-text-budget="inspector">
        <p>가 나 다</p>
        <p hidden>숨김글자</p>
        <p aria-hidden="true">장식</p>
        <p style="display:none">없음</p>
        <p style="visibility:hidden">안보임</p>
        <span class="sr-only">읽기전용</span>
        <section><div hidden><p>접힌본문</p></div></section>
      </div>`),
    );
    expect(m!.area).toBe('inspector');
    expect(m!.chars).toBe(3);
  });
  it('제목·요약 한도: 데이터 이름은 제목 글자에서 뺀다, 항목 수는 보이는 data-budget-item', () => {
    const [m] = measureTextBudget(
      doc(`<div data-text-budget="left-panel">
        <p data-role="title"><span data-role="name">아주아주긴단지이름아파트입니다</span> 카드</p>
        <p data-role="summary">요약 한 줄</p>
        <ul><li data-budget-item>1</li><li data-budget-item>2</li><li data-budget-item hidden>3</li></ul>
      </div>`),
    );
    expect(m!.titles).toEqual([{ text: '카드', chars: 2 }]);
    expect(m!.summaries).toEqual([{ text: '요약 한 줄', chars: 4 }]);
    expect(m!.items).toBe(2);
    expect(m!.nameChars).toBe('아주아주긴단지이름아파트입니다'.length);
  });
  it('예산 비교: 합계(이름 뺀 글자)·제목·요약·항목 수', () => {
    const p = budgetProblems([
      { area: 'inspector-empty', chars: 50, nameChars: 0, items: 0, titles: [{ text: '열세글자가넘는제목입니다요', chars: 13 }], summaries: [], },
      { area: 'left-panel', chars: 400, nameChars: 200, items: 8, titles: [], summaries: [{ text: 'x', chars: 29 }] },
    ]);
    expect(p.map((x) => [x.area, x.kind])).toEqual([
      ['inspector-empty', 'total'],
      ['inspector-empty', 'title'],
      ['left-panel', 'summary'],
      ['left-panel', 'items'],
    ]);
  });
  it('측정 코드는 문자열 하나(브라우저·jsdom 공용, import 없음)', () => {
    expect(MEASURE_SOURCE.startsWith('(function (doc)')).toBe(true);
    expect(MEASURE_SOURCE).not.toMatch(/\bimport\b|\brequire\(/);
  });
});

describe('P38 G-1 예산 상수는 한 곳', () => {
  it('V3 값', () => {
    expect(TEXT_BUDGET).toEqual({ titleMax: 12, summaryMax: 28, itemsMax: 7 });
    expect(TEXT_BUDGET_AREA_MAX).toMatchObject({ 'left-panel': 250, inspector: 160, 'inspector-empty': 40, 'top-regulation': 20 });
  });
  it('측정 도구·화면 코드는 숫자를 다시 쓰지 않고 상수를 읽는다', () => {
    const tool = fs.readFileSync(path.join(process.cwd(), 'scripts', 'review', 'text-budget.ts'), 'utf8');
    expect(tool).toMatch(/from '\.\.\/\.\.\/src\/config\/textBudget'/);
    expect(tool).not.toMatch(/>\s*(12|28|160|250)\b/);
    for (const f of ['src/features/map/panel/DashProjectsTab.tsx', 'src/pages/analyze/S13MapPage.tsx']) {
      const src = fs.readFileSync(path.join(process.cwd(), ...f.split('/')), 'utf8');
      expect(src, f).toMatch(/TEXT_BUDGET\./);
    }
  });
});
