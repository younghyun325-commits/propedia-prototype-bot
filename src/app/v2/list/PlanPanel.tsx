/**
 * DS12-C C1(D598) 개발 계획 패널 — 늦게 받는 덩어리(첫 화면·목록 묶음 밖). 세 입구가 planPanel.openPlan(id) 하나로 연다.
 * 데스크톱 = 지도 오른쪽 400px 옆 칸(지도 단추 상자 아래부터 바닥까지), 좁은 창 = 아래 시트(처음 절반, 위로 끌면 전체).
 * 순서: 머리(이름 · 종류·단계 · 출처 한 줄 ⓘ) → 이렇게 바뀌어요 → 어디까지 왔나요 → 어떤 사업인가요 → 지금까지(3개 + 더보기) → 근거.
 * 자료 = plans.json(열 때 한 번 받음). 조감도·배치도는 공식 기관 페이지 링크만(그림을 싣지 않음 — D598).
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { plainPlan as P } from '../../../copy/plainPlan';
import type { RedevPlan, RedevPlansFile } from '../../../data/redevPlans';
import { loadPlans } from './planData';
import OfficialLink from './OfficialLink';
import { setMapPrefs } from './mapPrefs';
import { planView } from './planView';
import './planPanel.css';

export interface PlanPanelProps {
  id: string;
  desktop: boolean;
  onClose: () => void;
  /** 그 구역으로 지도 가운데 */
  onFocus: (center: [number, number]) => void;
}

const HISTORY_FIRST = 3;

/** ⓘ 출처 한 줄(마우스를 올리거나 포커스하면 보임 — 상세 SourceTip과 같은 모양, 패널 묶음 안에 따로 둠) */
function SourceTip({ text }: { text: string }) {
  const id = useId();
  return (
    <span className="v2pp-tipw">
      <button type="button" className="v2pp-i" aria-label={P.srcLabel(text)} aria-describedby={id} data-testid="v2pp-src-i">
        ⓘ
      </button>
      <span role="tooltip" id={id} className="v2pp-tip" data-copy="meta" data-copy-hidden="">
        {text}
      </span>
    </span>
  );
}

export default function PlanPanel({ id, desktop, onClose, onFocus }: PlanPanelProps) {
  const [file, setFile] = useState<RedevPlansFile | null | undefined>(undefined);
  const [full, setFull] = useState(false);
  const [histOpenFor, setHistOpenFor] = useState<string | null>(null);
  const moreHist = histOpenFor === id;
  const setMoreHist = (f: (m: boolean) => boolean) => setHistOpenFor(f(moreHist) ? id : null);
  const [top, setTop] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const histId = useId();

  useEffect(() => {
    let alive = true;
    void loadPlans().then((f) => alive && setFile(f));
    return () => {
      alive = false;
    };
  }, []);
  const plan: RedevPlan | null = file?.plans.find((p) => p.id === id) ?? null;

  // 사업이 바뀌면 지도 가운데(지금까지 펼침은 사업 id로 기억해 다른 사업은 접힌 채)
  useEffect(() => {
    if (plan?.center) onFocus(plan.center);
    // onFocus는 부모가 매번 새로 만들 수 있어 사업 id만 본다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan?.id]);

  // Esc = 닫기(다른 Esc 처리보다 먼저)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  // 데스크톱: 위 끝 = 지도 단추 상자(확대·축소 포함) 아래
  useLayoutEffect(() => {
    if (!desktop) return;
    const root = boxRef.current?.closest('.v2l');
    const ctrl = root?.querySelector('.v2l-mapright');
    if (!root || !ctrl) return;
    const place = () => setTop(Math.round(ctrl.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 8));
    place();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    ro?.observe(ctrl);
    return () => ro?.disconnect();
  }, [desktop]);

  // 좁은 창: 손잡이를 위로 끌면 전체, 아래로 끌면 절반 → 닫기
  const drag = useRef<number | null>(null);
  const onDown = (e: React.PointerEvent) => {
    drag.current = e.clientY;
  };
  const onUp = (e: React.PointerEvent) => {
    if (drag.current === null) return;
    const dy = e.clientY - drag.current;
    drag.current = null;
    if (dy < -40) setFull(true);
    else if (dy > 40) {
      if (full) setFull(false);
      else onClose();
    }
  };

  const v = plan ? planView(plan) : null;
  const shownHist = v ? (moreHist ? v.history : v.history.slice(0, HISTORY_FIRST)) : [];

  return (
    <div
      ref={boxRef}
      className={`v2pp ${desktop ? 'v2pp--desk' : 'v2pp--mob'}`}
      data-full={!desktop && full ? '1' : undefined}
      style={desktop && top !== null ? { top } : undefined}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-testid="v2-plan-panel"
      data-plan={id}
    >
      {!desktop && (
        <button
          type="button"
          className="v2pp-handle"
          aria-label={full ? P.shrink : P.grow}
          onClick={() => setFull((f) => !f)}
          onPointerDown={onDown}
          onPointerUp={onUp}
          data-testid="v2pp-handle"
        >
          <i aria-hidden="true" />
        </button>
      )}
      <div className="v2pp-head">
        <h2 id={titleId} className="v2pp-name" data-testid="v2pp-name">
          <span data-role="name">{v?.name ?? P.label}</span>
        </h2>
        <button ref={closeRef} type="button" className="v2pp-x" aria-label={P.closeLabel} onClick={onClose} data-testid="v2pp-close">
          ✕
        </button>
      </div>
      <div className="v2pp-scroll">
        {file === undefined ? (
          <p className="v2pp-state" data-copy="meta">
            {P.loading}
          </p>
        ) : !v || !plan ? (
          <p className="v2pp-state" data-copy="meta" data-testid="v2pp-missing">
            {P.missing}
          </p>
        ) : (
          <>
            <p className="v2pp-kind" data-copy="card-line" data-testid="v2pp-kind">
              {v.head}
            </p>
            <p className="v2pp-src" data-copy="meta">
              {P.sourceLine(file?.as_of ?? null)}
              <SourceTip text={plan.sources[0]?.title ?? P.label} />
            </p>

            <section className="v2pp-sec" data-testid="v2pp-change" data-none={v.noNumbers ? '1' : undefined}>
              <h3 className="v2pp-sec__t" data-copy="box-title">{P.change.title}</h3>
              {v.noNumbers ? (
                <p className="v2pp-none" data-copy="card-line" data-testid="v2pp-no-numbers">
                  {P.change.none}
                </p>
              ) : (
                <dl className="v2pp-nums">
                  {v.numbers.map((n) => (
                    <div key={n.key} className="v2pp-num" data-big={n.big ? '1' : undefined} data-known={n.known ? '1' : undefined} data-testid={`v2pp-num-${n.key}`}>
                      <dt>{n.label}</dt>
                      <dd>
                        <strong>{n.value}</strong>
                        {n.now && <span className="v2pp-now">{n.now}</span>}
                        {n.source && <SourceTip text={n.source} />}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <div className="v2pp-acts">
                <OfficialLink url={plan.rendering_url} text={P.change.rendering} testId="v2pp-rendering" />
                <OfficialLink url={plan.layout_url} text={P.change.layout} testId="v2pp-layout" />
                {plan.future_id && (
                  <button
                    type="button"
                    className="v2d-linkbtn"
                    onClick={() => {
                      setMapPrefs({ future: true });
                      if (plan.center) onFocus(plan.center);
                    }}
                    data-testid="v2pp-future"
                  >
                    {P.change.future}
                  </button>
                )}
              </div>
            </section>

            <section className="v2pp-sec" data-testid="v2pp-steps">
              <h3 className="v2pp-sec__t" data-copy="box-title">{P.steps.title}</h3>
              <p className="v2pp-where" data-copy="fact-line" data-testid="v2pp-where">
                {v.stepSentence}
              </p>
              <ol className={`v2pp-steps${desktop ? '' : ' v2pp-steps--col'}`}>
                {v.steps.map((s) => (
                  <li key={s.code} data-copy="fact-line" data-state={s.state} aria-current={s.state === 'now' ? 'step' : undefined}>
                    <i aria-hidden="true">{s.state === 'passed' ? '●' : s.state === 'now' ? '◉' : '○'}</i>
                    <span>{s.plain}</span>
                    <span className="pb-sr">{s.state === 'passed' ? P.steps.passed : s.state === 'now' ? P.steps.now : P.steps.left}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section className="v2pp-sec" data-testid="v2pp-about">
              <h3 className="v2pp-sec__t" data-copy="box-title">{P.about.title}</h3>
              <p data-copy="card-line">{v.about}</p>
            </section>

            <section className="v2pp-sec" data-testid="v2pp-history">
              <h3 className="v2pp-sec__t" data-copy="box-title">{P.history.title}</h3>
              {v.history.length === 0 ? (
                <p data-copy="meta">{P.history.none}</p>
              ) : (
                <ul className="v2pp-hist" id={histId}>
                  {shownHist.map((h) => (
                    <li key={h.key} data-copy="fact-line" data-testid="v2pp-hist-row">
                      <span className="v2pp-hist__d">{h.date}</span>
                      <span>{h.text}</span>
                      <OfficialLink url={h.url} label={h.text} />
                    </li>
                  ))}
                </ul>
              )}
              {v.history.length > HISTORY_FIRST && (
                <button type="button" className="v2d-linkbtn" aria-expanded={moreHist} aria-controls={histId} data-copy-role="disclosure" onClick={() => setMoreHist((m) => !m)} data-testid="v2pp-hist-more">
                  {moreHist ? P.history.less : P.history.more(v.history.length - HISTORY_FIRST)}
                </button>
              )}
            </section>

            <section className="v2pp-sec" data-testid="v2pp-sources">
              <h3 className="v2pp-sec__t" data-copy="box-title">{P.sources.title}</h3>
              <ul className="v2pp-srcs">
                {v.sources.map((s) => (
                  <li key={s.id} data-copy="meta">
                    <span data-role="name">{s.title}</span>
                    {s.date && <span className="v2pp-srcs__d"> · {s.date.replaceAll('-', '.')}</span>}
                    <OfficialLink url={s.url} label={s.title} testId="v2pp-src-link" />
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
