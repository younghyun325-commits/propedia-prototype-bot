/**
 * DS7-1 새 확인 요청 `/check/new`(새 셸 flow — 아래 탭 없이 ‹ 뒤로). 한 화면 = 한 질문, 단계 1/3·2/3·3/3(`?step=`).
 * 1 확인할 단지(담은 단지 줄 · 빼기 3초 되돌리기 · 0곳이면 지도로) → 2 단지별로 물어볼 것(모든 단지 공통 질문 칩 · 말해도 되는 것 칩 ·
 * 단지마다 접힌 카드에 평수와 "더 물어볼 것" 메모) → 3 확인 후 받는 것(개조식 3줄 · 동의 · 사무소에 말할 내용) → "결제하고 요청하기" → `/pay/<요청 id>`.
 * 보낼 값·동의·대본 해시·서버 호출은 옛 요청 화면과 같은 함수(buildPayload·submitCheck·payloadScriptHashes — D368)를 그대로 쓴다. 금액은 화면에서 계산하지 않는다(결제 화면이 서버 값을 보임).
 * 질문·스위치는 요청 하나에 하나(서버가 같은 입력으로 대본 해시를 다시 계산 — 단지별로 다르게 만들 수 없음, D431). "더 물어볼 것" 메모는 이 세션에만(보내지 않음 — D432).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { plainCheck as P, REQ_STEPS } from '../../../copy/plainCheck';
import { plain } from '../../../copy/plain';
import { useAnalysisStore } from '../../../store/analysis';
import { confirmedProfile, moveInFromChoice } from '../../../domain/intakeProfile';
import type { ConfirmedProfile } from '../../../engine/check/questions';
import { CHECK_CART_MAX, removeFromCart, setCartArea, type CheckCartItem } from '../../../domain/checkCart';
import { emptyCheckDraft, syncDraftCart, type CheckDraft } from '../../../domain/checkDraft';
import { serverFlagOn } from '../../../lib/reviewSession';
import { bandName } from '../../../engine/shared/bandNames';
import type { MasterRow } from '../../../data/complexMaster';
import Button from '../../../ui/Button';
import Chip from '../../../ui/Chip';
import GlassCard from '../../../ui/GlassCard';
import StatusBadge from '../../../ui/StatusBadge';
import { LinkButton } from '../parts';
import { confirmCounts, useListupResult, useListupView } from '../../listup/useListup';
import { clampStep, cleanMemo, hasContactLike, initialStep, NOCOND_USES, NOCOND_WHEN, readMemos, readNoCond, rememberStep, requestProfile, writeMemo, writeNoCond, type NoCondPick } from './reqModel';
import type * as EngineModule from './reqEngine';
import { complexHeadLine, NO_RECENT_TRADE, tradesAsOf } from '../list/sideRules';
import { estTextOf, useEstCard } from '../list/useEstCard';

/** "최근 거래 없음"이고 추정가가 있으면 "추정 ○억대"(D638) */
const withEst = (h: { dong: string | null; price: string }, est: string | null) => (h.price === NO_RECENT_TRADE && est ? { ...h, price: `추정 ${est}` } : h);
import './req.css';

type Engine = typeof EngineModule;
const R = P.req;
const today = () => new Date().toISOString().slice(0, 10);

export interface ReqCx {
  cx_id: string;
  url_id: string;
  name: string;
  /** 아파트 · 오피스텔 */
  typeLabel: string;
  /** 맞는 조건 n/m(엔진 결과가 없으면 null) */
  match: { n: number; m: number } | null;
  /** 물어볼 사무소 수(받는 중이면 null) */
  brokers: number | null;
  bands: readonly string[];
  area: string | null;
  /** DS14-A(D624) 동 · 가격 한 줄(자료를 받기 전이면 없음) */
  head?: { dong: string | null; price: string };
}
export interface ReqScript {
  cx_id: string;
  name: string;
  lines: readonly string[];
  meta: string;
}
export interface ReqConsent {
  id: string;
  title: string;
  required: boolean;
  enabled: boolean;
  body: readonly string[];
}

export interface CheckNewV2ViewProps {
  step: number;
  cx: readonly ReqCx[];
  state: 'ready' | 'loading' | 'fail' | 'no_cond';
  questions: readonly { id: string; on: boolean; locked: boolean }[];
  toggles: readonly { id: string; on: boolean }[];
  memos: Readonly<Record<string, string>>;
  scripts: readonly ReqScript[] | null;
  consents: readonly ReqConsent[];
  draft: boolean;
  checked: Readonly<Record<string, boolean>>;
  serverOn: boolean;
  sending: boolean;
  sendErr: string | null;
  removed: string | null;
  onStep: (n: number) => void;
  onRemove: (cxId: string) => void;
  onUndo: () => void;
  onArea: (cxId: string, band: string) => void;
  onQuestion: (id: string, on: boolean) => void;
  onToggle: (id: string, on: boolean) => void;
  onMemo: (cxId: string, text: string) => boolean;
  onCheck: (id: string, on: boolean) => void;
  onSend: () => void;
  onRetry: () => void;
  /** DS13-F F4(D613) 확인된 조건이 없을 때만: 1단계 위 회색 한 줄 + 사는 방식·언제쯤(선택) */
  noCond?: { pick: NoCondPick; onPick: (p: NoCondPick) => void } | null;
}

/** DS13-F F4(D613) 조건 없는 요청의 1단계 덧붙임 — 안내 한 줄(위)과 고를 것 둘(목록 아래) */
function NoCondNote() {
  return (
    // 영현 님이 정한 문장이라 카드 줄 22자 규칙 밖(D610과 같은 표시)
    <p className="v2r-nocond-note" data-testid="v2r-nocond-note" data-copy-ignore="">
      {R.noCondNote} · <a href="/profile">{R.noCondGo}</a>
    </p>
  );
}
function NoCondPicks({ pick, onPick }: { pick: NoCondPick; onPick: (p: NoCondPick) => void }) {
  const S = plain.start;
  return (
    <div className="v2r-sec" data-testid="v2r-nocond">
      <h2 className="v2r-h2" data-copy="card-line">
        {R.noCondUse}
      </h2>
      <div className="v2-chips" role="group" aria-label={R.noCondUse} data-testid="v2r-nocond-use">
        {NOCOND_USES.map((u) => (
          <Chip key={u} selected={pick.use === u} onToggle={() => onPick({ ...pick, use: pick.use === u ? null : u })}>
            {S.use[u]}
          </Chip>
        ))}
      </div>
      <h2 className="v2r-h2" data-copy="card-line">
        {R.noCondWhen}
      </h2>
      <div className="v2-chips" role="group" aria-label={R.noCondWhen} data-testid="v2r-nocond-when">
        {NOCOND_WHEN.map((w) => (
          <Chip key={w} selected={pick.when === w} onToggle={() => onPick({ ...pick, when: pick.when === w ? null : w })}>
            {S.moveIn[w]}
          </Chip>
        ))}
      </div>
    </div>
  );
}

function StepHead({ step, title, desc }: { step: number; title: string; desc: string }) {
  return (
    <header className="v2r-head">
      {/* 단계 숫자는 글 검사 밖(문장이 아니라 진행 표시). DS10 S11(D540) 눈에는 막대만, 숫자는 읽기 프로그램에 */}
      <p className="v2r-step pb-sr" data-copy-ignore="" data-testid="v2r-step">
        {R.stepLabel} {R.stepOf(step, REQ_STEPS)}
      </p>
      <div className="v2r-bar" aria-hidden="true">
        {Array.from({ length: REQ_STEPS }, (_, i) => (
          <span key={i} className={i < step ? 'on' : ''} />
        ))}
      </div>
      <h1 className="v2r-title" tabIndex={-1} data-testid="v2r-title">
        {title}
      </h1>
      {/* DS10 S11(D540) 단계 설명은 읽기 프로그램에만(눈에는 제목만) */}
      <p className="v2r-desc pb-sr" data-copy="desc">
        {desc}
      </p>
    </header>
  );
}

/** 단지 카드(2단계) — 접힌 머리 = 이름 + 평수, 펼치면 평수 칩 + 메모 */
function CxCard({ c, memo, onArea, onMemo }: { c: ReqCx; memo: string; onArea: (b: string) => void; onMemo: (t: string) => boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(memo);
  const [bad, setBad] = useState(false);
  const id = `v2r-cx-${c.url_id}`;
  const change = (v: string) => {
    const t = cleanMemo(v);
    setText(t);
    const contact = hasContactLike(t);
    setBad(contact);
    if (!contact) onMemo(t);
  };
  return (
    <GlassCard as="li" pad="sm" radius="small" className="v2r-cx" data-testid="v2r-cx" data-cx={c.cx_id}>
      <button type="button" className="v2r-cx__head" aria-expanded={open} aria-controls={id} data-copy-role="disclosure" onClick={() => setOpen((v) => !v)} data-testid="v2r-cx-toggle">
        <span className="v2r-cx__name" data-copy="card-line">
          <span data-role="name">{c.name}</span>
        </span>
        <span className="v2r-cx__sub" data-copy="card-line">
          {c.area ? R.cardArea(bandName(c.area)) : R.cardAreaNone}
        </span>
        <span className="v2r-cx__chev" aria-hidden="true">
          {open ? '⌃' : '⌄'}
        </span>
      </button>
      <div id={id} hidden={!open} className="v2r-cx__body">
        {open && (
          <>
            {c.bands.length > 0 && (
              <div className="v2-chips" role="group" aria-label={R.area} data-testid="v2r-area">
                {c.bands.map((b) => (
                  <Chip key={b} selected={b === c.area} onToggle={() => onArea(b)}>
                    {bandName(b)}
                  </Chip>
                ))}
              </div>
            )}
            <label className="v2r-memo" htmlFor={`${id}-memo`}>
              <span data-copy="card-line">{R.memo}</span>
              <input
                id={`${id}-memo`}
                type="text"
                maxLength={R.memoMax}
                value={text}
                onChange={(e) => change(e.target.value)}
                aria-invalid={bad || undefined}
                aria-describedby={`${id}-memo-note`}
                autoComplete="off"
                data-testid="v2r-memo"
              />
            </label>
            <p id={`${id}-memo-note`} className={bad ? 'v2r-memo__bad' : 'v2r-memo__note'} data-copy="card-line" role={bad ? 'alert' : undefined} data-testid={bad ? 'v2r-memo-contact' : 'v2r-memo-note'}>
              {bad ? R.memoContact : R.memoHint}
            </p>
          </>
        )}
      </div>
    </GlassCard>
  );
}

export function CheckNewV2View(v: CheckNewV2ViewProps) {
  const { step, cx } = v;
  const headRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    headRef.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [step]);
  if (v.state === 'no_cond')
    return (
      <div className="v2r" data-testid="v2r-page" data-state="no_cond">
        <GlassCard pad="md" className="v2r-empty" data-testid="v2r-no-cond">
          <h1 className="v2r-title">{R.noCond}</h1>
          <LinkButton to="/profile" testId="v2r-to-profile">
            {R.toProfile}
          </LinkButton>
        </GlassCard>
      </div>
    );
  if (cx.length === 0)
    return (
      <div className="v2r" data-testid="v2r-page" data-state="empty">
        <GlassCard pad="md" className="v2r-empty" data-testid="v2r-empty">
          <h1 className="v2r-title">{R.empty}</h1>
          <LinkButton to="/list" testId="v2r-to-map">
            {R.toMap}
          </LinkButton>
        </GlassCard>
        {v.removed && <Undo name={v.removed} onUndo={v.onUndo} />}
      </div>
    );
  const blocked1 = step === 1 && cx.some((c) => c.brokers === 0);
  const loading = v.state === 'loading' || cx.some((c) => c.brokers === null);
  const required = v.consents.filter((c) => c.required && c.enabled);
  const agreed = required.every((c) => v.checked[c.id]);
  const canSend = v.serverOn && agreed && !!v.scripts && !v.sending && v.state === 'ready';
  const nextBlocked = blocked1 || loading;
  return (
    <div className="v2r" data-testid="v2r-page" data-step={step} data-state={v.state} data-ready={loading ? undefined : `req-${step}`}>
      <div ref={headRef}>
        {step === 1 && <StepHead step={1} title={R.s1.title} desc={R.s1.desc} />}
        {step === 2 && <StepHead step={2} title={R.s2.title} desc={R.s2.desc} />}
        {step === 3 && <StepHead step={3} title={R.s3.title} desc={R.s3.desc} />}
      </div>
      {v.state === 'fail' && (
        <div className="v2r-fail" role="alert">
          <p data-copy="card-line">{R.loadFail}</p>
          <Button variant="glass" size="sm" onClick={v.onRetry}>
            {R.retry}
          </Button>
        </div>
      )}

      {step === 1 && v.noCond && <NoCondNote />}
      {step === 1 && (
        <ul className="v2r-list" data-testid="v2r-list">
          {cx.map((c) => (
            <GlassCard as="li" key={c.cx_id} pad="sm" radius="small" className="v2r-row" data-testid="v2r-row" data-cx={c.cx_id}>
              <div className="v2r-row__main">
                <p className="v2r-row__name" data-copy="card-line">
                  <span data-role="name">{c.name}</span>
                </p>
                <p className="v2r-row__sub pb-sr" data-copy="card-line">
                  {c.typeLabel}
                </p>
                {c.head && (
                  <p className="v2r-row__sub" data-copy="card-line" data-testid="v2r-row-head">
                    {c.head.dong && <span data-role="name">{c.head.dong} · </span>}
                    {c.head.price}
                  </p>
                )}
                {c.brokers === 0 && (
                  <p className="v2r-row__warn" data-copy="card-line" data-testid="v2r-no-broker">
                    {R.noBroker}
                  </p>
                )}
              </div>
              {c.match && c.match.m > 0 && (
                <StatusBadge kind={c.match.n === c.match.m ? 'ok' : 'unknown'}>
                  <span aria-hidden="true">{R.matchShort(c.match.n, c.match.m)}</span>
                  <span className="pb-sr">{R.match(c.match.n, c.match.m)}</span>
                </StatusBadge>
              )}
              {/* DS10 S11(D540) 빼기는 ✕ 그림(CSS) + 읽기 이름 */}
              <button type="button" className="v2r-remove" aria-label={`${c.name} ${R.remove}`} title={R.remove} onClick={() => v.onRemove(c.cx_id)} data-testid="v2r-remove" />
            </GlassCard>
          ))}
        </ul>
      )}

      {step === 1 && v.noCond && <NoCondPicks pick={v.noCond.pick} onPick={v.noCond.onPick} />}

      {step === 2 && (
        <div className="v2r-sec">
          <h2 className="v2r-h2" data-copy="card-line">
            {R.asks}
          </h2>
          <div className="v2-chips" role="group" aria-label={R.asks} data-testid="v2r-questions">
            {v.questions.map((q) => (
              <Chip key={q.id} selected={q.on} disabled={q.locked} onToggle={() => v.onQuestion(q.id, !q.on)}>
                {R.q[q.id] ?? q.id}
              </Chip>
            ))}
          </div>
          <h2 className="v2r-h2" data-copy="card-line">
            {R.speak}
          </h2>
          <div className="v2-chips" role="group" aria-label={R.speak} data-testid="v2r-toggles">
            {v.toggles.map((t) => (
              <Chip key={t.id} selected={t.on} onToggle={() => v.onToggle(t.id, !t.on)}>
                {R.t[t.id] ?? t.id}
              </Chip>
            ))}
          </div>
          <p className="v2r-note" data-copy="card-line">
            {R.speakNote}
          </p>
          <ul className="v2r-list" data-testid="v2r-cxs">
            {cx.map((c) => (
              <CxCard key={c.cx_id} c={c} memo={v.memos[c.cx_id] ?? ''} onArea={(b) => v.onArea(c.cx_id, b)} onMemo={(t) => v.onMemo(c.cx_id, t)} />
            ))}
          </ul>
        </div>
      )}

      {step === 3 && (
        <div className="v2r-sec">
          <GlassCard pad="sm" radius="small" className="v2r-gets" data-testid="v2r-gets">
            <ul>
              {R.gets.map((g) => (
                <li key={g} data-copy="card-line">
                  {g}
                </li>
              ))}
            </ul>
          </GlassCard>
          <h2 className="v2r-h2" data-copy="card-line">
            {R.agree}
          </h2>
          {v.draft && (
            <p className="v2r-note" data-copy="card-line" data-testid="v2r-draft">
              {R.draft}
            </p>
          )}
          <ul className="v2r-consents" data-testid="v2r-consents">
            {v.consents
              .filter((c) => c.enabled)
              .map((c) => (
                <li key={c.id} className="v2r-consent" data-c={c.id}>
                  <label className="v2r-check" data-copy="card-line">
                    <input type="checkbox" checked={Boolean(v.checked[c.id])} onChange={(e) => v.onCheck(c.id, e.target.checked)} data-testid="v2r-consent" />
                    <span>{c.title}</span>
                  </label>
                </li>
              ))}
          </ul>
          {/* 동의 문구 원문(해시로 묶인 글이라 고쳐 쓰지 않음 — 글 검사 밖, D433) */}
          <details className="v2r-full" data-copy-ignore="" data-testid="v2r-consent-full">
            <summary>{R.fullText}</summary>
            {v.consents
              .filter((c) => c.enabled)
              .map((c) => (
                <div key={c.id}>
                  <strong>{c.title}</strong>
                  {c.body.map((b) => (
                    <p key={b}>{b}</p>
                  ))}
                </div>
              ))}
          </details>
          {v.scripts && (
            <details className="v2r-full" data-copy-ignore="" data-testid="v2r-script">
              <summary>{R.script}</summary>
              {v.scripts.map((s) => (
                <div key={s.cx_id} data-cx={s.cx_id}>
                  <strong data-role="name">{s.name}</strong>
                  {s.lines.map((l, i) => (
                    <p key={i}>{l}</p>
                  ))}
                  <p className="v2r-meta">{s.meta}</p>
                </div>
              ))}
            </details>
          )}
          <p className="v2r-note" data-copy="card-line" data-testid="v2r-price">
            {R.price}
          </p>
        </div>
      )}

      {v.removed && <Undo name={v.removed} onUndo={v.onUndo} />}

      <div className="v2r-foot" data-testid="v2r-foot">
        {blocked1 && (
          <p className="v2r-foot__why" data-copy="card-line" id="v2r-why" data-testid="v2r-blocked">
            {R.noBrokerWhy}
          </p>
        )}
        {step === 3 && !canSend && !v.sending && (
          <p className="v2r-foot__why" data-copy="card-line" id="v2r-why" data-testid="v2r-send-why">
            {!v.serverOn ? R.serverOff : R.needAgree}
          </p>
        )}
        {v.sendErr && (
          <p className="v2r-foot__err" role="alert" data-copy="card-line" data-testid="v2r-send-error">
            {v.sendErr}
          </p>
        )}
        <div className="v2r-foot__btns">
          {step > 1 && (
            <Button variant="glass" onClick={() => v.onStep(step - 1)} data-testid="v2r-prev">
              {R.back}
            </Button>
          )}
          {step < REQ_STEPS ? (
            <Button variant="primary" full onClick={() => v.onStep(step + 1)} disabled={nextBlocked} aria-describedby={blocked1 ? 'v2r-why' : undefined} data-testid="v2r-next">
              {R.next}
            </Button>
          ) : (
            <Button variant="primary" full onClick={v.onSend} disabled={!canSend} aria-describedby={!canSend ? 'v2r-why' : undefined} data-testid="v2r-send">
              {v.sending ? R.sending : R.payBtn}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Undo({ name, onUndo }: { name: string; onUndo: () => void }) {
  return (
    <div className="v2r-toast" role="status" data-testid="v2r-undo-toast">
      <span data-copy="card-line">
        <span data-role="name">{name}</span> {R.removed}
      </span>
      <button type="button" onClick={onUndo} data-testid="v2r-undo">
        {R.undo}
      </button>
    </div>
  );
}

/** 단지 줄 평수 고르기 후보: 담을 때 고른 평형 + 단지 마스터 추정 평형대 */
const bandsOf = (it: CheckCartItem, row: MasterRow | undefined) => [...new Set([...it.areas, ...Object.keys(row?.summary.est ?? {})])];

export default function CheckNewV2() {
  const cart = useAnalysisStore((s) => s.checkCart);
  const setCart = useAnalysisStore((s) => s.setCheckCart);
  const stored = useAnalysisStore((s) => s.checkDraft);
  const setDraft = useAnalysisStore((s) => s.setCheckDraft);
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  // 단계 = 주소 ?step=(뒤로·앞으로 가기 그대로). 주소에 없으면 로그인 왕복 때 둔 단계(처음 한 번) → 주소에 적음
  const [fallback] = useState(() => initialStep(window.location.search));
  const q = sp.get('step');
  const step = q ? clampStep(Number(q)) : fallback;
  useEffect(() => {
    if (!q) setSp({ step: String(step) }, { replace: true });
  }, [q, step, setSp]);
  const go = (n: number) => setSp({ step: String(n) });
  // A13d-3a 단계 기록(담긴 단지가 있을 때만) — 새 3단계는 옛 1·2·5단계 이름으로(D439)
  const hasCart = cart.length > 0;
  useEffect(() => {
    if (!hasCart) return;
    const name = step === 1 ? 'check_step_1' : step === 2 ? 'check_step_2' : 'check_step_5';
    void import('../../../lib/testEvents').then((m) => m.testEvent(name)).catch(() => {});
  }, [step, hasCart]);

  const { fields, load, money, retry } = useListupView();
  const counts = confirmCounts(fields);
  const data = load.status === 'ready' ? load.data : null;
  const result = useListupResult(fields, money, counts.confirmed ? data : null, null, []);
  // DS13-F F4(D613) 확인된 조건이 없으면 막지 않고 단지 기준 요청: 요청에 담는 값은 고른 단지·평형(2단계) + 이 화면에서 고른 사는 방식·언제쯤(선택)뿐.
  // 조건 프로필에는 쓰지 않음(이 세션 값 — reqModel NOCOND_KEY), n/m·색·예산은 요청·화면 모두 없음(예산 null)
  const noCond = counts.confirmed === 0;
  const [ncPick, setNcPick] = useState<NoCondPick>(() => readNoCond());
  const pickNoCond = (p: NoCondPick) => {
    setNcPick(p);
    writeNoCond(p);
  };
  const confirmed = useMemo(() => confirmedProfile(fields), [fields]);
  const profile = useMemo<ConfirmedProfile>(() => requestProfile(noCond, ncPick, confirmed, (w) => moveInFromChoice(w, today())), [noCond, ncPick, confirmed]);
  // 요청 엔진은 화면이 그려진 뒤 받는다(D437)
  const [eng, setEng] = useState<Engine | null>(null);
  const [engFail, setEngFail] = useState(false);
  useEffect(() => {
    let alive = true;
    import('./reqEngine').then(
      (m) => alive && setEng(m),
      () => alive && setEngFail(true),
    );
    return () => {
      alive = false;
    };
  }, []);

  // 임시 저장(옛 요청 화면과 같은 store v19 checkDraft) — 담긴 단지 줄만 맞춤
  const draft: CheckDraft = stored ?? emptyCheckDraft(new Date().toISOString());
  const cartIds = cart.map((x) => x.cx_id).join('|');
  useEffect(() => {
    const base = useAnalysisStore.getState().checkDraft ?? emptyCheckDraft(new Date().toISOString());
    const synced = syncDraftCart(base, cartIds ? cartIds.split('|') : []);
    if (synced !== base || !useAnalysisStore.getState().checkDraft) useAnalysisStore.getState().setCheckDraft({ ...synced, updated_at: new Date().toISOString() });
  }, [cartIds]);
  const patch = (p: Partial<CheckDraft>) => setDraft({ ...draft, ...p, updated_at: new Date().toISOString() });

  const toggles = useMemo(() => (eng ? eng.normalizeToggles(draft.toggles) : null), [eng, draft.toggles]);
  const all = useMemo(() => (eng ? eng.buildQuestions(profile, today()) : []), [eng, profile]);
  const offKey = draft.off.join(',');
  const questions = useMemo(() => (eng ? eng.applyOff(all, offKey ? offKey.split(',') : []) : []), [eng, all, offKey]);
  const budgetMan = money && !noCond ? money.lowMan : null;

  const rows = useMemo(() => (data ? new Map(data.master.complexes.map((r) => [r.cx_id, r])) : null), [data]);
  // 단지마다 물어볼 사무소 수(중개사무소 자료는 엔진 묶음이 받음)
  const cartKey = cart.map((x) => `${x.cx_id}:${x.areas[0] ?? ''}`).join('|');
  const [picks, setPicks] = useState<{ key: string; map: Map<string, number> } | null>(null);
  const [picksFail, setPicksFail] = useState(false);
  useEffect(() => {
    if (!eng || !rows || !cart.length) return;
    let alive = true;
    eng.loadPicks(cart, rows).then(
      (map) => alive && setPicks({ key: cartKey, map }),
      () => alive && setPicksFail(true),
    );
    return () => {
      alive = false;
    };
    // 담긴 단지가 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eng, rows, cartKey]);
  const pickMap = picks && picks.key === cartKey ? picks.map : null;

  // 대본(단지마다 1장 — 사무소 이름은 글 밖) + 확인 번호(서버가 같은 함수로 다시 계산 — D368)
  const scriptKey = JSON.stringify([cartKey, toggles, budgetMan, questions.map((q) => q.id), profile]);
  const [scripts, setScripts] = useState<{ key: string; list: Awaited<ReturnType<Engine['scriptsOf']>> } | null>(null);
  useEffect(() => {
    if (!eng || !toggles || !cart.length) return;
    let alive = true;
    void eng.scriptsOf({ cart, profile, toggles, budgetMan, questions }).then((list) => alive && setScripts({ key: scriptKey, list }));
    return () => {
      alive = false;
    };
    // 대본 입력이 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eng, scriptKey]);
  const scriptList = scripts && scripts.key === scriptKey ? scripts.list : null;
  const hashMap = scriptList ? new Map(scriptList.map((s) => [s.cx_id, s.hash])) : null;

  const [memos, setMemos] = useState<Record<string, string>>(() => readMemos());
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{ item: CheckCartItem; index: number } | null>(null);
  useEffect(() => {
    if (!removed) return;
    const t = setTimeout(() => setRemoved(null), 3000);
    return () => clearTimeout(t);
  }, [removed]);

  const consent = eng?.CHECK_TEXTS.consent;
  const consents: ReqConsent[] = (consent?.items ?? []).filter((i) => i.phase === 'P0').map((i) => ({ id: i.id, title: i.title, required: i.required, enabled: i.enabled, body: i.body }));
  const serverOn = serverFlagOn();

  const send = async () => {
    if (!hashMap || !eng || !toggles) return;
    setSending(true);
    setSendErr(null);
    const ids = consents.filter((c) => c.enabled && checked[c.id]).map((c) => c.id);
    const r = await eng.sendRequest({ cart, profile, toggles, budgetMan, questions }, hashMap, ids);
    setSending(false);
    if (r.kind === 'login') {
      // 로그인 뒤 같은 단계로(돌아갈 주소는 경로만 허용 — 단계는 이 세션에 둠)
      rememberStep(3);
      navigate(`/login?next=${encodeURIComponent('/check/new')}`);
    } else if (r.kind === 'error') setSendErr(R.err[r.code] ?? R.err.OTHER!);
    else {
      const st = useAnalysisStore.getState();
      const d = st.checkDraft ?? emptyCheckDraft(new Date().toISOString());
      st.setCheckDraft({ ...d, submitted_id: r.id, updated_at: new Date().toISOString() });
      void import('../../../lib/testEvents').then((m) => m.testEvent('check_submit')).catch(() => {});
      navigate(`/pay/${encodeURIComponent(r.id)}`);
    }
  };

  const typeName = (t: string | undefined) => (t === 'officetel' ? plain.profile.types.officetel : plain.profile.types.apartment);
  // DS14-C C4-5 최근 3개월 거래가 없으면 머리줄 가격 = "추정 ○억대"(목록 카드와 같은 값 — 늦게 받는 파일, 판정·보낼 값에는 넣지 않음)
  const est = useEstCard();
  const cx: ReqCx[] = cart.map((it) => {
    const li = result?.items.find((x) => x.cx_id === it.cx_id);
    const ex = li ? undefined : result?.excluded.find((x) => x.cx_id === it.cx_id);
    const m = li ? li.metCount + li.unmetCount + li.unknownCount : 0;
    return {
      cx_id: it.cx_id,
      url_id: it.url_id,
      name: it.name,
      typeLabel: typeName(li?.type ?? ex?.type ?? rows?.get(it.cx_id)?.type),
      match: li ? { n: li.metCount, m } : null,
      brokers: pickMap ? (pickMap.get(it.cx_id) ?? 0) : null,
      bands: bandsOf(it, rows?.get(it.cx_id)),
      area: it.areas[0] ?? null,
      // DS14-A A3-1(D624) 머리줄 동 · 가격 = 단지 사이드바 요약 탭과 같은 자료 함수(최근 3개월 거래가 없으면 "최근 거래 없음")
      head: rows ? withEst(complexHeadLine(rows.get(it.cx_id), it.areas, tradesAsOf(data?.master.data_as_of, rows.get(it.cx_id)?.type)), estTextOf(est, it.cx_id, undefined, it.areas)) : undefined,
    };
  });
  const state: CheckNewV2ViewProps['state'] = load.status === 'error' || picksFail || engFail ? 'fail' : !pickMap ? 'loading' : 'ready';

  return (
    <CheckNewV2View
      step={step}
      cx={cx}
      state={state}
      questions={all.map((q) => ({ id: q.id, on: !!eng && (eng.isLockedQuestion(q.id) || !draft.off.includes(q.id)), locked: !!eng && eng.isLockedQuestion(q.id) }))}
      toggles={eng && toggles ? eng.TOGGLES.filter((t) => !t.locked).map((t) => ({ id: t.id, on: toggles[t.id] })) : []}
      memos={memos}
      scripts={scriptList ? scriptList.map((s) => ({ cx_id: s.cx_id, name: cart.find((c) => c.cx_id === s.cx_id)?.name ?? '', lines: s.lines, meta: `${s.version} · ${s.hash.slice(0, 8)}` })) : null}
      consents={consents}
      draft={consent?.status === 'draft'}
      checked={checked}
      serverOn={serverOn}
      sending={sending}
      sendErr={sendErr}
      removed={removed?.item.name ?? null}
      onStep={go}
      onRemove={(id) => {
        const index = cart.findIndex((x) => x.cx_id === id);
        if (index >= 0) setRemoved({ item: cart[index]!, index });
        setCart(removeFromCart(cart, id));
      }}
      onUndo={() => {
        // 리스트 담기 시트와 같은 되돌리기(원래 자리, 5곳 상한 — domain/checkCart 규칙)
        const now = useAnalysisStore.getState().checkCart;
        if (removed && !now.some((c) => c.cx_id === removed.item.cx_id) && now.length < CHECK_CART_MAX) {
          const next = [...now];
          next.splice(Math.min(removed.index, next.length), 0, removed.item);
          setCart(next);
        }
        setRemoved(null);
      }}
      onArea={(id, b) => setCart(setCartArea(cart, id, b))}
      onQuestion={(id, on) => patch({ off: on ? draft.off.filter((x) => x !== id) : [...draft.off, id as CheckDraft['off'][number]] })}
      onToggle={(id, on) => patch({ toggles: { ...draft.toggles, [id]: on } })}
      onMemo={(id, t) => {
        const ok = writeMemo(id, t);
        if (ok) setMemos(readMemos());
        return ok;
      }}
      onCheck={(id, on) => setChecked((c) => ({ ...c, [id]: on }))}
      onSend={() => void send()}
      onRetry={retry}
      noCond={noCond ? { pick: ncPick, onPick: pickNoCond } : null}
    />
  );
}
