/**
 * DS1 MoreRow — Figma Disclosure Row. 닫힘 = 상태 + 결론 한 줄 + "자세히 ⌄", 열림 = 개조식(최대 3줄·줄마다 25자 이하).
 * 전문 용어는 열린 더보기 안(data-more="body")에서만 쓸 수 있다(copy:plain). 한도를 넘으면 개발 모드에서 콘솔 경고(시험은 moreBulletProblems로 실패).
 */
import { useId, useState } from 'react';
import { plain } from '../copy/plain';
import { moreBulletProblems } from './moreRules';
import { STATUS_MARK, type StatusKind } from './tokens';
import './tokens.css';
import './MoreRow.css';

export interface MoreRowProps {
  status: StatusKind;
  /** 결론 한 줄 */
  title: string;
  bullets: string[];
  defaultOpen?: boolean;
}

const STATUS_LABEL: Record<StatusKind, string> = { ok: '맞아요', unknown: '확인 불가', no: '안 맞아요' };

export default function MoreRow({ status, title, bullets, defaultOpen = false }: MoreRowProps) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  if (import.meta.env.DEV) {
    const p = moreBulletProblems(bullets);
    if (p.length) console.warn(`[MoreRow] 개조식 한도: ${p.join(' · ')}`);
  }
  return (
    <div className={`pb-more${open ? ' pb-more--open' : ''}`} data-pb="more-row">
      <button type="button" className="pb-more__head" aria-expanded={open} aria-controls={bodyId} data-copy-role="disclosure" onClick={() => setOpen((v) => !v)}>
        <span className={`pb-more__mark pb-more__mark--${status}`} aria-hidden="true">
          {STATUS_MARK[status]}
        </span>
        <span className="pb-sr">{STATUS_LABEL[status]}: </span>
        <span className="pb-more__title" data-copy="card-line">
          {title}
        </span>
        <span className="pb-more__toggle">
          {open ? plain.common.close : plain.common.more}
          <span aria-hidden="true">{open ? ' ⌃' : ' ⌄'}</span>
        </span>
      </button>
      <div id={bodyId} className="pb-more__body" data-more="body" hidden={!open}>
        {open && (
          <ul>
            {bullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
