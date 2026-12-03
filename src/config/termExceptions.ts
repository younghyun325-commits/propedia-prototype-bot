/**
 * P29 E-3 첫 등장 규칙(<Term>)의 예외 — 이 파일 한 곳에만, 이유와 함께. 허용하는 예외는 네 가지뿐이다.
 *  1. proper-noun  고유명사 안의 낱말(예: 은행 상품 이름 안의 '신용대출')
 *  2. pressable    버튼·탭 이름 자체(누르는 요소 안에 ? 버튼을 또 넣지 않기 위해)
 *  3. chart-axis   차트 축 글
 *  4. legal-quote  법정 문구·고시 원문을 그대로 인용한 곳
 * 예외 자리의 글은 "첫 등장"으로 치지 않는다(그 뒤 예외가 아닌 자리의 첫 등장이 <Term>이어야 한다). tests/p29-term-coverage.test.tsx가 쓴다.
 * 검사 범위는 화면 본문(<main>)과 요약 패널이다. 앱 껍데기(사이드바·상단 바)는 모든 화면에 같은 글이라 범위 밖.
 */
export type TermExceptionKind = 'proper-noun' | 'pressable' | 'chart-axis' | 'legal-quote';

export interface TermException {
  kind: TermExceptionKind;
  /** 이 선택자 안의 글(가장 가까운 조상 기준) */
  selector: string;
  reason: string;
}

export const TERM_EXCEPTIONS: readonly TermException[] = [
  {
    kind: 'pressable',
    selector: 'button, a, summary, select, option, [role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="option"], [role="link"]',
    reason: '누르는 요소(버튼·링크·탭·선택지·접기 제목) 안에 ? 버튼을 또 넣으면 버튼 안 버튼이 된다',
  },
  {
    kind: 'pressable',
    // 체크박스·라디오를 품은 이름표(label)는 누르면 그 선택지가 바뀌는 한 덩어리라 버튼과 같이 본다(isPressableLabel)
    selector: 'label:has(input[type="checkbox"]), label:has(input[type="radio"])',
    reason: '체크박스·라디오와 한 덩어리로 눌리는 이름표(선택지 이름 자체)',
  },
  {
    kind: 'chart-axis',
    selector: 'svg text, svg title, [data-chart-axis]',
    reason: '차트 축 글·막대 설명(svg 안 글)·차트 범례(좁은 축 자리와 그림 안에는 ? 버튼을 두지 않는다)',
  },
  { kind: 'legal-quote', selector: '[data-quote]', reason: '고시·법정 문구 원문 그대로 인용(원문에 표시를 덧붙이지 않는다)' },
  {
    kind: 'proper-noun',
    selector: '[data-proper-noun]',
    reason: '상품명·단지명·사무소명·고시 제목처럼 원자료 이름 안의 낱말(예: "○○ 신용대출" 상품 이름)',
  },
];

/** 검사에서 아예 보지 않는 자리(보이지 않는 글·쉬운 설명 자신) */
export const TERM_SCAN_IGNORE = '[hidden], [aria-hidden="true"], .sr-only, script, style, [data-term-inline], [data-term-anchor], [role="dialog"]';

/** 글 조각(요소)이 어떤 예외 자리 안에 있는지. 없으면 null. jsdom의 :has 지원과 상관없이 체크박스·라디오 이름표를 직접 본다 */
export function termExceptionOf(el: Element): TermException | null {
  for (const ex of TERM_EXCEPTIONS) {
    if (ex.selector.includes(':has(')) {
      const lab = el.closest('label');
      if (lab && lab.querySelector('input[type="checkbox"], input[type="radio"]')) return ex;
      continue;
    }
    if (el.closest(ex.selector)) return ex;
  }
  return null;
}
