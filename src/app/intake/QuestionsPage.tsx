/**
 * A02-2 `/start` 질문 7개(QuestionFlow). 한 장에 한 질문, 칩·구간만(원값 입력칸 없음 — D276), 맨 위 진행 표시, 뒤로·건너뛰기.
 * 답은 고를 때마다 store `profile`에 내가 고름으로 저장(새로고침하면 마지막 질문부터 이어서). 끝나면 추론을 돌리고 `/profile`로.
 * 걸린 시간은 이 기기에만 기록하고 `?timing=1`에서만 보인다. 네트워크 요청 없음(LLM·외부 API 없음).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ChipGroup from '../../components/form/ChipGroup';
import { useAnalysisStore } from '../../store/analysis';
import { nowIso, saveIntake, setQuestionProgress } from '../../lib/intakeStore';
import type { TestEventName } from '../../shared/testEvents';
/** A13d-3a 기록 조각은 늦게 받는다(정적 import면 첫 화면 묶음의 미리 받기 목록에 이름이 늘어남 — `/` 변화 0) */
const testEvent = (n: TestEventName) => void import('../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});
import {
  BANDS,
  COMMUTE_HUBS,
  COMMUTE_MINUTES,
  COMMUTE_HUBS_STATUS,
  MOVE_IN_CHOICES,
  bandLabel,
  moveInFromChoice,
  setIntakeField,
  type Household,
  type IntakeHomes,
  type IntakeKey,
  type IntakeProfile,
  type IntakeUse,
  type IntakeValues,
  type KidsAge,
  type MoveInChoice,
} from '../../domain/intakeProfile';
import { HOMES_TEXT, HOUSEHOLD_TEXT, KIDS_AGE_TEXT, MONEY_NOTE, MOVE_IN_TEXT, QUESTIONS_COPY as Q, USE_TEXT, timingSecOf } from './intakeCopy';
import { APP_PATHS, PAGE_TITLES } from '../copy';

const TOTAL = 7;
const today = () => nowIso().slice(0, 10);

function MoneyNote() {
  return (
    <p className="text-xs text-ink-muted" data-testid="money-note">
      {MONEY_NOTE}
    </p>
  );
}

function bandOptions(g: 'cash' | 'income' | 'sell') {
  return BANDS[g].map((b) => ({ value: b.id, label: bandLabel(b) }));
}

/** 질문 답 쓰기(내가 고름). 값이 null이면 그 칸 지우기 */
function answer<K extends IntakeKey>(key: K, value: IntakeValues[K] | null, extra?: (p: IntakeProfile) => IntakeProfile) {
  saveIntake((p) => {
    const out = setIntakeField(p, key, value, 'user', { at: nowIso() });
    return extra ? extra(out) : out;
  });
}

export default function QuestionsPage() {
  const profile = useAnalysisStore((s) => s.profile);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const showTiming = params.get('timing') === '1';
  const [step, setStep] = useState<number>(() => Math.min(Math.max(useAnalysisStore.getState().profile?.questionStep ?? 1, 1), TOTAL));
  const headRef = useRef<HTMLHeadingElement>(null);
  const v = <K extends IntakeKey>(k: K) => profile?.fields[k]?.value as IntakeValues[K] | undefined;

  // 처음 열 때 시작 시각(이미 있으면 그대로 — 이어하기)
  useEffect(() => {
    const p = useAnalysisStore.getState().profile;
    if (!p?.timing?.startedAt || p.timing.finishedAt) setQuestionProgress({ questionStep: step, timing: { startedAt: nowIso(), finishedAt: undefined } });
    testEvent('start_open');
    // 첫 렌더 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (n: number) => {
    const next = Math.min(Math.max(n, 1), TOTAL);
    setStep(next);
    setQuestionProgress({ questionStep: next });
    requestAnimationFrame(() => headRef.current?.focus());
  };
  const finish = () => {
    setQuestionProgress({ questionStep: 1, timing: { finishedAt: nowIso() } });
    saveIntake((p) => p);
    testEvent('start_done');
    navigate(showTiming ? `${APP_PATHS.profile}?timing=1` : APP_PATHS.profile);
  };
  const next = () => (step >= TOTAL ? finish() : go(step + 1));

  const timingSec = useMemo(() => {
    const t = profile?.timing;
    return t?.startedAt && t.finishedAt ? timingSecOf(t.startedAt, t.finishedAt) : null;
  }, [profile]);

  const title = [Q.q1, Q.q2, Q.q3, Q.q4, Q.q5, Q.q6, Q.q7][step - 1]!;
  const hh = v('household');
  const commute = v('commute');
  const hubId = commute && 'hubId' in commute ? commute.hubId : undefined;

  return (
    <section className="space-y-5" data-testid="questions-page" aria-label={PAGE_TITLES.start}>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => go(step - 1)} disabled={step === 1} className="min-h-11 rounded-control px-3 text-sm text-ink-sub disabled:opacity-40" data-testid="q-back">
          {Q.back}
        </button>
        <div className="flex-1" aria-hidden="true">
          <div className="h-1.5 rounded-full bg-surface">
            <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(step / TOTAL) * 100}%` }} />
          </div>
        </div>
        <span className="shrink-0 text-sm text-ink-sub" data-testid="q-progress" aria-label={`질문 ${step} / ${TOTAL}`}>
          {Q.progress(step, TOTAL)}
        </span>
      </div>

      <h1 ref={headRef} tabIndex={-1} className="text-xl font-bold outline-none" data-testid="page-title">
        {title}
      </h1>

      <div className="space-y-4" data-testid={`q-step-${step}`}>
        {step === 1 && (
          <ChipGroup
            mode="single"
            label={Q.q1}
            columns={2}
            testId="q-use"
            options={(['live', 'later', 'rent'] as IntakeUse[]).map((x) => ({ value: x, label: USE_TEXT[x] }))}
            value={v('use')}
            onChange={(x) => answer('use', x)}
          />
        )}
        {step === 2 && (
          <>
            <ChipGroup mode="single" label={Q.q2} columns={3} testId="q-cash" options={bandOptions('cash')} value={v('cash_band')} onChange={(x) => answer('cash_band', x)} />
            <MoneyNote />
          </>
        )}
        {step === 3 && (
          <>
            <ChipGroup
              mode="single"
              label={Q.q3}
              columns={2}
              testId="q-loan"
              options={[
                { value: 'yes', label: Q.yes },
                { value: 'no', label: Q.no },
              ]}
              value={v('loan') === undefined ? undefined : v('loan') ? 'yes' : 'no'}
              onChange={(x) => answer('loan', x === 'yes', x === 'no' ? (p) => setIntakeField(p, 'income_band', null, 'user', { at: nowIso() }) : undefined)}
            />
            {v('loan') === true && (
              <div className="space-y-2">
                <h2 className="text-base font-semibold" id="q-income-label">
                  {Q.q3Income}
                </h2>
                <ChipGroup mode="single" label={Q.q3Income} labelledBy="q-income-label" columns={2} testId="q-income" options={bandOptions('income')} value={v('income_band')} onChange={(x) => answer('income_band', x)} />
                <MoneyNote />
              </div>
            )}
          </>
        )}
        {step === 4 && (
          <>
            <ChipGroup
              mode="single"
              label={Q.q4}
              columns={2}
              testId="q-homes"
              options={(['none', 'one_sell', 'one_keep', 'two_plus'] as IntakeHomes[]).map((x) => ({ value: x, label: HOMES_TEXT[x] }))}
              value={v('homes')}
              onChange={(x) => answer('homes', x, x !== 'one_sell' ? (p) => setIntakeField(p, 'sell_band', null, 'user', { at: nowIso() }) : undefined)}
            />
            {v('homes') === 'one_sell' && (
              <div className="space-y-2">
                <h2 className="text-base font-semibold" id="q-sell-label">
                  {Q.q4Sell}
                </h2>
                <ChipGroup mode="single" label={Q.q4Sell} labelledBy="q-sell-label" columns={3} testId="q-sell" options={bandOptions('sell')} value={v('sell_band')} onChange={(x) => answer('sell_band', x)} />
                <MoneyNote />
              </div>
            )}
          </>
        )}
        {step === 5 && (
          <>
            <ChipGroup
              mode="single"
              label={Q.q5}
              columns={3}
              testId="q-hub"
              options={[...COMMUTE_HUBS.map((h) => ({ value: h.id, label: h.name })), { value: 'any', label: Q.q5Any }]}
              value={commute ? ('any' in commute ? 'any' : commute.hubId) : undefined}
              onChange={(x) => answer('commute', x === 'any' ? { any: true } : { hubId: x, minutes: commute && 'minutes' in commute ? commute.minutes : 40 })}
            />
            {COMMUTE_HUBS_STATUS === 'draft' && <p className="text-xs text-ink-muted">{Q.q5Draft}</p>}
            {hubId && (
              <div className="space-y-2">
                <h2 className="text-base font-semibold" id="q-minutes-label">
                  {Q.q5Minutes}
                </h2>
                <ChipGroup
                  mode="single"
                  label={Q.q5Minutes}
                  labelledBy="q-minutes-label"
                  columns={5}
                  testId="q-minutes"
                  options={COMMUTE_MINUTES.map((m) => ({ value: String(m), label: Q.minutes(m) }))}
                  value={commute && 'minutes' in commute ? String(commute.minutes) : undefined}
                  onChange={(x) => answer('commute', { hubId, minutes: Number(x) })}
                />
              </div>
            )}
          </>
        )}
        {step === 6 && (
          <>
            <ChipGroup
              mode="single"
              label={Q.q6}
              columns={2}
              testId="q-household"
              options={(['single', 'couple', 'couple_kids', 'other'] as Household['kind'][]).map((x) => ({ value: x, label: HOUSEHOLD_TEXT[x] }))}
              value={hh?.kind}
              onChange={(x) => answer('household', x === 'couple_kids' ? { kind: x, kids: hh?.kids ?? 1, ...(hh?.kidsAge ? { kidsAge: hh.kidsAge } : {}) } : { kind: x })}
            />
            {hh?.kind === 'couple_kids' && (
              <>
                <div className="space-y-2">
                  <h2 className="text-base font-semibold" id="q-kids-label">
                    {Q.q6Kids}
                  </h2>
                  <ChipGroup
                    mode="single"
                    label={Q.q6Kids}
                    labelledBy="q-kids-label"
                    columns={3}
                    testId="q-kids"
                    options={[1, 2, 3].map((n) => ({ value: String(n), label: Q.kids(n) }))}
                    value={String(hh.kids ?? 1)}
                    onChange={(x) => answer('household', { ...hh, kids: Number(x) })}
                  />
                </div>
                <div className="space-y-2">
                  <h2 className="text-base font-semibold" id="q-kids-age-label">
                    {Q.q6KidsAge}
                  </h2>
                  <ChipGroup
                    mode="single"
                    label={Q.q6KidsAge}
                    labelledBy="q-kids-age-label"
                    columns={2}
                    testId="q-kids-age"
                    options={(['infant', 'elementary', 'middle_high', 'adult'] as KidsAge[]).map((x) => ({ value: x, label: KIDS_AGE_TEXT[x] }))}
                    value={hh.kidsAge}
                    onChange={(x) => answer('household', { ...hh, kidsAge: x })}
                  />
                </div>
              </>
            )}
          </>
        )}
        {step === 7 && (
          <ChipGroup
            mode="single"
            label={Q.q7}
            columns={2}
            testId="q-move-in"
            options={MOVE_IN_CHOICES.map((c) => ({ value: c, label: MOVE_IN_TEXT[c] }))}
            value={moveInChoiceOf(v('move_in_by'))}
            onChange={(x) => answer('move_in_by', moveInFromChoice(x as MoveInChoice, today()))}
          />
        )}
      </div>

      <p className="text-xs text-ink-muted">{Q.skipNote}</p>
      <div className="flex gap-2">
        <button type="button" onClick={next} className="min-h-11 flex-1 rounded-control border border-border px-4 text-sm text-ink-sub" data-testid="q-skip">
          {Q.skip}
        </button>
        <button type="button" onClick={next} className="min-h-11 flex-1 rounded-control bg-primary px-4 text-sm font-semibold text-white" data-testid="q-next">
          {step >= TOTAL ? Q.finish : Q.next}
        </button>
      </div>
      {showTiming && timingSec !== null && (
        <p className="text-xs text-ink-muted" data-testid="q-timing">
          {Q.timing(timingSec)}
        </p>
      )}
    </section>
  );
}

/** 저장된 연-월 → 고른 선택지(오늘 기준으로 다시 맞춤. 맞는 것이 없으면 선택 없음) */
function moveInChoiceOf(v: string | undefined): MoveInChoice | undefined {
  if (!v) return undefined;
  if (v === 'any') return 'any';
  return MOVE_IN_CHOICES.find((c) => moveInFromChoice(c, today()) === v);
}
