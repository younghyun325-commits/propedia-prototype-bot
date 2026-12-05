/**
 * DS5-1 A·B 리스트·찜·고른 카드 공용 카드(D448·D449) — 단지 이름 → 큰 글씨 최근 실거래가 → 작은 글씨 보조 줄 → 추정 시세(있을 때만) → 태그.
 * 오른쪽 위 "4/7" 배지 + 칸 막대(맞은 칸만 채움). 막대에 마우스를 올리면 맞은·안 맞은 조건을 한 줄씩(title), 누르면 카드 선택 → 고른 카드의 조건 목록.
 * 점수·순위 말 없음(표기는 formatMatch 한 곳 — H-79). 공용 ui/ComplexCard는 그대로 둔다(홈·옛 화면이 씀).
 */
import { plain } from '../../../copy/plain';
import { plainList as L } from '../../../copy/plainList';
import type { MatchView } from './listV2Model';
import { PRICE_COPY, type PriceView } from './priceView';
import { FIT_HEX, FIT_LABEL } from './fitMapModel';
import type { ListupColor } from '../../../engine/listup/color';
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
  /** DS5-4 C 이 단지의 정비사업 배지 글("재건축 조합 설립") — 근처 사업은 카드에 넣지 않음 */
  badge?: string | null;
  /** DS9 R1 신호등 색 점(지도와 같은 함수 toFitColor) — 없으면 점 없음 */
  color?: ListupColor | null;
  /** DS10 S2 목록 카드 세 줄(● 이름 n/m · 최근 실거래가 · 면적·거래 달 작은 회색) — 추정 시세·태그·배지·칸 막대는 그리지 않음 */
  compact?: boolean;
  /** DS12-B(D590) 평수 글("25~34평"·"전용 25평"·"평수 확인 불가 ?") — n/m 바로 아래 오른쪽(rowPyeongText) */
  area?: string;
  /** DS14-C(D638) 그 평형대에 최근 3개월 거래가 없을 때 추정가 글("25억대") — 있으면 가격 자리에 회색 "추정" 배지와 함께(판정은 그대로) */
  est?: string | null;
}

/** DS14-C 추정가 줄(회색 "추정" 배지 + 글) */
const EstPrice = ({ text }: { text: string }) => (
  <p className="v2pc__price v2pc__price--est" data-copy="card-line" data-testid="v2-price-est-recent">
    <span className="v2pc__estb" data-badge="est">
      추정
    </span>{' '}
    {text}
  </p>
);

/** DS12-B(D590) 평수(n/m 아래 오른쪽 13px 진한 회색 — 자료 글이라 글 검사 밖) */
const Area = ({ text }: { text?: string }) =>
  text ? (
    // DS12-C C0-1(D596) 평수는 가격·n/m와 같은 "결과" — 처음 보이는 글 셈(S11) 밖
    <span className="v2pc__area" data-role="name" data-first-text="result" data-testid="v2-card-area">
      {text}
    </span>
  ) : null;

/** 단지 이름 앞 색 점(색만으로 구분하지 않게 읽기 프로그램에는 색 이름) */
export function FitDot({ color }: { color: ListupColor }) {
  return <span className="v2pc__dot" role="img" aria-label={FIT_LABEL[color]} title={FIT_LABEL[color]} style={{ background: FIT_HEX[color] }} data-color={color} data-testid="v2-fit-dot" />;
}

export default function PriceCard({ name, price, match, matchDetail, tags = [], badge = null, color = null, compact = false, area, est = null }: PriceCardProps) {
  if (compact)
    return (
      <article className="v2pc v2pc--compact" data-pb="price-card" data-compact="1">
        <div className="v2pc__main">
          <div className="v2pc__head">
            <p className="v2pc__name" data-role="name">
              {color ? <FitDot color={color} /> : null}
              {name}
            </p>
            {match?.badge && (
              <span className="v2mm__badge" data-tone={match.tone} data-badge="match" title={matchDetail ? `${match.text}\n${matchDetail}` : match.text} aria-label={match.text} data-testid="v2-match">
                {match.badge}
              </span>
            )}
          </div>
          <div className="v2pc__row2">
            {est ? (
              <EstPrice text={est} />
            ) : price.main ? (
              // DS10 S11(D540) 처음 보이는 글은 결과만 — 면적·거래 달은 가격에 마우스를 올리면(상세에는 그대로)
              <p
                className={`v2pc__price${price.old ? ' v2pc__price--old' : ''}`}
                data-copy="card-line"
                data-testid="v2-price-main"
                data-old={price.old ? '1' : undefined}
                title={price.meta ? price.meta.replace(' 거래', '') : undefined}
              >
                {price.main}
              </p>
            ) : (
              <p className="v2pc__price v2pc__price--none" data-copy="card-line" data-testid="v2-price-none">
                {price.gap ?? PRICE_COPY.none} · {plain.common.unknown} ?
              </p>
            )}
            <Area text={area} />
          </div>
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
      </article>
    );
  return (
    <article className="v2pc" data-pb="price-card">
      <div className="v2pc__main">
        {/* 단지 이름은 자료 이름(숫자가 든 이름 — "래미안삼성1차103단지")이라 카드 줄 글 검사에서 뺀다 */}
        {badge ? (
          <div className="v2pc__head">
            <p className="v2pc__name" data-role="name">
              {color ? <FitDot color={color} /> : null}
              {name}
            </p>
            <span className="v2pc__redev" data-badge="redev" data-testid="v2-redev-badge">
              {badge}
            </span>
          </div>
        ) : (
          <p className="v2pc__name" data-role="name">
            {color ? <FitDot color={color} /> : null}
            {name}
          </p>
        )}
        {est ? (
          <EstPrice text={est} />
        ) : price.main ? (
          <p className={`v2pc__price${price.old ? ' v2pc__price--old' : ''}`} data-copy="card-line" data-testid="v2-price-main" data-old={price.old ? '1' : undefined}>
            {price.main}
          </p>
        ) : (
          <p className="v2pc__price v2pc__price--none" data-copy="card-line" data-testid="v2-price-none">
            {price.gap ?? PRICE_COPY.none} · {plain.common.unknown} ?
          </p>
        )}
        {price.meta && (
          <p className="v2pc__meta" data-copy="meta">
            {price.meta}
          </p>
        )}
        {price.estimate && !est && (
          <p className="v2pc__est" data-copy="card-line" data-testid="v2-price-est">
            {price.estimate}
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
      {(match || area) && (
        <div className="v2pc__side">
          {match && <MatchMeter m={match} detail={matchDetail} />}
          <Area text={area} />
        </div>
      )}
    </article>
  );
}
