/** 펼치면 지연 묶음을 그리는 줄(가격 흐름·전세·월세·평수별 정보·근처 중개사무소 공용 — ListDetail·DetailLower가 같이 씀) */
import { Suspense, useId, useState, type ReactNode } from 'react';
import { plainDetail as D } from '../../../copy/plainDetail';

export default function Disclosure({ label, testId, loading, children }: { label: string; testId: string; loading: string; children: () => ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button type="button" className="v2d-linkbtn" aria-expanded={open} aria-controls={id} data-copy-role="disclosure" onClick={() => setOpen((v) => !v)} data-testid={testId}>
        {open ? D.fold : label}
        <span aria-hidden="true">{open ? ' ⌃' : ' ⌄'}</span>
      </button>
      <div id={id} data-more="body" hidden={!open}>
        {open && <Suspense fallback={<p className="v2d-note" data-copy="meta">{loading}</p>}>{children()}</Suspense>}
      </div>
    </>
  );
}
