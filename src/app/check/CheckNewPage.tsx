/**
 * A09a-2 `/check/new` 확인 요청(보내기 전까지 — 서버 없음). 단계 `?step=1..5`(뒤로 가기로 이전 단계, 개인 값은 주소에 넣지 않음).
 * 1 단지·평형(담긴 1~5곳, 평형 고르기·빼기, 단지마다 사무소 선정 결과 수) → 2 물어볼 것(buildQuestions, 매물 유무 잠김) →
 * 3 말할 것/말하지 않을 것(스위치, 잠긴 4개) → 4 대본 미리보기(단지별 사무소 목록 · 대본 1장 전문 · 버전 · 확인 번호 앞 8자리) →
 * 5 동의와 보내기(동의 문구 초안 · **보내기 버튼 비활성** · 결제 준비 중).
 * **네트워크 요청을 보내지 않는다**: 보낼 값(buildPayload)은 개발 모드에서만 접힌 칸에 보여 줄 뿐이다. 읽는 자료는 다른 화면과 같은 같은 출처 정적 파일
 * (단지 마스터·중개사무소·인접 동·규칙·금리·상품 — 들어올 때 한 번)뿐이다.
 * 임시 저장은 store v19 `checkDraft`(이 기기에만). 평형 선택·빼기는 `checkCart`(리스트·상세와 같은 저장소).
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAnalysisStore } from '../../store/analysis';
import { useIntakeView } from '../../lib/intakeStore';
import { confirmedProfile } from '../../domain/intakeProfile';
import { removeFromCart, setCartArea, type CheckCartItem } from '../../domain/checkCart';
import { emptyCheckDraft, syncDraftCart, type CheckDraft } from '../../domain/checkDraft';
import { gangnamLoaders } from '../../data/loadGangnam';
import { dongNameOf } from '../../domain/dongNames';
import type { MasterRow } from '../../data/complexMaster';
import { applyOff, buildQuestions, CHECK_TEXTS, isLockedQuestion, questionDef, type CheckQuestion, type QuestionId } from '../../engine/check/questions';
import { normalizeToggles, sentenceOf, TOGGLES, type ToggleId, type Toggles } from '../../engine/check/toggles';
import { buildCheckScript, type CheckScript } from '../../engine/check/script';
import { selectForCheck, type SelectedBroker } from '../../engine/brokers/selectForCheck';
import { bandName } from '../../engine/shared/bandNames';
import { APP_PATHS, PAGE_TITLES } from '../copy';
import { masterLoader } from '../listup/loadListupData';
import { confirmCounts, useListupMoney } from '../listup/useListup';
import { buildPayload, payloadScriptHashes } from './buildPayload';
import { serverSubmitOn, submitCheck, submitErrorText } from './submitCheck';
import type { TestEventName } from '../../shared/testEvents';
/** A13d-3a 기록 조각은 늦게 받는다(정적 import면 첫 화면 묶음의 미리 받기 목록에 이름이 늘어남 — `/` 변화 0) */
const testEvent = (n: TestEventName) => void import('../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});
import { CHECK_COPY as C } from './checkCopy';

const STEPS = 5;
const today = () => new Date().toISOString().slice(0, 10);
const NO_OPT_OUT: ReadonlySet<string> = new Set();
const NO_CALLS: ReadonlyMap<string, { today: number; week: number }> = new Map();

function Title() {
  return (
    <h1 className="text-xl font-bold" data-testid="page-title">
      {PAGE_TITLES.checkNew}
    </h1>
  );
}

function Empty({ title, body, to, label, testId }: { title: string; body: string; to: string; label: string; testId: string }) {
  return (
    <section className="space-y-3" data-testid="check-page">
      <Title />
      <div className="space-y-2 rounded-card border border-border p-4" data-testid={testId}>
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-ink-sub">{body}</p>
        <Link to={to} className="inline-flex min-h-11 items-center rounded-control bg-primary px-4 text-sm font-semibold text-white">
          {label}
        </Link>
      </div>
    </section>
  );
}

function StepNav({ step }: { step: number }) {
  return (
    <ol className="flex flex-wrap gap-1 text-xs" aria-label="확인 요청 단계" data-testid="check-steps">
      {C.steps.map((s, i) => (
        <li
          key={s}
          aria-current={i + 1 === step ? 'step' : undefined}
          className={`rounded-control border px-2 py-1 ${i + 1 === step ? 'border-primary font-semibold text-primary-ink' : 'border-border text-ink-sub'}`}
        >
          {i + 1}. {s}
        </li>
      ))}
    </ol>
  );
}

/** 단지·평형 → 확인된 조건으로 만든 대본(단지마다 1장 — 사무소 이름은 글에 없음) */
function useScripts(items: readonly CheckCartItem[], profile: ReturnType<typeof confirmedProfile>, toggles: Toggles, budgetMan: number | null, questions: readonly CheckQuestion[]) {
  const scripts = useMemo(
    () => new Map(items.map((it) => [it.cx_id, buildCheckScript({ cxName: it.name, areaBand: it.areas[0] ?? null, profile, toggles, budgetMan, questions })])),
    [items, profile, toggles, budgetMan, questions],
  );
  const [hashes, setHashes] = useState<{ key: Map<string, CheckScript>; map: Map<string, string> } | null>(null);
  useEffect(() => {
    let alive = true;
    // P1-1(D368): 단지 대본 해시는 보낼 값 칸으로(서버가 같은 함수로 다시 계산) — 대본 글은 같은 입력에서 만든 것
    void payloadScriptHashes({ items: items.map((it) => ({ cxId: it.cx_id, area: it.areas[0] ?? null })), profile, budgetMan, toggles, questions, scriptVersion: CHECK_TEXTS.script.version }).then(
      (map) => alive && setHashes({ key: scripts, map }),
    );
    return () => {
      alive = false;
    };
  }, [scripts]);
  return { scripts, hashes: hashes && hashes.key === scripts ? hashes.map : null };
}

export default function CheckNewPage() {
  const cart = useAnalysisStore((s) => s.checkCart);
  const setCart = useAnalysisStore((s) => s.setCheckCart);
  const stored = useAnalysisStore((s) => s.checkDraft);
  const setDraft = useAnalysisStore((s) => s.setCheckDraft);
  const { fields } = useIntakeView();
  const [sp, setSp] = useSearchParams();
  const rawStep = Number(sp.get('step') ?? '1');
  const step = Number.isInteger(rawStep) && rawStep >= 1 && rawStep <= STEPS ? rawStep : 1;
  const master = masterLoader.useData(cart.length > 0);
  const brokers = gangnamLoaders.brokers.useData(cart.length > 0);
  const adj = gangnamLoaders.bjdAdjacency.useData(cart.length > 0);
  const money = useListupMoney(fields);
  const profile = useMemo(() => confirmedProfile(fields), [fields]);
  const counts = confirmCounts(fields);

  // 임시 저장: 없으면 만들고, 담긴 단지가 바뀌면 그 단지 줄만 맞춤, 지나온 단계 기록
  const draft: CheckDraft = stored ?? emptyCheckDraft(new Date().toISOString());
  const cartIds = cart.map((x) => x.cx_id).join('|');
  useEffect(() => {
    const base = useAnalysisStore.getState().checkDraft ?? emptyCheckDraft(new Date().toISOString());
    const synced = syncDraftCart(base, cartIds ? cartIds.split('|') : []);
    const reached = Math.max(synced.reached, step);
    if (synced !== base || reached !== base.reached || !useAnalysisStore.getState().checkDraft)
      useAnalysisStore.getState().setCheckDraft({ ...synced, reached, updated_at: new Date().toISOString() });
  }, [cartIds, step]);
  // A13d-3a 단계 기록(담긴 단지가 있을 때만 — 빈 화면은 단계가 아님)
  const hasCart = cart.length > 0;
  useEffect(() => {
    if (hasCart) testEvent(`check_step_${step}` as TestEventName);
  }, [step, hasCart]);
  const patchDraft = (p: Partial<CheckDraft>) => setDraft({ ...draft, ...p, updated_at: new Date().toISOString() });

  const toggles = useMemo(() => normalizeToggles(draft.toggles), [draft.toggles]);
  const allQuestions = useMemo(() => buildQuestions(profile, today()), [profile]);
  const offKey = draft.off.join(',');
  const questions = useMemo(() => applyOff(allQuestions, offKey ? offKey.split(',') : []), [allQuestions, offKey]);
  const budgetMan = money ? money.lowMan : null;
  const { scripts, hashes } = useScripts(cart, profile, toggles, budgetMan, questions);

  const rows = useMemo(() => (master.status === 'ready' ? new Map(master.data.complexes.map((r) => [r.cx_id, r])) : null), [master]);
  const picks = useMemo(() => {
    if (!rows || brokers.status !== 'ready') return null;
    const adjacency = adj.status === 'ready' ? adj.data.adjacency : {};
    return new Map(
      cart.map((it) => {
        const row = rows.get(it.cx_id);
        const r = row ? selectForCheck({ cx: row, brokers: brokers.data.brokers, adjacency, optOut: NO_OPT_OUT, callCounts: NO_CALLS }) : { selected: [] as SelectedBroker[], skipped: [] };
        return [it.cx_id, r.selected] as const;
      }),
    );
  }, [rows, brokers, adj, cart]);

  if (!cart.length) return <Empty title={C.emptyCartTitle} body={C.emptyCartBody} to={APP_PATHS.list} label={C.toList} testId="check-empty-cart" />;
  if (counts.confirmed === 0) return <Empty title={C.noConfirmedTitle} body={C.noConfirmedBody} to={APP_PATHS.profile} label={C.toProfile} testId="check-empty-profile" />;

  const go = (n: number) => setSp({ step: String(n) });
  const blocked = step === 1 && (!picks || cart.some((it) => (picks.get(it.cx_id)?.length ?? 0) === 0));

  return (
    <section className="space-y-4 pb-8" data-testid="check-page" data-step={step}>
      <Title />
      <StepNav step={step} />
      <p className="text-xs text-ink-sub" data-testid="check-step-label">
        {C.stepLabel(step, STEPS)}
      </p>
      {master.status === 'error' || brokers.status === 'error' ? (
        <p className="text-sm text-warn-text">{C.loadFail}</p>
      ) : !picks ? (
        <p className="text-sm text-ink-sub" aria-busy="true" data-testid="check-loading">
          {C.loading}
        </p>
      ) : (
        <div data-testid="check-ready">
          {step === 1 && <Step1 cart={cart} rows={rows!} picks={picks} onArea={(id, a) => setCart(setCartArea(cart, id, a))} onRemove={(id) => setCart(removeFromCart(cart, id))} />}
          {step === 2 && <Step2 all={allQuestions} off={draft.off} onToggle={(id, on) => patchDraft({ off: on ? draft.off.filter((x) => x !== id) : [...draft.off, id] })} />}
          {step === 3 && <Step3 toggles={toggles} profile={profile} budgetMan={budgetMan} onToggle={(id, on) => patchDraft({ toggles: { ...draft.toggles, [id]: on } })} />}
          {step === 4 && <Step4 cart={cart} picks={picks} scripts={scripts} hashes={hashes} />}
          {step === 5 && <Step5 cart={cart} hashes={hashes} profile={profile} budgetMan={budgetMan} toggles={toggles} questions={questions} />}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        {step > 1 ? (
          <button type="button" onClick={() => go(step - 1)} className="inline-flex min-h-11 items-center rounded-control border border-border px-4 text-sm" data-testid="check-prev">
            {C.prev}
          </button>
        ) : (
          <span />
        )}
        {step < STEPS && (
          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              disabled={blocked}
              aria-describedby={blocked ? 'check-blocked-why' : undefined}
              onClick={() => go(step + 1)}
              className="inline-flex min-h-11 items-center rounded-control bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
              data-testid="check-next"
            >
              {C.next}
            </button>
            {blocked && picks && (
              <p id="check-blocked-why" className="text-xs text-warn-text" data-testid="check-blocked">
                {C.blockedNext}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function bandChoices(it: CheckCartItem, row: MasterRow | undefined): string[] {
  return [...new Set([...it.areas, ...Object.keys(row?.summary.est ?? {})])];
}

function Step1({ cart, rows, picks, onArea, onRemove }: { cart: readonly CheckCartItem[]; rows: ReadonlyMap<string, MasterRow>; picks: ReadonlyMap<string, SelectedBroker[]>; onArea: (id: string, a: string) => void; onRemove: (id: string) => void }) {
  return (
    <div className="space-y-3">
      <p className="text-sm">{C.s1Lead}</p>
      <ul className="space-y-3">
        {cart.map((it) => {
          const n = picks.get(it.cx_id)?.length ?? 0;
          const choices = bandChoices(it, rows.get(it.cx_id));
          const selId = `check-area-${it.url_id}`;
          return (
            <li key={it.cx_id} className="space-y-2 rounded-card border border-border p-3" data-testid="check-cx" data-cx={it.cx_id}>
              <p className="font-medium" data-role="name">
                {it.name}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {choices.length > 0 && (
                  <>
                    <label htmlFor={selId} className="text-sm">
                      {C.area}
                    </label>
                    <select id={selId} className="min-h-11 rounded-control border border-border px-2" value={it.areas[0] ?? ''} onChange={(e) => onArea(it.cx_id, e.target.value)} data-testid="check-area">
                      {!it.areas[0] && <option value="">-</option>}
                      {choices.map((a) => (
                        <option key={a} value={a}>
                          {bandName(a)}
                        </option>
                      ))}
                    </select>
                  </>
                )}
                <button type="button" onClick={() => onRemove(it.cx_id)} className="inline-flex min-h-11 items-center px-2 text-sm underline" data-testid="check-remove">
                  {C.remove}
                </button>
              </div>
              {n > 0 ? (
                <p className="text-sm text-ink-sub" data-testid="check-broker-summary">
                  {C.brokerSummary(n)}
                </p>
              ) : (
                <p className="text-sm text-warn-text" data-testid="check-broker-none">
                  {C.brokerNone}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Step2({ all, off, onToggle }: { all: readonly CheckQuestion[]; off: readonly string[]; onToggle: (id: QuestionId, on: boolean) => void }) {
  return (
    <div className="space-y-3">
      <p className="text-sm">{C.s2Lead}</p>
      <ul className="space-y-2" data-testid="check-questions">
        {all.map((q) => {
          const d = questionDef(q.id);
          const locked = isLockedQuestion(q.id);
          const on = locked || !off.includes(q.id);
          const id = `check-q-${q.id}`;
          return (
            <li key={q.id} className="flex items-start gap-2 rounded-card border border-border p-3" data-testid="check-question" data-q={q.id} data-auto={q.auto ? '1' : undefined}>
              <input id={id} type="checkbox" className="mt-1 h-5 w-5" checked={on} disabled={locked} aria-describedby={locked ? `${id}-note` : undefined} onChange={(e) => onToggle(q.id, e.target.checked)} />
              <div className="space-y-0.5">
                <label htmlFor={id} className="font-medium">
                  {d.label}
                </label>
                <p className="text-sm text-ink-sub">{d.script}</p>
                {locked && d.locked_note && (
                  <p id={`${id}-note`} className="text-xs text-ink-sub">
                    {d.locked_note}
                  </p>
                )}
                {q.auto && (
                  <p className="text-xs text-primary-ink" data-testid="check-question-auto">
                    {C.autoAdded}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Step3({ toggles, profile, budgetMan, onToggle }: { toggles: Toggles; profile: ReturnType<typeof confirmedProfile>; budgetMan: number | null; onToggle: (id: ToggleId, on: boolean) => void }) {
  return (
    <div className="space-y-3">
      <p className="text-sm">{C.s3Lead}</p>
      <ul className="space-y-2" data-testid="check-toggles">
        {TOGGLES.map((t) => {
          const id = `check-t-${t.id}`;
          const sentence = t.locked ? null : sentenceOf(t.id, profile, budgetMan);
          const on = !t.locked && toggles[t.id];
          const note = t.locked ? C.lockedNote : !sentence ? C.unconfirmedNote : on ? C.previewLine(sentence) : C.offNote;
          return (
            <li key={t.id} className={`flex items-start gap-2 rounded-card border border-border p-3 ${t.locked ? 'bg-surface text-ink-sub' : ''}`} data-testid="check-toggle" data-t={t.id} data-locked={t.locked ? '1' : undefined}>
              <input id={id} type="checkbox" className="mt-1 h-5 w-5" checked={on} disabled={t.locked} aria-describedby={`${id}-note`} onChange={(e) => onToggle(t.id, e.target.checked)} />
              <div className="space-y-0.5">
                <label htmlFor={id} className="font-medium">
                  {t.label}
                </label>
                <p id={`${id}-note`} className="text-sm" data-testid="check-toggle-note">
                  {note}
                </p>
                {t.id === 'budget' && (
                  <p className="text-xs text-ink-sub" data-testid="check-budget-stored">
                    {C.budgetStoredNote}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Step4({ cart, picks, scripts, hashes }: { cart: readonly CheckCartItem[]; picks: ReadonlyMap<string, SelectedBroker[]>; scripts: ReadonlyMap<string, CheckScript>; hashes: ReadonlyMap<string, string> | null }) {
  return (
    <div className="space-y-4">
      <p className="text-sm">{C.s4Lead}</p>
      <p className="text-sm text-ink-sub">{C.sameScript}</p>
      {cart.map((it) => {
        const s = scripts.get(it.cx_id)!;
        const h = hashes?.get(it.cx_id) ?? null;
        return (
          <section key={it.cx_id} className="space-y-2 rounded-card border border-border p-3" data-testid="check-script-cx" data-cx={it.cx_id}>
            <h2 className="font-semibold" data-role="name">
              {it.name}
              {it.areas[0] ? ` · ${bandName(it.areas[0])}` : ''}
            </h2>
            <ul className="space-y-1 text-sm" data-testid="check-brokers">
              {(picks.get(it.cx_id) ?? []).map((b) => (
                <li key={b.reg_no} data-testid="check-broker">
                  <span className="font-medium" data-role="name">
                    {b.name}
                  </span>{' '}
                  <span className="text-ink-sub">{C.brokerRow(dongNameOf(b.bjd_code) ?? b.bjd_code, b.dist_m)}</span>
                </li>
              ))}
            </ul>
            <h3 className="text-sm font-semibold">{C.scriptTitle}</h3>
            <div className="space-y-1 rounded-control bg-surface p-3 text-sm" data-testid="check-script">
              {s.lines.map((l, i) => (
                <p key={i}>{l.text}</p>
              ))}
            </div>
            <p className="text-xs text-ink-muted" data-testid="check-script-meta">
              {C.scriptVersion(s.version)} · {h ? C.scriptHash(h.slice(0, 8)) : C.hashing}
            </p>
          </section>
        );
      })}
    </div>
  );
}

function Step5({
  cart,
  hashes,
  profile,
  budgetMan,
  toggles,
  questions,
}: {
  cart: readonly CheckCartItem[];
  hashes: ReadonlyMap<string, string> | null;
  profile: ReturnType<typeof confirmedProfile>;
  budgetMan: number | null;
  toggles: Toggles;
  questions: readonly CheckQuestion[];
}) {
  const consent = CHECK_TEXTS.consent;
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const items = consent.items.filter((i) => i.phase === 'P0');
  const serverOn = serverSubmitOn();
  const makePayload = () =>
    hashes
      ? buildPayload({ items: cart.map((it) => ({ cxId: it.cx_id, area: it.areas[0] ?? null, scriptHash: hashes.get(it.cx_id)! })), profile, budgetMan, toggles, questions, scriptVersion: CHECK_TEXTS.script.version })
      : null;
  const payload = import.meta.env.DEV ? makePayload() : null;
  // A08-3: VITE_SERVER_ENABLED='true'일 때만 보냄(아니면 지금처럼 비활성 — 이 기기에만)
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState<string | null>(null);
  const requiredOk = items.filter((i) => i.required && i.enabled).every((i) => checked[i.id]);
  const canSend = serverOn && requiredOk && !!hashes && cart.length > 0 && !sending;
  const send = async () => {
    const p = makePayload();
    if (!p) return;
    setSending(true);
    setSendErr(null);
    const consentIds = items.filter((i) => i.enabled && checked[i.id]).map((i) => i.id);
    const r = await submitCheck(p, consentIds);
    setSending(false);
    if (r.kind === 'login') navigate(`${APP_PATHS.login}?next=${encodeURIComponent(APP_PATHS.checkNew)}`);
    else if (r.kind === 'error') setSendErr(submitErrorText(r.code));
    else {
      const st = useAnalysisStore.getState();
      const d = st.checkDraft ?? emptyCheckDraft(new Date().toISOString());
      st.setCheckDraft({ ...d, submitted_id: r.id, updated_at: new Date().toISOString() });
      testEvent('check_submit');
      navigate(`${APP_PATHS.me}/requests/${r.id}`);
    }
  };
  return (
    <div className="space-y-4">
      {consent.status === 'draft' && (
        <p role="note" className="rounded-control border border-warn-text px-3 py-2 text-sm font-semibold text-warn-text" data-testid="check-draft-band">
          {C.draftBand}
        </p>
      )}
      <ul className="space-y-3" data-testid="check-consents">
        {items.map((it) => {
          const id = `check-c-${it.id}`;
          return (
            <li key={it.id} className="space-y-1 rounded-card border border-border p-3" data-testid="check-consent" data-c={it.id}>
              <div className="flex items-start gap-2">
                <input
                  id={id}
                  type="checkbox"
                  className="mt-1 h-5 w-5"
                  disabled={!it.enabled}
                  checked={Boolean(checked[it.id])}
                  aria-describedby={`${id}-body`}
                  onChange={(e) => setChecked((c) => ({ ...c, [it.id]: e.target.checked }))}
                />
                <label htmlFor={id} className="font-medium">
                  {it.title} <span className="text-xs text-ink-sub">{it.required ? C.consentRequired : C.consentOptional}</span>
                </label>
              </div>
              <div id={`${id}-body`} className="space-y-0.5 pl-7 text-sm text-ink-sub">
                {it.body.map((b) => (
                  <p key={b}>{b}</p>
                ))}
                {!it.enabled && <p className="text-xs">{C.consentLater}</p>}
                <p className="text-xs">{it.withdraw}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-ink-sub" data-testid="check-pay">
        {C.payPreparing}
      </p>
      <div className="space-y-1">
        <button
          type="button"
          disabled={!canSend}
          onClick={() => void send()}
          aria-describedby="check-send-why"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
          data-testid="check-send"
          data-server={serverOn ? 'on' : 'off'}
        >
          {sending ? C.sending : C.send}
        </button>
        <p id="check-send-why" className="text-xs text-ink-sub" data-testid="check-send-why">
          {serverOn ? (requiredOk ? C.sendTesterOnly : C.sendNeedConsent) : C.sendDisabled}
        </p>
        {sendErr && (
          <p role="alert" className="text-sm text-warn-text" data-testid="check-send-error">
            {sendErr}
          </p>
        )}
      </div>
      {import.meta.env.DEV && payload && (
        <details className="rounded-card border border-border p-3 text-xs" data-testid="check-dev-payload">
          <summary className="cursor-pointer">{C.devPayload}</summary>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all">{JSON.stringify(payload, null, 2)}</pre>
        </details>
      )}
    </div>
  );
}
