/**
 * DS5-1 F-1 정보 박스 한 개 — "결과만, 크게, 짧게".
 * 줄 = 항목 이름 + **결과(굵게)**, 기본 4줄(넘치면 `자세히 ⌄`), 거리 줄이 있으면 맨 아래 작은 회색 "거리는 직선거리예요" 한 번.
 * 출처는 본문에 쓰지 않고 데스크톱 = 제목 옆 ⓘ(마우스를 올리거나 포커스하면 짧은 한 줄), 모바일 = 박스 맨 아래 아주 작은 회색 한 줄.
 */
import { useId, useState, type ReactNode } from 'react';
import { plainZoning as Z } from '../../../copy/plainZoning';
import { INFO_BOX_MAX_LINES, lineText, type InfoLine } from './infoBoxes';
import './infoBox.css';

export function SourceTip({ text, desktop }: { text: string; desktop: boolean }) {
  const id = useId();
  if (!desktop) return null;
  return (
    <span className="v2d-box__src">
      <button type="button" className="v2d-box__i" aria-label={Z.sourceTip(text)} aria-describedby={id} data-testid="v2d-src-i">
        ⓘ
      </button>
      <span role="tooltip" id={id} className="v2d-box__tip" data-copy="meta" data-copy-hidden="">
        {text}
      </span>
    </span>
  );
}

export function BoxFrame({
  title,
  source,
  desktop,
  straight,
  testId,
  children,
}: {
  title: string;
  source: string | null;
  desktop: boolean;
  straight: boolean;
  testId: string;
  children: ReactNode;
}) {
  return (
    <section className="v2d-box" data-testid={testId}>
      <div className="v2d-box__head">
        <h2 className="v2d-box__title" data-copy="box-title">
          {title}
        </h2>
        {source && <SourceTip text={source} desktop={desktop} />}
      </div>
      {children}
      {straight && (
        <p className="v2d-box__foot" data-copy="meta" data-testid="v2d-straight">
          {Z.straight}
        </p>
      )}
      {source && !desktop && (
        <p className="v2d-box__foot" data-copy="meta" data-testid="v2d-src-line">
          {source}
        </p>
      )}
    </section>
  );
}

export function FactLines({ lines }: { lines: readonly InfoLine[] }) {
  const [more, setMore] = useState(false);
  const id = useId();
  const shown = more ? lines : lines.slice(0, INFO_BOX_MAX_LINES);
  return (
    <>
      <ul className="v2d-facts" id={id}>
        {shown.map((l) => (
          <li key={l.key} className="v2d-fact" data-copy="fact-line" data-key={l.key} data-none={l.value === null ? '1' : undefined}>
            {l.label && <span className="v2d-fact__label">{l.label}</span>}
            <strong className="v2d-fact__value">{lineText(l)}</strong>
          </li>
        ))}
      </ul>
      {lines.length > INFO_BOX_MAX_LINES && (
        <button type="button" className="v2d-linkbtn" aria-expanded={more} aria-controls={id} data-copy-role="disclosure" onClick={() => setMore((v) => !v)}>
          {more ? Z.close : Z.more}
          <span aria-hidden="true">{more ? ' ⌃' : ' ⌄'}</span>
        </button>
      )}
    </>
  );
}
