/**
 * DS5-1 A·B 리스트·찜·고른 카드 공용 카드(D448·D449) — 단지 이름 → 큰 글씨 최근 실거래가 → 작은 글씨 보조 줄 → 추정 시세(있을 때만) → 태그.
 * 오른쪽 위 "4/7" 배지 + 칸 막대(맞은 칸만 채움). 막대에 마우스를 올리면 맞은·안 맞은 조건을 한 줄씩(title), 누르면 카드 선택 → 고른 카드의 조건 목록.
 * 점수·순위 말 없음(표기는 formatMatch 한 곳 — H-79). 공용 ui/ComplexCard는 그대로 둔다(홈·옛 화면이 씀).
 */
import { plain } from '../../../copy/plain';
import { plainList as L } from '../../../copy/plainList';
import type { MatchView } from './listV2Model';
import { PRICE_COPY, type PriceView } from './priceView';
import './priceCard.css';

export function MatchMeter({ m, detail }: { m: MatchView; detail?: string }) {
  if (!m.badge) return null;
  return (
    <div className="v2mm" data-tone={m.tone} data-testid="v2-match" title={detail ? `${m.text}\n${detail}` : m.text}>
      <span className="v2mm__badge" data-badge="match" aria-hidden="true">
        {m.badge}
      </span>
      <span className="v2mm__bar" role="img" aria-label={m.text} data-testid="v2-match-bar">
        {m.cells.map((on, i) => (
          <i key={i} data-on={on ? '1' : undefined} />
        ))}
      </span>
    </div>
  );
}

export interface PriceCardProps {
  name: string;
  price: PriceView;
  match: MatchView | null;
  /** 막대 위 마우스를 올렸을 때 조건 줄(맞음 ✓ · 안 맞음 ✕ · 모름 ?) */
  matchDetail?: string;
  tags?: string[];
}

export default function PriceCard({ name, price, match, matchDetail, tags = [] }: PriceCardProps) {
  return (
    <article className="v2pc" data-pb="price-card">
      <div className="v2pc__main">
        {/* 단지 이름은 자료 이름(숫자가 든 이름 — "래미안삼성1차103단지")이라 카드 줄 글 검사에서 뺀다 */}
        <p className="v2pc__name" data-role="name">
          {name}
        </p>
        {price.main ? (
          <p className="v2pc__price" data-copy="card-line" data-testid="v2-price-main">
            {price.main}
          </p>
        ) : (
          <p className="v2pc__price v2pc__price--none" data-copy="card-line" data-testid="v2-price-none">
            {PRICE_COPY.none} · {plain.common.unknown} ?
          </p>
        )}
        {price.meta && (
          <p className="v2pc__meta" data-copy="meta">
            {price.meta}
          </p>
        )}
        {price.estimate && (
          <p className="v2pc__est" data-copy="card-line" data-testid="v2-price-est">
            {price.estimate}{' '}
            <span className="v2pc__estbadge" data-badge="tag">
              {PRICE_COPY.estimateBadge}
            </span>
          </p>
        )}
        {tags.length > 0 && (
          <ul className="v2pc__tags" aria-label={L.tagsLabel}>
            {tags.map((t) => (
              <li key={t} data-badge="tag">
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
      {match && <MatchMeter m={match} detail={matchDetail} />}
    </article>
  );
}
