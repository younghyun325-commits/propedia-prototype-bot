/**
 * DS12-B B1(D589) 5개씩 페이지 단추 `‹ 1 2 3 … 19 ›` — 지금 페이지는 굵게(aria-current), 단추 44px. 1페이지뿐이면 그리지 않음.
 * 목록 세 묶음·동별·개발 계획이 같이 쓴다. 순서 규칙은 pageRules.ts.
 */
import { plainGroups as G } from '../../../copy/plainGroups';
import { pageCount, pageWindow, PAGE_SIZE } from './pageRules';

export default function Pager({ count, page, onPage, testId }: { count: number; page: number; onPage: (p: number) => void; testId: string }) {
  const total = pageCount(count, PAGE_SIZE);
  if (total <= 1) return null;
  const cur = Math.min(Math.max(page, 1), total);
  return (
    <nav className="v2l-pager" aria-label={G.pagerLabel} data-testid={testId}>
      <button type="button" className="v2l-pager__b" aria-label={G.prev} disabled={cur === 1} onClick={() => onPage(cur - 1)} data-testid={`${testId}-prev`}>
        ‹
      </button>
      {pageWindow(total, cur).map((p, i) =>
        p === '…' ? (
          <span key={`gap${i}`} className="v2l-pager__gap" aria-hidden="true">
            …
          </span>
        ) : (
          <button key={p} type="button" className="v2l-pager__b" aria-label={G.page(p)} aria-current={p === cur ? 'page' : undefined} onClick={() => onPage(p)} data-testid={`${testId}-p${p}`}>
            {p}
          </button>
        ),
      )}
      <button type="button" className="v2l-pager__b" aria-label={G.next} disabled={cur === total} onClick={() => onPage(cur + 1)} data-testid={`${testId}-next`}>
        ›
      </button>
    </nav>
  );
}
