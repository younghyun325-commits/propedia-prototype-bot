/**
 * 펼치면 지연 묶음을 그리는 줄(가격 흐름·전세·월세·평수별 정보·근처 중개사무소 공용 — ListDetail·DetailLower가 같이 씀).
 * DS10 S12(D549) "섹션 맨 위로"(옛 P48 D133): 펼치면 그 박스가 상세 스크롤 영역 맨 위에 오게 옮긴다(자리를 바꾸지 않고 스크롤만 —
 * 박스 순서는 detailSections.ts 그대로). 움직임 줄이기면 바로, 포커스는 누른 단추 그대로.
 */
import { Suspense, useId, useRef, useState, type ReactNode } from 'react';
import { plainDetail as D } from '../../../copy/plainDetail';

/** 순수: 펼친 단추에서 맨 위로 올릴 박스(섹션·정보 박스) */
export function boxOf(el: Element | null): Element | null {
  return el?.closest('[data-testid^="v2d-box-"], section, .v2d-box') ?? null;
}

export default function Disclosure({ label, testId, loading, children }: { label: string; testId: string; loading: string; children: () => ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (!next) return;
    const box = boxOf(btn.current);
    if (!box || typeof (box as HTMLElement).scrollIntoView !== 'function') return;
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => (box as HTMLElement).scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }));
  };
  return (
    <>
      <button ref={btn} type="button" className="v2d-linkbtn" aria-expanded={open} aria-controls={id} data-copy-role="disclosure" onClick={toggle} data-testid={testId}>
        {open ? D.fold : label}
        <span aria-hidden="true">{open ? ' ⌃' : ' ⌄'}</span>
      </button>
      <div id={id} data-more="body" hidden={!open}>
        {open && <Suspense fallback={<p className="v2d-note" data-copy="meta">{loading}</p>}>{children()}</Suspense>}
      </div>
    </>
  );
}
