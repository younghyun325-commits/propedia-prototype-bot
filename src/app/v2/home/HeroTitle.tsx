/**
 * DS13 H4(D605) 바뀌는 큰 제목. 문장은 src/content/heroCopy.ts 한 곳(글자 그대로), 강조는 흰 글자 + 브랜드 그라디언트 상자.
 * - 처음 그림에 첫 문장이 바로 들어 있다(빈 제목 없음 · 처음 문장은 움직임 없이). JS는 문장 바꾸기 타이머만, 움직임은 CSS.
 * - 5초마다 바꿈(DS16: 페이지를 처음 연 첫 문장은 불러오는 데 걸린 시간을 빼고 셈, 적어도 2.5초):지금 문장 위로 8px·300ms 사라짐 → 다음 문장 아래에서 400ms → 강조 상자 왼쪽부터 300ms.
 * - 멈춤: 제목 위에 마우스 · 검색창에 쓰는 중(paused) · 탭이 안 보임. 움직임 줄이기면 묶음 첫 문장만.
 * - 읽기 프로그램: 바뀔 때마다 읽지 않음(aria-live off), 이름 = 묶음 첫 문장(고정).
 * - 제목 높이는 3줄로 고정(문장이 바뀌어도 아래 토글·검색창이 움직이지 않음).
 * 영현 님이 정한 문장이라 글 검사(제목 20자·2줄)에서 뺌(data-copy-ignore — D610, 대신 tests/ds13/hero-copy가 3줄·11자·강조 하나·금지어를 봄).
 */
import { useEffect, useState } from 'react';
import { HERO_INTERVAL_MS, HERO_SENTENCES, heroPlain, parseHero, type HeroMode } from '../../../content/heroCopy';

const OUT_MS = 300;
/** DS16: 첫 문장도 다른 문장과 비슷하게 — 페이지를 연 때부터 세되, 적어도 이만큼은 보여 줌 */
const FIRST_MIN_MS = 2500;
/** 화면을 처음 그린 첫 문장 — 불러오는 데 걸린 시간만큼 줄임(토글로 첫 문장에 돌아오면 보통 간격) */
function firstDelay(): number {
  const since = typeof performance !== 'undefined' ? performance.now() : 0;
  return Math.min(HERO_INTERVAL_MS, Math.max(FIRST_MIN_MS, HERO_INTERVAL_MS - since));
}

function useReducedMotion(): boolean {
  const q = '(prefers-reduced-motion: reduce)';
  const get = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
  const [v, setV] = useState(get);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const m = window.matchMedia(q);
    const on = () => setV(m.matches);
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, []);
  return v;
}

function useDocHidden(): boolean {
  const [h, setH] = useState(() => typeof document !== 'undefined' && document.hidden);
  useEffect(() => {
    const on = () => setH(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return h;
}

export default function HeroTitle({ mode, paused = false }: { mode: HeroMode; paused?: boolean }) {
  const list = HERO_SENTENCES[mode];
  const reduce = useReducedMotion();
  const hidden = useDocHidden();
  const [hover, setHover] = useState(false);
  // 토글을 바꾸면 그 묶음 첫 문장부터(움직임 없이)
  const [st, setSt] = useState<{ mode: HeroMode; i: number; animated: boolean; out: boolean }>({ mode, i: 0, animated: false, out: false });
  const cur = st.mode === mode ? st : { mode, i: 0, animated: false, out: false };
  const idx = reduce ? 0 : cur.i;
  const stop = reduce || paused || hover || hidden;
  // 처음 그린 묶음의 첫 문장인지(토글하면 false)
  const [firstMode] = useState(mode);
  const [toggled, setToggled] = useState(false);
  if (mode !== firstMode && !toggled) setToggled(true);
  const isPageFirst = !toggled && mode === firstMode && cur.i === 0 && !cur.animated;

  useEffect(() => {
    // 멈춘 동안은 그리지 않는 쪽에서 사라지는 중(out)을 무시하고, 다시 움직이면 바로 다음 문장으로
    if (stop) return;
    const next = () => setSt({ mode, i: (cur.i + 1) % list.length, animated: true, out: false });
    let t2: ReturnType<typeof setTimeout> | undefined;
    const t1 = cur.out
      ? setTimeout(next, 0)
      : setTimeout(() => {
          setSt({ ...cur, out: true });
          t2 = setTimeout(next, OUT_MS);
        }, isPageFirst ? firstDelay() : HERO_INTERVAL_MS);
    return () => {
      clearTimeout(t1);
      if (t2) clearTimeout(t2);
    };
    // cur는 mode·i로 정해진다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stop, mode, cur.i, list.length]);

  const lines = parseHero(list[idx]!);
  const cls = `v2h-hero__s${cur.out && !stop ? ' is-out' : cur.animated && !reduce ? ' is-in' : ''}`;
  return (
    <h1
      className="v2h-hero"
      aria-label={heroPlain(list[0]!)}
      aria-live="off"
      data-copy-ignore=""
      data-testid="home-hero"
      data-mode={mode}
      data-idx={idx}
      data-paused={stop ? '1' : '0'}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <span key={`${mode}-${idx}`} className={cls} aria-hidden="true">
        {lines.map((l, k) => (
          <span key={k} className="v2h-hero__line" data-testid="home-hero-line">
            {l.before}
            {l.hi && <mark className="v2h-hi">{l.hi}</mark>}
            {l.after}
          </span>
        ))}
      </span>
    </h1>
  );
}
