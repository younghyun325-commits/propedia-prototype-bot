/**
 * DS13 새 홈 `/`(시안 docs/screens/ds13/input — D604). 위에서 아래로: 큰 제목(바뀜, H4) · 토글 [봐둔 곳이 있어요 | 아직 못 정했어요] ·
 * 검색창(봐둔 곳) 또는 시작 카드 둘(못 정함) · 한 줄 바닥글. 그 밖 상자(예시 지도·도와드리는 방법·지켜요·요금·자주 묻는 질문)는
 * '이용 방법' 안내 묶음(home/HomeGuide — `#how`·`#pricing`일 때만 늦게 받음)으로 옮겼다(D606, docs/review/DS13_HOME_BEFORE.md).
 * 처음 들어오면 '봐둔 곳이 있어요'(마지막 선택은 저장하지 않음). 재방문(확인된 조건 ≥ 1, 돈 칸 제외)은 지금처럼 `/list`로(D389 — homeGate).
 * 지도 라이브러리·단지 목록을 불러오지 않는다(검색 자료는 검색창에 처음 포커스할 때).
 */
import { lazy, Suspense, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { plainHome } from '../../copy/plainHome';
import type { HeroMode } from '../../content/heroCopy';
import { useIntakeView } from '../../lib/intakeStore';
import Logo from '../../ui/Logo';
import Segmented from '../../ui/Segmented';
import { hasConfirmedNonMoney, homeRedirectTarget } from './homeGate';
import { useIsDesktop, type ViewportOverride } from './useIsDesktop';
import { Emoji } from './parts';
import HeroTitle from './home/HeroTitle';
import HomeSearch from './home/HomeSearch';
import { HOME_PATH, questionsLine } from './home/homeRules';
import './home/home.css';

const HomeGuide = lazy(() => import('./home/HomeGuide'));
const H = plainHome;

function Sparkle() {
  return (
    <svg className="v2h-way__icon" viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
      <defs>
        <linearGradient id="v2h-sparkle" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#3b3cd6" />
          <stop offset="1" stopColor="#0282f9" />
        </linearGradient>
      </defs>
      <path d="M26 14c2 10 6 14 16 16-10 2-14 6-16 16-2-10-6-14-16-16 10-2 14-6 16-16Z" fill="url(#v2h-sparkle)" />
      <path d="M48 6c.8 4 2.4 5.6 6.4 6.4-4 .8-5.6 2.4-6.4 6.4-.8-4-2.4-5.6-6.4-6.4 4-.8 5.6-2.4 6.4-6.4Z" fill="#0282f9" />
    </svg>
  );
}

/**
 * ghost = DS15 L3(D643) '봐둔 곳' 상태에서 아래 칸 높이를 카드 높이로 잡는 보이지 않는 자리 표시(testid·링크 이동 없음, 글 검사·읽기 프로그램 밖).
 * 아래 칸 높이가 두 상태에서 같아 토글을 바꿔도 제목·토글이 움직이지 않는다(JS 계산 없음).
 */
function Ways({ hasCond, ghost = false }: { hasCond: boolean; ghost?: boolean }) {
  if (ghost)
    return (
      <div className="v2h-ways-wrap">
        {hasCond && (
          <p className="v2h-hascond">
            {H.hasCond} · <span className="v2h-hascond__go">{H.hasCondGo} →</span>
          </p>
        )}
        <ul className="v2h-ways">
          <li>
            <span className="v2h-way">
              <Emoji name="search" size={56} />
              <span className="v2h-way__title">
                <span>{H.ways.start.title}</span>
                <span className="v2h-way__badge">{H.ways.start.badge}</span>
              </span>
              <span className="v2h-way__line">{questionsLine()}</span>
              <span className="v2h-way__go">{H.ways.start.go} →</span>
            </span>
          </li>
          <li>
            <span className="v2h-way">
              <span className="v2h-way__icon-ph" />
              <span className="v2h-way__title">
                <span>{H.ways.import.title}</span>
              </span>
              <span className="v2h-way__line">{H.ways.import.line}</span>
              <span className="v2h-way__go">{H.ways.import.go} →</span>
            </span>
          </li>
        </ul>
      </div>
    );
  return (
    <div className="v2h-ways-wrap">
      {hasCond && (
        <p className="v2h-hascond" data-testid="home-has-cond">
          {H.hasCond} ·{' '}
          <Link to="/list" data-testid="home-has-cond-go">
            {H.hasCondGo} →
          </Link>
        </p>
      )}
      <ul className="v2h-ways" aria-label={H.waysLabel} data-testid="home-ways">
        <li>
          <Link to="/start" className="v2h-way" data-testid="home-way-start">
            <Emoji name="search" size={56} />
            <span className="v2h-way__title">
              <span data-copy="card-line">{H.ways.start.title}</span>
              <span className="v2h-way__badge" data-badge="ok">
                {H.ways.start.badge}
              </span>
            </span>
            {/* 카드 설명 두 줄은 영현 님이 정한 글(시안·DS13 지시) — 카드 줄 22자·숫자 하나 규칙 밖(D610, 제목과 같은 표시) */}
            <span className="v2h-way__line" data-copy-ignore="">
              {questionsLine()}
            </span>
            <span className="v2h-way__go">{H.ways.start.go} →</span>
          </Link>
        </li>
        <li>
          <Link to="/import" className="v2h-way" data-testid="home-way-import">
            <Sparkle />
            <span className="v2h-way__title">
              <span data-copy="card-line">{H.ways.import.title}</span>
            </span>
            <span className="v2h-way__line" data-copy-ignore="">
              {H.ways.import.line}
            </span>
            <span className="v2h-way__go">{H.ways.import.go} →</span>
          </Link>
        </li>
      </ul>
    </div>
  );
}

function Footer() {
  return (
    <footer className="v2-home__footer v2h-footer" data-testid="home-footer">
      <nav aria-label={H.footer.sources} className="v2-home__footer-links">
        <a href={`${HOME_PATH}#how`} data-testid="home-footer-how">
          {H.howLink}
        </a>
        <span aria-hidden="true"> · </span>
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
  );
}

/** 화면 본문(재방문 갈림 없이 — 글 검사가 폭마다 그린다) */
export function HomeV2View({ viewport, hasCond = false }: { viewport?: ViewportOverride; hasCond?: boolean }) {
  const desk = useIsDesktop(viewport);
  const loc = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState<HeroMode>('known');
  const [typing, setTyping] = useState(false);
  const guide = loc.hash === '#how' ? 'how' : loc.hash === '#pricing' ? 'pricing' : null;
  return (
    <div className="v2-home v2h" data-copy-screen="home" data-testid="home-v2" data-viewport={desk ? 'desktop' : 'mobile'} data-mode={mode}>
      <section className="v2h-hero-wrap">
        {!desk && (
          <span className="v2-home__logo">
            <Logo variant="wordmark" height={30} />
          </span>
        )}
        <HeroTitle mode={mode} paused={typing} />
        <div className="v2h-toggle" data-testid="home-toggle">
          <Segmented
            label={H.toggleLabel}
            value={mode}
            onChange={(v) => {
              setMode(v);
              setTyping(false);
            }}
            options={[
              { value: 'known', label: H.toggle.known },
              { value: 'unknown', label: H.toggle.unknown },
            ]}
          />
        </div>
        <div className="v2h-slot" data-testid="home-slot">
          {mode === 'known' ? <HomeSearch onTyping={setTyping} onToUnknown={() => setMode('unknown')} /> : <Ways hasCond={hasCond} />}
          {mode === 'known' && (
            <div className="v2h-slot__ghost" aria-hidden="true" data-copy-hidden="">
              <Ways hasCond={hasCond} ghost />
            </div>
          )}
        </div>
      </section>
      {guide && (
        <Suspense fallback={null}>
          <HomeGuide focus={guide} onClose={() => navigate(HOME_PATH, { replace: true })} />
        </Suspense>
      )}
      <Footer />
    </div>
  );
}

export default function HomeV2() {
  const { fields } = useIntakeView();
  const loc = useLocation();
  const to = homeRedirectTarget(fields, loc.search);
  if (to) return <Navigate to={to} replace />;
  return <HomeV2View hasCond={hasConfirmedNonMoney(fields)} />;
}
