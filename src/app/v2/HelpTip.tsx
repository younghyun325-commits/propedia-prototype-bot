/**
 * DS10 S11(D540) 도움말 "?" 단추 — 처음 보이는 글은 "?" 하나, 누르면 질문 글 + 개조식(더보기 내용이라 글 검사 data-more="body").
 * 새 화면 여러 곳(질문·가져오기·목록)이 쓰도록 따로 둔다(목록 묶음이 다른 화면 CSS를 받지 않게).
 */
import { useId, useState } from 'react';
import './helpTip.css';

export function HelpTip({ title, bullets, testId, inline = false }: { title: string; bullets: readonly string[]; testId?: string; inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`v2-help${inline ? ' v2-help--inline' : ''}`} data-testid={testId}>
      <button type="button" className="v2-help__btn" aria-expanded={open} aria-controls={id} aria-label={title} data-copy-ignore="" onClick={() => setOpen((v) => !v)}>
        ?
      </button>
      <div id={id} className="v2-help__body" data-more="body" hidden={!open}>
        {open && (
          <>
            <p className="v2-help__title">{title}</p>
            <ul>
              {bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
