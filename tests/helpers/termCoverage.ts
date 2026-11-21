/**
 * P29 E 첫 등장 검사(tests/p29-term-coverage.test.tsx): 화면 본문(<main>)과 요약 패널의 글을 문서 순서로 읽어, 사전 용어(이름·다른 이름)가
 * 처음 나오는 자리가 <Term>(활성 [data-term=id]) 안인지 본다. 예외 자리(src/config/termExceptions.ts)의 글은 첫 등장으로 치지 않는다.
 */
import { findTerms } from '../../src/lib/termMatch';
import { TERM_SCAN_IGNORE, termExceptionOf } from '../../src/config/termExceptions';

export interface TermMiss {
  id: string;
  text: string;
  /** 앞뒤 글 */
  context: string;
  /** 가장 가까운 요소 경로(태그·testid) */
  where: string;
}

function pathOf(el: Element): string {
  const parts: string[] = [];
  for (let e: Element | null = el; e && parts.length < 4; e = e.parentElement) {
    const tid = e.getAttribute('data-testid');
    parts.unshift(`${e.tagName.toLowerCase()}${tid ? `[${tid}]` : ''}`);
    if (tid) break;
  }
  return parts.join(' > ');
}

export function scanTermCoverage(roots: Element[]): { misses: TermMiss[]; covered: string[]; excepted: Record<string, string[]> } {
  const seen = new Set<string>();
  const misses: TermMiss[] = [];
  const covered: string[] = [];
  const excepted: Record<string, string[]> = {};
  for (const root of roots) {
    const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const t = n.textContent ?? '';
      // P39 A-5 접혀 보이지 않는 글(hidden)은 첫 등장으로 치지 않는다(펼친 상태 검사는 섹션을 다 연 뒤 다시 잰다)
      if (!el || !t.trim() || el.closest(TERM_SCAN_IGNORE) || el.closest('[hidden]')) continue;
      const hits = findTerms(t);
      if (!hits.length) continue;
      const active = el.closest('[data-term]');
      const ex = active ? null : termExceptionOf(el);
      for (const h of hits) {
        if (seen.has(h.id)) continue;
        if (active && active.getAttribute('data-term') === h.id) {
          seen.add(h.id);
          covered.push(h.id);
        } else if (ex) {
          (excepted[ex.kind] ??= []).push(`${h.id}:${h.text}`);
        } else {
          seen.add(h.id);
          misses.push({ id: h.id, text: h.text, context: t.slice(Math.max(0, h.start - 25), h.end + 25).replace(/\s+/g, ' '), where: pathOf(el) });
        }
      }
    }
  }
  return { misses, covered, excepted };
}

/** 검사 범위: 화면 본문(main)과 요약 패널(summary-items를 품은 aside) */
export function coverageRoots(doc: Document = document): Element[] {
  const out: Element[] = [];
  for (const m of doc.querySelectorAll('main')) out.push(m);
  const sum = doc.querySelector('[data-testid="summary-items"]')?.closest('aside');
  if (sum) out.push(sum);
  return out;
}
