/**
 * DS3-1 새 홈 `/`(시안 app-01 모바일 · web-W1 데스크톱). 시작 방법 카드 3개(질문 · AI 대화 · 직접 고르기).
 * 데스크톱은 아래에 "이렇게 도와드려요 · 이것만은 지켜요 · 요금 · 자주 묻는 질문 · 푸터", 모바일은 "어떻게 도와주나요?" 더보기 하나로 접는다(D401).
 * 재방문(확인된 조건 ≥ 1, 돈 칸 제외)은 `/list`로(D389 — homeGate, 판정은 이 묶음 안 — D399). 지도 라이브러리를 불러오지 않는다
 * (오른쪽 그림은 CSS 격자 + 예시 카드, '예시' 배지). 요금 숫자는 pricing.json(data-src/pricing.yaml)에서만.
 */
import { Link, Navigate, useLocation } from 'react-router-dom';
import pricing from '../../data/pay/pricing.json';
import { plainHome } from '../../copy/plainHome';
import { useIntakeView } from '../../lib/intakeStore';
import ComplexCard from '../../ui/ComplexCard';
import GlassCard from '../../ui/GlassCard';
import Logo from '../../ui/Logo';
import MoreRow from '../../ui/MoreRow';
import PricePin from '../../ui/PricePin';
import StatusBadge from '../../ui/StatusBadge';
import { homeRedirectTarget } from './homeGate';
import { useIsDesktop, type ViewportOverride } from './useIsDesktop';
import { Emoji, LinkButton, TwoLineTitle } from './parts';

const H = plainHome;
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;
/** "1곳 ○,○○○원" — 금액은 pricing.json */
export const homePriceText = (): string => `${H.priceUnit} ${won(pricing.unit_price_per_item)}`;

export const HOME_WAYS = [
  { key: 'start', to: '/start', emoji: 'search', title: H.ways.start.title, line: H.ways.start.line, badge: H.ways.start.badge },
  { key: 'import', to: '/import', emoji: 'robot', title: H.ways.import.title, line: H.ways.import.line, badge: null },
  { key: 'profile', to: '/profile', emoji: 'clipboard', title: H.ways.profile.title, line: H.ways.profile.line, badge: null },
] as const;

function Ways() {
  return (
    <ul className="v2-home__ways" aria-label={H.waysLabel} data-testid="home-ways">
      {HOME_WAYS.map((w) => (
        <li key={w.key}>
          <Link to={w.to} className="v2-home__way" data-testid={`home-way-${w.key}`}>
            <Emoji name={w.emoji} size={56} />
            <span className="v2-home__way-text">
              <span className="v2-home__way-title" data-copy="card-line">
                {w.title}
                {w.badge && (
                  <span className="v2-home__way-badge">
                    <StatusBadge kind="ok">{w.badge}</StatusBadge>
                  </span>
                )}
              </span>
              <span className="v2-home__way-line" data-copy="card-line">
                {w.line}
              </span>
            </span>
            <span className="v2-home__way-arrow" aria-hidden="true" data-copy-ignore="">
              ›
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** 히어로 오른쪽 그림 — 지도 대신 CSS 격자 위 예시 카드·가격 핀(지도 라이브러리 없음) */
function HeroArt() {
  return (
    <figure className="v2-home__art" data-testid="home-art">
      <div className="v2-home__grid" aria-hidden="true" />
      <div className="v2-home__pins" aria-hidden="true">
        {H.example.pins.map((p, i) => (
          <span key={p} className={`v2-home__pin v2-home__pin--${i + 1}`}>
            <PricePin label={p} selected={i === 0} />
          </span>
        ))}
      </div>
      <GlassCard pad="sm" className="v2-home__art-card">
        <span className="v2-home__art-badge" data-testid="home-art-example">
          <StatusBadge kind="unknown">{H.exampleBadge}</StatusBadge>
        </span>
        <ComplexCard price={H.example.price} name={H.example.name} match={{ kind: 'ok', label: H.example.match }} />
      </GlassCard>
    </figure>
  );
}

function DesktopMore() {
  return (
    <div className="v2-home__more" data-testid="home-desktop-more">
      <section id="how" aria-labelledby="home-how-title" className="v2-home__section">
        <h2 id="home-how-title" className="v2-h2">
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
                <span className="v2-home__how-line" data-copy="card-line">
                  {s.line}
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
          <h2 id="home-price-title" className="v2-h2 v2-h2--sm">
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
      <footer className="v2-home__footer" data-testid="home-footer">
        <Logo variant="wordmark" height={22} />
        <nav aria-label={H.footer.sources} className="v2-home__footer-links">
          {/* 이용약관·개인정보처리방침은 아직 문서가 없어 글자만(링크 없음 — D404, 열린 일 H-75) */}
          <span data-testid="home-footer-terms">{H.footer.terms}</span>
          <span aria-hidden="true"> · </span>
          <span data-testid="home-footer-privacy">{H.footer.privacy}</span>
          <span aria-hidden="true"> · </span>
          <Link to="/sources" data-testid="home-footer-sources">
            {H.footer.sources}
          </Link>
        </nav>
      </footer>
    </div>
  );
}

/** 화면 본문(재방문 갈림 없이 — 글 검사가 폭마다 그린다) */
export function HomeV2View({ viewport }: { viewport?: ViewportOverride }) {
  const desk = useIsDesktop(viewport);
  return (
    <div className="v2-home" data-copy-screen="home" data-testid="home-v2" data-viewport={desk ? 'desktop' : 'mobile'}>
      <section className="v2-home__hero">
        <div className="v2-home__hero-text">
          {!desk && (
            <span className="v2-home__logo">
              <Logo variant="wordmark" height={30} />
            </span>
          )}
          <span className="v2-home__badge" data-badge="tag">
            {H.badge}
          </span>
          <TwoLineTitle lines={H.title} hi={H.titleHi} testId="page-title" big={desk} />
          {desk && (
            <>
              <p className="v2-desc" data-copy="desc">
                {H.desc}
              </p>
              <div className="v2-home__cta">
                <LinkButton to="/start" variant="primary" testId="home-cta-start">
                  {H.heroPrimary}
                </LinkButton>
                <LinkButton to="/import" variant="glass" testId="home-cta-import">
                  {H.heroGlass}
                </LinkButton>
              </div>
            </>
          )}
        </div>
        {desk && <HeroArt />}
      </section>
      <Ways />
      {desk ? <DesktopMore /> : <MoreRow status="ok" title={H.mobileMore.title} bullets={[...H.mobileMore.bullets]} />}
    </div>
  );
}

export default function HomeV2() {
  const { fields } = useIntakeView();
  const loc = useLocation();
  const to = homeRedirectTarget(fields, loc.search);
  if (to) return <Navigate to={to} replace />;
  return <HomeV2View />;
}
