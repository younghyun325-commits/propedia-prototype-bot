/**
 * P29 D 용어 사전 화면(/glossary, 공개, 지연 로드). 사이드바 아래 '용어 사전' 링크.
 * - 맨 위 "이 화면에서 하는 일" 한 줄 + 검색(이름·다른 이름·한 줄 설명).
 * - 분류 탭 5개(돈·대출 / 집과 거래 / 규제 / 도시계획 / 지도): P28.2 탭 줄 규칙(nowrap·가려진 쪽만 흐린 가장자리·←/→·Home/End).
 * - 분류 안은 가나다순(화면에 적음). 항목마다 이름·다른 이름·한 줄 설명·자세히·예시·나에게 왜 중요한가·관련 용어·출처·검토 상태.
 * - 주소 #id로 그 항목의 분류를 열고 그 항목으로 이동한다.
 * 내용은 src/config/glossaryTerms.ts·glossaryDetails.ts 한 곳.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { GLOSSARY_CATEGORIES, GLOSSARY_CATEGORY_LABEL, type GlossaryCategory } from '../config/glossary';
import { GLOSSARY_INDEX } from '../config/glossaryTerms';
import { GLOSSARY_DETAILS } from '../config/glossaryDetails';
import { TAB_FADE_PX, fadeEdges, fadeMask } from '../features/map/panel/tabFade';
import { GLOSSARY_DRAFT_LABEL, GLOSSARY_REVIEWED_LABEL, GLOSSARY_SORT_NOTE, GLOSSARY_TITLE, GLOSSARY_WHAT, TERM_WHY_LABEL } from '../lib/termCopy';

const collator = new Intl.Collator('ko');
const byKo = (a: { term: string }, b: { term: string }) => collator.compare(a.term, b.term);

function useEdgeFade() {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = () => {
      const next = fadeEdges(el);
      setEdge((v) => (v.left === next.left && v.right === next.right ? v : next));
    };
    on();
    el.addEventListener('scroll', on, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(on);
    if (ro) {
      ro.observe(el);
      for (const c of Array.from(el.children)) ro.observe(c);
    }
    return () => {
      el.removeEventListener('scroll', on);
      ro?.disconnect();
    };
  }, []);
  const mask = fadeMask(edge);
  const style: CSSProperties = { scrollPaddingInline: `${TAB_FADE_PX}px`, ...(mask ? { maskImage: mask, WebkitMaskImage: mask } : {}) };
  return { ref, edge, style };
}

export default function GlossaryPage() {
  const { hash } = useLocation();
  const hashId = decodeURIComponent(hash.replace(/^#/, ''));
  const hashEntry = GLOSSARY_INDEX.find((e) => e.id === hashId);
  const [tab, setTab] = useState<GlossaryCategory>(hashEntry?.category ?? 'money');
  const [q, setQ] = useState('');
  // 주소 #id가 바뀌면 그 항목의 분류를 열고 검색을 비운다(렌더 중 파생 상태 갱신, 효과에서 setState하지 않음)
  const [seenHash, setSeenHash] = useState(hash);
  if (hash !== seenHash) {
    setSeenHash(hash);
    if (hashEntry) {
      setTab(hashEntry.category);
      setQ('');
    }
  }
  const { ref: tabsRef, edge, style: fadeStyle } = useEdgeFade();
  const nameOf = useMemo(() => new Map(GLOSSARY_INDEX.map((e) => [e.id, e.term])), []);

  useEffect(() => {
    if (!hashEntry) return;
    const t = setTimeout(() => {
      const el = document.getElementById(hashEntry.id);
      if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'start' });
      el?.focus();
    }, 0);
    return () => clearTimeout(t);
  }, [hashEntry]);

  useEffect(() => {
    const el = document.getElementById(`glossary-tab-${tab}`);
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [tab]);

  const query = q.trim();
  const list = useMemo(() => {
    if (query) {
      const n = query.toLowerCase();
      return GLOSSARY_INDEX.filter((e) => [e.term, ...(e.aka ?? []), e.short].some((s) => s.toLowerCase().includes(n))).slice().sort(byKo);
    }
    return GLOSSARY_INDEX.filter((e) => e.category === tab).slice().sort(byKo);
  }, [query, tab]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = GLOSSARY_CATEGORIES.indexOf(tab);
    const n = GLOSSARY_CATEGORIES.length;
    const next =
      e.key === 'ArrowRight' ? GLOSSARY_CATEGORIES[(i + 1) % n] : e.key === 'ArrowLeft' ? GLOSSARY_CATEGORIES[(i - 1 + n) % n] : e.key === 'Home' ? GLOSSARY_CATEGORIES[0] : e.key === 'End' ? GLOSSARY_CATEGORIES[n - 1] : undefined;
    if (!next) return;
    e.preventDefault();
    setTab(next);
    document.getElementById(`glossary-tab-${next}`)?.focus();
  };

  return (
    <div className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
        <Link to="/analyze/conditions" className="text-sm text-primary-ink underline">
          분석 화면으로 돌아가기
        </Link>
        <h1 className="mt-4 text-title">{GLOSSARY_TITLE}</h1>
        <p className="mt-2 text-sm text-ink-sub" data-testid="glossary-what">
          {GLOSSARY_WHAT}
        </p>
        <label className="mt-4 block text-sm">
          <span className="font-semibold">용어 찾기</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="예: LTV, 전세, 필지"
            className="mt-1 block w-full rounded-control border border-border bg-white px-3 py-2 text-base"
            data-testid="glossary-search"
          />
        </label>
        {!query && (
          <div
            ref={tabsRef}
            role="tablist"
            aria-label="용어 분류"
            data-testid="glossary-tablist"
            data-fade-left={edge.left ? 'on' : 'off'}
            data-fade-right={edge.right ? 'on' : 'off'}
            onKeyDown={onKeyDown}
            className="no-scrollbar mt-5 flex gap-0.5 overflow-x-auto border-b border-border"
            style={fadeStyle}
          >
            {GLOSSARY_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                id={`glossary-tab-${c}`}
                aria-selected={tab === c}
                aria-controls="glossary-tabpanel"
                tabIndex={tab === c ? 0 : -1}
                onClick={() => setTab(c)}
                className={`shrink-0 whitespace-nowrap rounded-t-lg px-3 pb-2 pt-1.5 text-sm ${tab === c ? 'border-b-2 border-primary font-semibold text-ink' : 'text-ink-muted'}`}
              >
                {GLOSSARY_CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
        )}
        <div id="glossary-tabpanel" role={query ? undefined : 'tabpanel'} aria-labelledby={query ? undefined : `glossary-tab-${tab}`} className="mt-4">
          <p className="text-xs text-ink-muted" data-testid="glossary-sort">
            {query ? `찾은 용어 ${list.length}개 · ${GLOSSARY_SORT_NOTE}` : GLOSSARY_SORT_NOTE}
          </p>
          <ul className="mt-2 space-y-3">
            {list.map((e) => {
              const d = GLOSSARY_DETAILS[e.id] ?? {};
              return (
                <li key={e.id} id={e.id} tabIndex={-1} className="scroll-mt-4 rounded-card border border-border bg-white p-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary" data-testid="glossary-entry" data-entry-id={e.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-lg font-semibold">{e.term}</h2>
                    <span className={`text-xs ${e.review === 'draft' ? 'text-ink-muted' : 'text-emerald-700'}`} data-testid="glossary-review">
                      {e.review === 'draft' ? GLOSSARY_DRAFT_LABEL : GLOSSARY_REVIEWED_LABEL}
                    </span>
                  </div>
                  {query && <p className="text-xs text-ink-muted">{GLOSSARY_CATEGORY_LABEL[e.category]}</p>}
                  {e.aka && e.aka.length > 0 && <p className="mt-0.5 text-xs text-ink-muted">같은 말: {e.aka.join(', ')}</p>}
                  <p className="mt-2 text-base">{e.short}</p>
                  {d.long && <p className="mt-2 text-ink-sub">{d.long}</p>}
                  {d.example && <p className="mt-2 text-ink-sub">{d.example}</p>}
                  {d.whyItMatters && (
                    <p className="mt-2">
                      <span className="font-semibold">{TERM_WHY_LABEL} </span>
                      {d.whyItMatters}
                    </p>
                  )}
                  {d.related && d.related.length > 0 && (
                    <p className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-xs">
                      <span className="text-ink-muted">관련 용어</span>
                      {d.related.map((r) => (
                        <a key={r} href={`#${r}`} className="text-primary-ink underline">
                          {nameOf.get(r) ?? r}
                        </a>
                      ))}
                    </p>
                  )}
                  {d.sourceUrl && (
                    <p className="mt-1 text-xs">
                      <span className="text-ink-muted">근거 </span>
                      <a href={d.sourceUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="break-all text-primary-ink underline">
                        국가법령정보센터 원문
                      </a>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          {list.length === 0 && <p className="mt-4 text-sm text-ink-muted">찾는 용어가 없어요. 다른 말로 찾아보세요.</p>}
        </div>
      </main>
    </div>
  );
}
