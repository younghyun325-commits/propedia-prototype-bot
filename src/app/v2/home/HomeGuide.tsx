/**
 * DS13 H0(D606) '이용 방법' 안내 — 옛 홈 아래 상자(도와드리는 방법 · 지켜요 · 요금 · 자주 묻는 질문)를 그대로 옮김.
 * 위 메뉴 '이용 방법'(`/?home=1#how`)·'요금'(`#pricing`)·바닥글 '이용 방법'으로 열 때만 늦게 받는다(홈 첫 그림에는 없음). 요금 숫자는 pricing.json에서만.
 */
import { useEffect, useRef } from 'react';
import pricing from '../../../data/pay/pricing.json';
import { plainHome } from '../../../copy/plainHome';
import GlassCard from '../../../ui/GlassCard';
import MoreRow from '../../../ui/MoreRow';
import StatusBadge from '../../../ui/StatusBadge';

const H = plainHome;
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

export default function HomeGuide({ focus, onClose }: { focus: 'how' | 'pricing'; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>(`#${focus}`);
    el?.scrollIntoView?.({ block: 'start' });
    el?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <div className="v2-home__more" ref={ref} data-testid="home-guide">
      <div className="v2-home__guide-top">
        <button type="button" className="v2h-guide-close" onClick={onClose} data-testid="home-guide-close">
          {H.guideClose}
        </button>
      </div>
      <section id="how" aria-labelledby="home-how-title" className="v2-home__section">
        <h2 id="home-how-title" className="v2-h2" tabIndex={-1}>
          {H.howTitle}
        </h2>
        <ol className="v2-home__how">
          {Object.values(H.how).map((s, i) => (
            <li key={s.title}>
              <GlassCard pad="md" radius="small" className="v2-home__how-card">
                <span className="v2-home__num" aria-hidden="true" data-copy-ignore="">
                  {i + 1}
                </span>
                <span className="v2-home__how-title" data-copy="card-line">
                  {s.title}
                </span>
              </GlassCard>
            </li>
          ))}
        </ol>
      </section>
      <div className="v2-home__duo">
        <GlassCard as="section" pad="lg" aria-labelledby="home-promise-title">
          <h2 id="home-promise-title" className="v2-h2 v2-h2--sm">
            {H.promiseTitle}
          </h2>
          <ul className="v2-home__promises" data-testid="home-promises">
            {Object.values(H.promises).map((p) => (
              <li key={p.line} data-copy="card-line">
                <StatusBadge kind={p.mark} withMark />
                <span>{p.line}</span>
              </li>
            ))}
          </ul>
        </GlassCard>
        <GlassCard as="section" pad="lg" id="pricing" aria-labelledby="home-price-title" data-testid="home-price">
          <h2 id="home-price-title" className="v2-h2 v2-h2--sm" tabIndex={-1}>
            {H.priceTitle}
          </h2>
          {/* 한 줄 숫자 하나 규칙(copy:budget) — "1곳"과 금액을 두 조각으로 */}
          <span className="v2-home__price" data-testid="home-price-value">
            <span data-copy="card-line">{H.priceUnit}</span> <span className="v2-hi" data-copy="card-line">{won(pricing.unit_price_per_item)}</span>
          </span>
          <span className="v2-home__price-sub" data-copy="card-line">
            {H.priceMax}
          </span>
        </GlassCard>
      </div>
      <section aria-labelledby="home-faq-title" className="v2-home__section">
        <h2 id="home-faq-title" className="v2-h2">
          {H.faqTitle}
        </h2>
        <GlassCard pad="md" data-testid="home-faq">
          {Object.values(H.faq).map((f) => (
            <MoreRow key={f.q} status="unknown" title={f.q} bullets={[...f.a]} />
          ))}
        </GlassCard>
      </section>
    </div>
  );
}
