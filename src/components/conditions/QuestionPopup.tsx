/**
 * P40 D 빈 칸 팝업(최대 3문항, 0-C·D57). 가운데 카드 대화상자: 위에 진행 "1/3"(문항이 적으면 그 수)·오른쪽 위 닫기,
 * 본문 질문 한 줄 + 선택지 단추(세로, 5개 이하) + '잘 모르겠어요', 아래 [이전](첫 문항에서는 숨김) · 진행 점 · [나중에].
 * - 선택지를 누르면 바로 다음 문항(여러 개 고르는 항목만 [다음]).
 * - 답마다 규칙표(domain/deriveConditions)가 돌고 빈 칸을 다시 고른다(domain/pickQuestions). 분모는 줄기만 하고 늘지 않는다. 4번째 문항은 없다.
 * - 끝 화면: "조건 n개를 채웠어요" + StatTile 2개(내가 답함·답에서 정함) + 접힌 "답에서 정한 것 보기"(이유 문장) + [지도 보기]·[내 조건 전부 보기].
 *   판정에 필요한 빈 칸이 남으면 "아직 비어 있는 조건 k개"와 [나중에 채우기]만.
 * - 닫기·Esc·[나중에]: 받은 답은 이미 저장돼 있다. 첫 방문 자동 팝업은 다시 저절로 열지 않는다(uiPrefs firstVisitDismissed).
 * - role="dialog"·aria-modal·제목 연결·포커스 가두기, 닫으면 연 단추로 포커스(lib/conditionUiStore). 넘김 효과 없음(움직임 줄이기와 같음).
 * 항목 이름·질문·선택지는 domain/conditionForm, 문구는 lib/conditionCopy.
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { BUDGET_KEY, UNKNOWN_OPTION_LABEL, askAnswerValue, conditionDef, type ConditionDef } from '../../domain/conditionForm';
import { defaultsKept, emptyNeeded, pickQuestions, MAX_QUESTIONS } from '../../domain/pickQuestions';
import { isEmptyField, type Patch } from '../../domain/deriveConditions';
import { applyConditionChanges, ensureProfile, useConditionProfile } from '../../lib/conditionProfileStore';
import { closeQuestionPopup, markBudgetPopupClosed, openConditionPanel, skipQuestion, useConditionUi, type PopupReason } from '../../lib/conditionUiStore';
import { BUDGET_AI_NOTE, POPUP_COPY } from '../../lib/conditionCopy';
import MoneyInput from '../form/MoneyInput';
import { useUiPrefs } from '../../store/uiPrefs';
import StatTile from '../dash/StatTile';
import Accordion from '../dash/Accordion';
import PurposeCards from './PurposeCards';
import { PURPOSE_COPY } from '../../lib/purposeCopy';
import { setPurposeWithPreselect } from '../../lib/purposeStore';
import { useAnalysisStore } from '../../store/analysis';
import type { Purpose } from '../../domain/purpose';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** 지금 프로필 값이 이 선택지인가(이전으로 돌아왔을 때 고른 표시) */
function pickedOf(def: ConditionDef, value: unknown): string[] {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) return value.map(String);
  if (def.key === 'funding.totalAssetsMan') return [];
  return [String(value)];
}

export interface QuestionPopupProps {
  reason: PopupReason;
  /** P53 맨 앞 목적 단계(첫 방문 자동 팝업, 첫 방문에 링크로 들어온 경우). 넘김 단추 없음 — '아직 안 정함'이 그 역할 */
  purpose?: boolean;
}

export default function QuestionPopup({ reason, purpose: withPurpose = false }: QuestionPopupProps) {
  const auto = reason !== 'manual';
  // P41 A-1: 첫 방문 자동 팝업만 기본값인 활용 방식도 묻는다(활용 방식 → 보유 자산 → 대출)
  const firstVisit = reason === 'first';
  const profile = useConditionProfile();
  // 처음 연 순간의 빈 칸(이후 답마다 다시 고른다)
  const [steps, setSteps] = useState<string[]>(() =>
    pickQuestions(ensureProfile(), MAX_QUESTIONS, { auto, firstVisit, skipped: useConditionUi.getState().skipped }).map((d) => d.key),
  );
  const [denom, setDenom] = useState(steps.length);
  const [idx, setIdx] = useState(0);
  // P53 1단계 목적(고른 뒤 예산 단계로). 링크로 목적이 들어왔으면 그 카드가 미리 골라져 있다(단계는 건너뛰지 않음)
  const [purposeStage, setPurposeStage] = useState(withPurpose);
  const [picked, setPicked] = useState<Purpose | null>(() => {
    const p = useAnalysisStore.getState().purpose;
    return p === 'unset' ? null : p;
  });
  const [done, setDone] = useState(!withPurpose && steps.length === 0);

  /** 목적 단계 [다음]: 목적 저장 + 활용 방식 미리 고르기(D176) → 빈 칸을 다시 골라 예산 단계로 */
  const purposeNext = () => {
    if (!picked) return;
    setPurposeWithPreselect(picked);
    const next = pickQuestions(ensureProfile(), MAX_QUESTIONS, { auto, firstVisit, skipped: useConditionUi.getState().skipped }).map((d) => d.key);
    setSteps(next);
    setDenom(next.length);
    setIdx(0);
    setPurposeStage(false);
    if (next.length === 0) setDone(true);
  };
  const [answered, setAnswered] = useState<string[]>([]);
  const [derived, setDerived] = useState<Record<string, Patch>>({});
  const [multi, setMulti] = useState<string[] | null>(null);
  const [manual, setManual] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const close = () => {
    useUiPrefs.getState().setFirstVisitDismissed(true);
    // P46 D111: 예산이 비어 있으면 이번 세션에는 저절로 다시 열지 않는다(새 세션에는 다시 열림 — 지도 위 띠는 남음)
    if (isEmptyField(ensureProfile().fields[BUDGET_KEY])) markBudgetPopupClosed();
    closeQuestionPopup();
  };

  useEffect(() => {
    // P53 목적 단계: 첫 카드(골라져 있으면 그 카드)에 포커스 — 카드 묶음이 스스로 맞춘다
    if (purposeStage) {
      ref.current?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus();
      return;
    }
    const first = ref.current?.querySelector<HTMLElement>('[data-autofocus]') ?? ref.current?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
  }, [idx, done, purposeStage]);

  const key = done || purposeStage ? null : steps[idx] ?? null;
  const def = key ? conditionDef(key) : undefined;

  /** 한 문항 끝(답했거나 넘김) → 남은 빈 칸을 다시 골라 다음으로 */
  const advance = (skippedKey?: string) => {
    const asked = steps.slice(0, idx + 1);
    const skipped = new Set(useConditionUi.getState().skipped);
    if (skippedKey) skipped.add(skippedKey);
    // 이번 팝업에서 이미 물은 항목은 빼고, '잘 모르겠어요'로 넘긴 항목은 수동 팝업이어도 이번 팝업에서는 다시 묻지 않는다
    const rest = pickQuestions(ensureProfile(), MAX_QUESTIONS, { auto: true, firstVisit, skipped })
      .map((d) => d.key)
      .filter((k) => !asked.includes(k));
    const total = Math.min(denom, asked.length + rest.length);
    setSteps([...asked, ...rest].slice(0, total));
    setDenom(total);
    setMulti(null);
    if (idx + 1 >= total) setDone(true);
    else setIdx(idx + 1);
  };

  const answer = (picked: string[]) => {
    if (!key) return;
    const r = askAnswerValue(key, picked);
    if (!r) return;
    answerValue(r.value);
  };

  /** 값 하나를 '내가 고름'으로 넣고 다음 문항(구간 답·직접 입력 공용) */
  const answerValue = (value: unknown) => {
    if (!key) return;
    const out = applyConditionChanges([{ key, value, source: 'user' }], 'popup');
    setManual(null);
    setAnswered((a) => (a.includes(key) ? a : [...a, key]));
    setDerived((d) => {
      const next = { ...d };
      for (const p of out.derived) {
        if (p.clear) delete next[p.key];
        else next[p.key] = p;
      }
      return next;
    });
    advance();
  };

  const unknown = () => {
    if (!key) return;
    skipQuestion(key);
    advance(key);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'Tab' || !ref.current) return;
    const els = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (!els.length) return;
    const first = els[0]!;
    const last = els[els.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const remaining = useMemo(() => emptyNeeded(profile).length, [profile]);
  // P41 A-1 끝 화면 "기본값으로 둔 조건: 아파트 · 30평대 [바꾸기]"(없으면 줄 없음)
  const kept = useMemo(() => defaultsKept(profile), [profile]);
  const keptText = kept
    .map((d) => {
      const v = profile.fields[d.key]?.value;
      const vs = Array.isArray(v) ? v.map(String) : [String(v)];
      return vs.map((x) => d.valueLabels?.[x] ?? x).join(' · ');
    })
    .join(' · ');
  const derivedList = Object.values(derived);
  const reasons = [...new Set(derivedList.map((p) => p.reason))];
  // 기본값 그대로인 칸(첫 방문의 활용 방식)은 고른 것처럼 보이지 않게 비워 둔다
  const curField = def ? profile.fields[def.key] : undefined;
  const current = def && curField?.source !== 'default' ? pickedOf(def, curField?.value) : [];

  const body = (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4" data-testid="question-popup-backdrop">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={`max-h-[calc(100vh-2rem)] w-full max-w-[420px] rounded-card bg-white p-5 shadow-lg focus:outline-none ${purposeStage ? 'flex flex-col overflow-hidden' : 'overflow-y-auto'}`}
        data-testid="question-popup"
        data-reason={reason}
        data-step={purposeStage ? 'purpose' : done ? 'done' : String(idx + 1)}
        data-total={denom}
        data-with-purpose={withPurpose ? '1' : undefined}
        data-text-budget={purposeStage ? 'purpose-step' : 'question-popup'}
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-primary-ink" data-testid="question-progress">
            {/* P53 목적 단계는 번호 없이(질문 번호 "1/2"는 예산·활용 방식 문항만 센다) */}
            {!done && !purposeStage && <span data-role="name">{POPUP_COPY.progress(idx + 1, denom)}</span>}
          </p>
          <button type="button" onClick={close} aria-label={POPUP_COPY.close} className="rounded-control p-1 text-ink-muted hover:bg-surface" data-testid="question-close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {purposeStage && (
          <div className="flex min-h-0 flex-col" data-testid="purpose-step">
            {/* 좁은 창(390px)에서 카드가 길어지면 이 칸만 세로로 스크롤되고 [다음]은 아래에 붙어 있다 */}
            <div className="min-h-0 overflow-y-auto" data-testid="purpose-step-scroll">
              <h2 id={titleId} className="text-lg font-bold text-ink" data-testid="purpose-step-title">
                {PURPOSE_COPY.question}
              </h2>
              <div className="mt-3 p-0.5">
                <PurposeCards value={picked} onChange={setPicked} grid labelledBy={titleId} testId="purpose-step-cards" />
              </div>
              <p className="mt-2 text-sm text-ink-sub" data-testid="purpose-step-note">
                {PURPOSE_COPY.note}
              </p>
            </div>
            <div className="mt-3 flex shrink-0 items-center justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                className="rounded-control bg-brand-indigo px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
                disabled={!picked}
                onClick={purposeNext}
                data-testid="purpose-next"
              >
                {PURPOSE_COPY.next}
              </button>
            </div>
          </div>
        )}

        {!done && def?.ask && (
          <>
            {/* P46 D111: AI 링크·붙여넣기·연결 코드 뒤 예산 문항이면 첫 줄 안내(AI는 돈 정보를 받지 않음) */}
            {reason === 'paste' && def.key === BUDGET_KEY && (
              <p className="mb-2 rounded-control bg-surface px-3 py-2 text-sm text-ink" data-testid="question-budget-ai-note">
                {BUDGET_AI_NOTE}
              </p>
            )}
            <h2 id={titleId} className="text-lg font-bold text-ink" data-testid="question-title">
              {def.ask.question}
            </h2>
            <div className="mt-3 flex flex-col gap-2" role="group" aria-labelledby={titleId}>
              {def.ask.options.map((o, i) => {
                const on = (multi ?? current).includes(o.value);
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={on}
                    data-autofocus={i === 0 ? '' : undefined}
                    className={`w-full rounded-control border px-4 py-2.5 text-left text-sm ${on ? 'border-primary-border bg-primary-soft-gradient font-semibold text-primary-ink' : 'border-border bg-white text-ink hover:border-ink-muted/40'}`}
                    data-testid={`question-option-${o.value}`}
                    onClick={() => {
                      if (def.kind === 'multi') setMulti((m) => {
                        const base = m ?? current;
                        return base.includes(o.value) ? base.filter((x) => x !== o.value) : [...base, o.value];
                      });
                      else answer([o.value]);
                    }}
                  >
                    {o.label}
                  </button>
                );
              })}
              {def.ask.allowUnknown && (
                <button type="button" className="w-full rounded-control border border-dashed border-border px-4 py-2.5 text-left text-sm text-ink-sub hover:bg-surface" onClick={unknown} data-testid="question-unknown">
                  {UNKNOWN_OPTION_LABEL}
                </button>
              )}
            </div>
            {def.ask.allowManual && (
              <div className="mt-3 rounded-control border border-border p-3" data-testid="question-manual">
                <MoneyInput id="question-manual-input" label={POPUP_COPY.manual} value={manual} onChange={setManual} />
                <button
                  type="button"
                  className="mt-2 rounded-control bg-brand-indigo px-3 py-1 text-sm font-semibold text-white disabled:opacity-40"
                  disabled={manual === null || !(manual > 0)}
                  onClick={() => manual !== null && answerValue(manual)}
                  data-testid="question-manual-next"
                >
                  {POPUP_COPY.manualNext}
                </button>
              </div>
            )}
            <div className="mt-4 flex items-center gap-2">
              {idx > 0 && (
                <button type="button" className="rounded-control px-2 py-1 text-sm text-ink-sub hover:bg-surface" onClick={() => { setMulti(null); setIdx(idx - 1); }} data-testid="question-prev">
                  {POPUP_COPY.prev}
                </button>
              )}
              <span className="flex flex-1 justify-center gap-1" aria-hidden="true" data-testid="question-dots">
                {Array.from({ length: denom }, (_, i) => (
                  <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === idx ? 'bg-brand-indigo' : 'bg-border'}`} />
                ))}
              </span>
              {def.kind === 'multi' ? (
                <button
                  type="button"
                  className="rounded-control bg-brand-indigo px-3 py-1 text-sm font-semibold text-white disabled:opacity-40"
                  disabled={!(multi ?? current).length}
                  onClick={() => answer(multi ?? current)}
                  data-testid="question-next"
                >
                  {POPUP_COPY.next}
                </button>
              ) : (
                <button type="button" className="rounded-control px-2 py-1 text-sm text-ink-sub hover:bg-surface" onClick={close} data-testid="question-later">
                  {POPUP_COPY.later}
                </button>
              )}
            </div>
          </>
        )}

        {done && (
          <div data-testid="question-done">
            {answered.length + derivedList.length === 0 && steps.length === 0 ? (
              <h2 id={titleId} className="text-lg font-bold text-ink">
                {POPUP_COPY.nothing}
              </h2>
            ) : (
              <>
                <h2 id={titleId} className="text-lg font-bold text-ink" data-testid="question-done-title">
                  조건 <span data-role="name">{answered.length + derivedList.length}</span>개를 채웠어요
                </h2>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <StatTile label={POPUP_COPY.answered} value={<span data-role="name">{answered.length}</span>} testId="question-done-answered" />
                  <StatTile label={POPUP_COPY.derived} value={<span data-role="name">{derivedList.length}</span>} testId="question-done-derived" />
                </div>
                {reasons.length > 0 && (
                  <div className="mt-2">
                    <Accordion title={POPUP_COPY.derivedList} testId="question-done-reasons">
                      <ul className="space-y-1 text-sm text-ink-sub" data-role="name">
                        {reasons.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    </Accordion>
                  </div>
                )}
              </>
            )}
            {kept.length > 0 && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-control bg-surface px-3 py-2" data-testid="question-done-defaults">
                <p className="min-w-0 text-sm text-ink-sub">
                  {POPUP_COPY.defaultsKept} <span data-role="name">{keptText}</span>
                </p>
                <button
                  type="button"
                  className="shrink-0 whitespace-nowrap rounded-control border border-border bg-white px-2 py-1 text-sm"
                  onClick={() => {
                    close();
                    openConditionPanel(null, kept[0]!.group);
                  }}
                  data-testid="question-done-defaults-change"
                >
                  {POPUP_COPY.change}
                </button>
              </div>
            )}
            {remaining > 0 ? (
              <div className="mt-4 flex items-center justify-between gap-2" data-testid="question-done-remaining">
                <p className="text-sm text-ink-sub">
                  아직 비어 있는 조건 <span data-role="name">{remaining}</span>개
                </p>
                <button type="button" className="rounded-control border border-border px-3 py-1.5 text-sm" onClick={close} data-testid="question-fill-later">
                  {POPUP_COPY.fillLater}
                </button>
              </div>
            ) : (
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" className="rounded-control border border-border px-3 py-1.5 text-sm" onClick={close} data-testid="question-to-map">
                  {POPUP_COPY.toMap}
                </button>
                <button
                  type="button"
                  className="rounded-control bg-brand-indigo px-3 py-1.5 text-sm font-semibold text-white"
                  onClick={() => {
                    close();
                    openConditionPanel();
                  }}
                  data-testid="question-to-panel"
                >
                  {POPUP_COPY.toPanel}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
  return typeof document === 'undefined' ? body : createPortal(body, document.body);
}
