/**
 * DS1 ComplexCard — Figma Card/Complex Compact. 가격이 없으면 "가격 확인 불가 ?"(회색).
 * 점수·순위·추천을 보이지 않는다(match는 조건과 맞는지 한 줄뿐). 글 줄은 data-copy="card-line"(copy:budget 22자·숫자 하나).
 */
import type { ReactNode } from 'react';
import { plain } from '../copy/plain';
import StatusBadge from './StatusBadge';
import type { StatusKind } from './tokens';
import './tokens.css';
import './ComplexCard.css';

export interface ComplexCardProps {
  /** 표시용 가격 글(예 "매매 17억~19억"). null이면 확인 불가 */
  price: string | null;
  name: string;
  match: { kind: StatusKind; label: string };
  tags?: string[];
  /** 썸네일 그림 주소(없으면 빈 자리) */
  thumb?: string | null;
  /** 오른쪽 위 작은 버튼 자리(예 담기) */
  action?: ReactNode;
}

export default function ComplexCard({ price, name, match, tags = [], thumb, action }: ComplexCardProps) {
  return (
    <article className="pb-cx" data-pb="complex-card">
      <div className="pb-cx__thumb" aria-hidden="true">
        {thumb ? <img src={thumb} alt="" width={56} height={56} loading="lazy" decoding="async" /> : null}
      </div>
      <div className="pb-cx__main">
        {price ? (
          <p className="pb-cx__price" data-copy="card-line">
            {price}
          </p>
        ) : (
          <p className="pb-cx__price pb-cx__price--none" data-copy="card-line">
            {plain.common.priceUnknown}
          </p>
        )}
        <p className="pb-cx__name" data-copy="card-line" data-role="name">
          {name}
        </p>
        {tags.length > 0 && (
          <ul className="pb-cx__tags" aria-label="특징">
            {tags.map((t) => (
              <li key={t} data-badge="tag">
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="pb-cx__side">
        <StatusBadge kind={match.kind} withMark>
          {match.label}
        </StatusBadge>
        {action}
      </div>
    </article>
  );
}
