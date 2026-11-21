/**
 * P38 G-1 글자 예산 측정 도구. review:screens(헤드리스 Chrome, CDP Runtime.evaluate)와 테스트(jsdom)가 같은 측정 코드를 쓴다.
 * 측정 코드는 문자열(MEASURE_SOURCE) 하나 — 번들러·tsx가 함수를 바꿔(도우미 함수 삽입) 브라우저에서 깨지지 않게 글자 그대로 넘긴다.
 *
 * 규칙(DECISIONS D49, src/config/textBudget.ts):
 *  - 영역 = [data-text-budget="<이름>"]. 기본 상태(펼치지 않음)에서 실제로 보이는 글자만 센다.
 *  - 빼는 것: hidden 속성·aria-hidden="true"·display:none·visibility:hidden 안의 글자, 1×1 이하로 잘린 읽기 프로그램 전용 글(sr-only), 공백.
 *  - 제목 한도는 [data-role="title"], 요약 한도는 [data-role="summary"]. 데이터 이름 [data-role="name"]은 제목 글자에서 뺀다.
 *  - 항목 수 = 보이는 [data-budget-item] 수.
 * P37 사업 카드 150자는 같은 규칙(공백 제외, 보이는 글자)으로 쟀다 — 이 도구로 다시 재서 비교한다(docs/review/TEXT_BUDGET_P38.md).
 */
import { TEXT_BUDGET, TEXT_BUDGET_AREA_MAX, type TextBudgetArea } from '../../src/config/textBudget';

export interface AreaMeasure {
  area: string;
  /** 공백 제외 보이는 글자 수(이름 포함) */
  chars: number;
  /** 그중 데이터 이름 글자 */
  nameChars: number;
  items: number;
  titles: { text: string; chars: number }[];
  summaries: { text: string; chars: number }[];
}

/**
 * 브라우저·jsdom에서 그대로 실행하는 측정 함수 원문. (document) => AreaMeasure[]
 * 같은 영역 이름이 여러 개면 각각 따로 잰다.
 */
export const MEASURE_SOURCE = String.raw`(function (doc) {
  var win = doc.defaultView;
  function hiddenEl(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      if (e.hasAttribute('hidden')) return true;
      if (e.getAttribute('aria-hidden') === 'true') return true;
      var cs = win.getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return true;
      if (cs.position === 'absolute' && cs.overflow === 'hidden' && parseFloat(cs.width) <= 1 && parseFloat(cs.height) <= 1) return true;
      if (e.classList && e.classList.contains('sr-only')) return true;
    }
    return false;
  }
  function count(s) { return s.replace(/\s+/g, '').length; }
  function visibleText(root, skipNames) {
    var out = '';
    var walker = doc.createTreeWalker(root, 4);
    var n;
    while ((n = walker.nextNode())) {
      var p = n.parentElement;
      if (!p || hiddenEl(p)) continue;
      if (skipNames && p.closest('[data-role="name"]')) continue;
      out += n.nodeValue;
    }
    return out;
  }
  var areas = doc.querySelectorAll('[data-text-budget]');
  var res = [];
  for (var i = 0; i < areas.length; i++) {
    var a = areas[i];
    if (hiddenEl(a)) continue;
    var all = visibleText(a, false);
    var noName = visibleText(a, true);
    var titles = [], summaries = [], items = 0;
    a.querySelectorAll('[data-role="title"]').forEach(function (t) { if (!hiddenEl(t)) { var x = visibleText(t, true); titles.push({ text: x.trim(), chars: count(x) }); } });
    a.querySelectorAll('[data-role="summary"]').forEach(function (t) { if (!hiddenEl(t)) { var x = visibleText(t, true); summaries.push({ text: x.trim(), chars: count(x) }); } });
    a.querySelectorAll('[data-budget-item]').forEach(function (t) { if (!hiddenEl(t)) items++; });
    res.push({ area: a.getAttribute('data-text-budget'), chars: count(all), nameChars: count(all) - count(noName), items: items, titles: titles, summaries: summaries });
  }
  return res;
})`;

/** 측정 실행(테스트·Node에서 jsdom 문서를 넘김). 브라우저에서는 `${MEASURE_SOURCE}(document)`를 evaluate */
export function measureTextBudget(doc: Document): AreaMeasure[] {
  const fn = new Function(`return ${MEASURE_SOURCE}`)() as (d: Document) => AreaMeasure[];
  return fn(doc);
}

export interface BudgetProblem {
  area: string;
  kind: 'total' | 'title' | 'summary' | 'items';
  detail: string;
}

/** 합계에 넣는 글자 = 보이는 글자 − 데이터 이름(이름은 한 줄 말줄임이라 화면에 보이는 양이 폭에 따라 달라 합계에서도 뺀다, D49) */
export const netChars = (r: Pick<AreaMeasure, 'chars' | 'nameChars'>): number => r.chars - r.nameChars;

/** 순수: 측정값을 예산(src/config/textBudget.ts)과 비교한다 */
export function budgetProblems(rows: readonly AreaMeasure[]): BudgetProblem[] {
  const out: BudgetProblem[] = [];
  for (const r of rows) {
    const max = TEXT_BUDGET_AREA_MAX[r.area as TextBudgetArea];
    const net = netChars(r);
    if (max !== undefined && max !== null && net > max) out.push({ area: r.area, kind: 'total', detail: `${net}자(이름 ${r.nameChars}자 제외) > ${max}자` });
    for (const t of r.titles)
      if (t.chars > TEXT_BUDGET.titleMax) out.push({ area: r.area, kind: 'title', detail: `"${t.text}" ${t.chars}자 > ${TEXT_BUDGET.titleMax}자` });
    for (const s of r.summaries)
      if (s.chars > TEXT_BUDGET.summaryMax) out.push({ area: r.area, kind: 'summary', detail: `"${s.text}" ${s.chars}자 > ${TEXT_BUDGET.summaryMax}자` });
    if (r.items > TEXT_BUDGET.itemsMax) out.push({ area: r.area, kind: 'items', detail: `${r.items}항목 > ${TEXT_BUDGET.itemsMax}항목` });
  }
  return out;
}
