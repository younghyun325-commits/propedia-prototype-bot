/**
 * DS3-3 새 질문 화면 `/start`(시안 app-02a·02·02c 모바일 · web-W4 데스크톱). 한 화면 = 한 질문, 7칸 진행 막대 + n/7 + "뒤로 가기".
 * 순서·선택지·저장 키는 옛 질문 화면(src/app/intake/QuestionsPage, A02)과 같다 — 답은 고를 때마다 store `profile`에 내가 고름(저장 v19 그대로),
 * 새로고침하면 마지막 질문부터. 마지막 "단지 보기" → `/list`(D403). 데스크톱 오른쪽 "내 조건" 패널(✓ 답함 · ● 지금 · ○ 아직) + "지금 맞는 단지 N곳",
 * 모바일은 진행 막대 아래 한 줄. N은 리스트와 같은 엔진(useLiveCount — 200ms 뒤 다시 셈). 돈은 구간 id만(원값 입력칸 없음 — D276).
 * 가져오기 결과에서 고치러 오면(`?step=n&from=import`) 그 질문부터, 다음을 누르면 가져오기 결과로 돌아간다.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { plain } from '../../copy/plain';
import { useAnalysisStore } from '../../store/analysis';
import { nowIso, saveIntake, setQuestionProgress, useIntakeView } from '../../lib/intakeStore';
import {
  BANDS,
  COMMUTE_HUBS,
  COMMUTE_MINUTES,
  MOVE_IN_CHOICES,
  bandLabel,
  moveInFromChoice,
  setIntakeField,
  type Household,
  type IntakeFields,
  type IntakeHomes,
  type IntakeKey,
  type IntakeProfile,
  type IntakeUse,
  type IntakeValues,
  type KidsAge,
  type MoveInChoice,
} from '../../domain/intakeProfile';
import Button from '../../ui/Button';
import Chip from '../../ui/Chip';
import GlassCard from '../../ui/GlassCard';
import { Emoji, HelpTip, TwoLineTitle } from './parts';
import { CountLine } from './countLine';
import { FROM_IMPORT, STEPS, STEP_EMOJI, STEP_FIELD, TOTAL } from './steps';
import { useIsDesktop, type ViewportOverride } from './useIsDesktop';
import { useLiveCount } from './useLiveCount';
import { kidsText, moveInChoiceOf, valuePlainText } from './v2Values';

const S = plain.start;
const today = () => nowIso().slice(0, 10);

function answer<K extends IntakeKey>(key: K, value: IntakeValues[K] | null, extra?: (p: IntakeProfile) => IntakeProfile) {
  saveIntake((p) => {
    const out = setIntakeField(p, key, value, 'user', { at: nowIso() });
    return extra ? extra(out) : out;
  });
}

/** 한 개 고르기 칩 묶음(고르면 다른 칩은 풀림 — 고른 칩을 다시 눌러도 그대로) */
function Pick<V extends string>({ label, options, value, onPick, testId }: { label: string; options: readonly { value: V; label: string }[]; value: V | undefined; onPick: (v: V) => void; testId: string }) {
  return (
    <div className="v2-chips" role="group" aria-label={label} data-testid={testId}>
      {options.map((o) => (
        <Chip key={o.value} selected={o.value === value} onToggle={() => onPick(o.value)}>
          {o.label}
        </Chip>
      ))}
    </div>
  );
}

const bandOpts = (g: 'cash' | 'income' | 'sell') => BANDS[g].map((b) => ({ value: b.id, label: bandLabel(b) }));

/** 데스크톱 오른쪽 "내 조건" 패널 */
export function ConditionPanel({ fields, step, n }: { fields: IntakeFields; step: number; n: number | null }) {
  return (
    <GlassCard as="aside" pad="lg" className="v2-q__panel" aria-labelledby="v2-panel-title" data-testid="cond-panel">
      <h2 id="v2-panel-title" className="v2-h2 v2-h2--sm">
        {S.panelTitle}
      </h2>
      {/* DS10 S11(D540) 결과만: 답한 항목만 줄로(아직 안 한 항목 이름은 보이지 않음) */}
      <ul className="v2-q__rows">
        {STEPS.map((k, i) => {
          const f = fields[STEP_FIELD[k]];
          const state = i + 1 === step ? 'now' : f ? 'done' : 'todo';
          if (state !== 'done') return null;
          return (
            // 글 검사: 항목 이름만 카드 줄, 값(사용자 자료)·표시 기호·읽기 프로그램 글은 뺌(D410)
            <li key={k} className={`v2-q__row v2-q__row--${state}`} data-state={state} data-testid={`cond-row-${k}`}>
              <span className="v2-q__mark" aria-hidden="true" data-copy-ignore="">
                {state === 'done' ? '✓' : ''}
              </span>
              <span className="v2-q__row-name" data-copy="card-line">
                {S.q[k].label}
              </span>
              <span className="v2-q__row-val" data-role="name" data-copy-ignore="">
                {f ? valuePlainText(STEP_FIELD[k], f.value) : ''}
              </span>
              <span className="pb-sr" data-copy-ignore="">
                {state === 'done' ? ' 답했어요' : state === 'now' ? ' 지금 질문이에요' : ' 아직이에요'}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="v2-q__panel-foot">
        <CountLine n={n} />
        <Link to="/list" className="v2-link" data-testid="cond-preview">
          {S.preview} →
        </Link>
      </div>
    </GlassCard>
  );
}

const clampStep = (n: number) => Math.min(Math.max(Math.round(n) || 1, 1), TOTAL);

export function QuestionsV2View({ viewport, initialStep }: { viewport?: ViewportOverride; initialStep?: number }) {
  const { fields } = useIntakeView();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const fromImport = params.get('from') === FROM_IMPORT;
  const desk = useIsDesktop(viewport);
  const [step, setStep] = useState<number>(() => {
    if (initialStep) return clampStep(initialStep);
    const q = params.get('step');
    if (q) return clampStep(Number(q));
    return clampStep(useAnalysisStore.getState().profile?.questionStep ?? 1);
  });
  const [hubQuery, setHubQuery] = useState('');
  const headRef = useRef<HTMLDivElement>(null);
  const n = useLiveCount(fields);
  const v = <K extends IntakeKey>(k: K) => fields[k]?.value as IntakeValues[K] | undefined;

  // 처음 열 때 시작 시각(이미 있으면 그대로 — 이어하기)
  useEffect(() => {
    const p = useAnalysisStore.getState().profile;
    if (!p?.timing?.startedAt || p.timing.finishedAt) setQuestionProgress({ questionStep: step, timing: { startedAt: nowIso(), finishedAt: undefined } });
    // 첫 렌더 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (to: number) => {
    const next = clampStep(to);
    setStep(next);
    setHubQuery('');
    setQuestionProgress({ questionStep: next });
    requestAnimationFrame(() => headRef.current?.querySelector<HTMLElement>('h1')?.focus());
  };
  const finish = () => {
    setQuestionProgress({ questionStep: 1, timing: { finishedAt: nowIso() } });
    saveIntake((p) => p);
    navigate('/list');
  };
  const next = () => {
    if (fromImport) {
      saveIntake((p) => p);
      navigate('/import?view=understood#paste');
      return;
    }
    if (step >= TOTAL) finish();
    else go(step + 1);
  };
  const prev = () => (step > 1 && !fromImport ? go(step - 1) : navigate(-1));

  const key = STEPS[step - 1]!;
  const q = S.q[key];
  const hh = v('household');
  const commute = v('commute');
  const hubId = commute && 'hubId' in commute ? commute.hubId : undefined;
  const hubs = useMemo(() => {
    const t = hubQuery.trim();
    return t ? COMMUTE_HUBS.filter((h) => h.name.includes(t)) : COMMUTE_HUBS;
  }, [hubQuery]);
  const emoji = STEP_EMOJI[key];
  const help = S.help[key];

  return (
    <div className={`v2-q${desk ? ' v2-q--desk' : ''}`} data-copy-screen="start" data-testid="questions-v2" data-step={step}>
      <GlassCard as="section" pad="lg" className="v2-q__card" aria-label={q.label} data-testid={`v2q-step-${step}`}>
        <div className="v2-q__top">
          <div className="v2-q__bar" aria-hidden="true">
            {Array.from({ length: TOTAL }, (_, i) => (
              <span key={i} className={i < step ? 'v2-q__seg v2-q__seg--on' : 'v2-q__seg'} />
            ))}
          </div>
          {/* DS10 S11(D540) 단계 글자(1/7)는 화면 읽기 프로그램에만 — 막대가 보여 줌 */}
          <span className="v2-q__progress pb-sr" data-testid="v2q-progress">
            {`질문 ${step} / ${TOTAL}`}
          </span>
        </div>
        {/* 첫 질문에서는 위 셸의 뒤로가 같은 일을 해서 감춤(처음 보이는 글 줄이기) */}
        {step > 1 && (
          <div className="v2-q__backrow">
            <button type="button" className="v2-link v2-link--under" onClick={prev} data-testid="v2q-prev">
              {S.backQuestion}
            </button>
          </div>
        )}
        {!desk && <CountLine n={n} />}
        <div ref={headRef} className="v2-q__head">
          {emoji && <Emoji name={emoji} size={72} />}
          <TwoLineTitle lines={q.title} hi={q.titleHi} testId="page-title" />
          {'desc' in q && (
            <p className="v2-desc" data-copy="desc">
              {q.desc}
            </p>
          )}
        </div>

        <div className="v2-q__answers">
          {key === 'use' && (
            <Pick label={q.label} testId="v2q-use" options={(['live', 'later', 'rent'] as IntakeUse[]).map((x) => ({ value: x, label: S.use[x] }))} value={v('use')} onPick={(x) => answer('use', x)} />
          )}
          {key === 'cash' && (
            <>
              <Pick label={q.label} testId="v2q-cash" options={bandOpts('cash')} value={v('cash_band')} onPick={(x) => answer('cash_band', x)} />
              <p className="v2-note" data-copy="card-line" data-testid="money-note">
                {S.moneyNote}
              </p>
            </>
          )}
          {key === 'loan' && (
            <>
              <Pick
                label={q.label}
                testId="v2q-loan"
                options={[
                  { value: 'yes', label: S.yes },
                  { value: 'no', label: S.no },
                ]}
                value={v('loan') === undefined ? undefined : v('loan') ? 'yes' : 'no'}
                onPick={(x) => answer('loan', x === 'yes', x === 'no' ? (p) => setIntakeField(p, 'income_band', null, 'user', { at: nowIso() }) : undefined)}
              />
              {v('loan') === true && (
                <div className="v2-q__sub">
                  <h2 className="v2-h3">{S.q.loan.sub}</h2>
                  <Pick label={S.q.loan.sub} testId="v2q-income" options={bandOpts('income')} value={v('income_band')} onPick={(x) => answer('income_band', x)} />
                  <p className="v2-note" data-copy="card-line" data-testid="money-note">
                    {S.moneyNote}
                  </p>
                </div>
              )}
            </>
          )}
          {key === 'homes' && (
            <>
              <Pick
                label={q.label}
                testId="v2q-homes"
                options={(['none', 'one_sell', 'one_keep', 'two_plus'] as IntakeHomes[]).map((x) => ({ value: x, label: S.homes[x] }))}
                value={v('homes')}
                onPick={(x) => answer('homes', x, x !== 'one_sell' ? (p) => setIntakeField(p, 'sell_band', null, 'user', { at: nowIso() }) : undefined)}
              />
              {v('homes') === 'one_sell' && (
                <div className="v2-q__sub">
                  <h2 className="v2-h3">{S.q.homes.sub}</h2>
                  <Pick label={S.q.homes.sub} testId="v2q-sell" options={bandOpts('sell')} value={v('sell_band')} onPick={(x) => answer('sell_band', x)} />
                  <p className="v2-note" data-copy="card-line" data-testid="money-note">
                    {S.moneyNote}
                  </p>
                </div>
              )}
            </>
          )}
          {key === 'commute' && (
            <>
              <label className="v2-search">
                <span className="pb-sr">{S.q.commute.search}</span>
                <input type="search" value={hubQuery} onChange={(e) => setHubQuery(e.target.value)} placeholder={S.q.commute.search} data-testid="v2q-hub-search" />
              </label>
              <Pick
                label={q.label}
                testId="v2q-hub"
                options={[...hubs.map((h) => ({ value: h.id, label: h.name })), { value: 'any', label: S.any }]}
                value={commute ? ('any' in commute ? 'any' : commute.hubId) : undefined}
                onPick={(x) => answer('commute', x === 'any' ? { any: true } : { hubId: x, minutes: commute && 'minutes' in commute ? commute.minutes : 40 })}
              />
              {hubs.length === 0 && (
                <p className="v2-note" data-copy="card-line" data-testid="v2q-hub-none">
                  {S.q.commute.none}
                </p>
              )}
              {hubId && (
                <div className="v2-q__sub">
                  <h2 className="v2-h3">{S.q.commute.sub}</h2>
                  <Pick
                    label={S.q.commute.sub}
                    testId="v2q-minutes"
                    options={COMMUTE_MINUTES.map((m) => ({ value: String(m), label: `${m}분` }))}
                    value={commute && 'minutes' in commute ? String(commute.minutes) : undefined}
                    onPick={(x) => answer('commute', { hubId, minutes: Number(x) })}
                  />
                </div>
              )}
            </>
          )}
          {key === 'household' && (
            <>
              <Pick
                label={q.label}
                testId="v2q-household"
                options={(['single', 'couple', 'couple_kids', 'other'] as Household['kind'][]).map((x) => ({ value: x, label: S.household[x] }))}
                value={hh?.kind}
                onPick={(x) => answer('household', x === 'couple_kids' ? { kind: x, kids: hh?.kids ?? 1, ...(hh?.kidsAge ? { kidsAge: hh.kidsAge } : {}) } : { kind: x })}
              />
              {hh?.kind === 'couple_kids' && (
                <div className="v2-q__sub">
                  <h2 className="v2-h3">{S.q.household.subKids}</h2>
                  <Pick label={S.q.household.subKids} testId="v2q-kids" options={[1, 2, 3].map((k) => ({ value: String(k), label: kidsText(k) }))} value={String(hh.kids ?? 1)} onPick={(x) => answer('household', { ...hh, kids: Number(x) })} />
                  <h2 className="v2-h3">{S.q.household.subKidsAge}</h2>
                  <Pick
                    label={S.q.household.subKidsAge}
                    testId="v2q-kids-age"
                    options={(['infant', 'elementary', 'middle_high', 'adult'] as KidsAge[]).map((x) => ({ value: x, label: S.kidsAge[x] }))}
                    value={hh.kidsAge}
                    onPick={(x) => answer('household', { ...hh, kidsAge: x })}
                  />
                </div>
              )}
            </>
          )}
          {key === 'moveIn' && (
            <Pick
              label={q.label}
              testId="v2q-move-in"
              options={MOVE_IN_CHOICES.map((c) => ({ value: c, label: S.moveIn[c] }))}
              value={moveInChoiceOf(v('move_in_by'), today())}
              onPick={(x) => answer('move_in_by', moveInFromChoice(x as MoveInChoice, today()))}
            />
          )}
        </div>

        {/* DS10 S11(D540) 도움 줄은 "?" 단추로(같은 문구 — 누르면 펼침) */}
        <HelpTip key={key} title={help.title} bullets={help.bullets} testId="v2q-help" />

        <div className="v2-q__actions">
          <Button variant="glass" onClick={next} data-testid="v2q-skip">
            {key === 'commute' ? S.skipCommute : S.skip}
          </Button>
          <Button variant="primary" onClick={next} data-testid="v2q-next">
            {step >= TOTAL && !fromImport ? S.toList : plain.common.next}
          </Button>
        </div>
      </GlassCard>
      {desk && <ConditionPanel fields={fields} step={step} n={n} />}
    </div>
  );
}

export default function QuestionsV2() {
  return <QuestionsV2View />;
}
