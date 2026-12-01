/**
 * A11a-2 G 운영자 통화 결과 입력 부품. 나중에 `/ops` 통화 화면(A11, 로그인 뒤)에 그대로 들어간다 — 지금은 개발 화면 `/dev/ops-call`에서만 쓴다.
 * 위에서 아래: 사무소(이름·등록번호·전화번호 글자·오늘/이번 주 횟수·[수신 거부 등록]) → canPlaceCall 띠 → 대본(접힘) → 통화 타이머 → 결과(응답일 때만 아래 칸) →
 * 호가(글 → 미리보기 → [복창했어요] 체크 전 저장 비활성) → [저장](resultSchema로 검사, "저장될 값" 미리보기에만 — 어디에도 보내지 않음).
 * 전화번호는 글자로만(tel: 링크 없음 — 실제 발신 금지). 대표자명 없음. 키보드만으로 입력(Tab 순서 = 화면 순서, tabIndex 양수 없음).
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { parseAskingInput, AMOUNT_REASON_TEXT } from '../../engine/calls/amountInput';
import { CALL_BLOCK_TEXT, type CanPlaceCallResult } from '../../engine/calls/canPlaceCall';
import { OUTCOMES, parseCallResult, seoulIso, TENANT_STATUSES, type CallOutcome, type CallResult, type CallResultInput } from '../../engine/calls/resultSchema';
import { COUNT_LABEL, FLOOR_LABEL, firstPhone, OPS_COPY as C, OUTCOME_LABEL, TENANT_LABEL } from './opsCopy';

export interface CallResultFormProps {
  broker: { name: string; reg_no: string; phone: string | null };
  counts: { today: number; week: number };
  canPlace: CanPlaceCallResult;
  scriptLines: readonly string[];
  areaBand: string;
  /** 시각(테스트·개발 화면이 바꿀 수 있게) */
  clock?: () => Date;
  onSave?: (r: CallResult) => void;
  onOptOut?: () => void;
}

type Listing = 'yes' | 'no' | 'unknown';
type MoveIn = '' | 'now' | 'month';

const radioCls = 'inline-flex min-h-11 items-center gap-1 rounded-control border border-border px-3 text-sm has-[:checked]:border-primary has-[:checked]:font-semibold';

function Radios<T extends string>({ name, label, value, options, onChange, testId }: { name: string; label: string; value: T | null; options: readonly [T, string][]; onChange: (v: T) => void; testId: string }) {
  return (
    <fieldset className="space-y-1" data-testid={testId}>
      <legend className="text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1">
        {options.map(([v, l]) => (
          <label key={v} className={radioCls}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
            {l}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function useCallTimer(clock: () => Date) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [acc, setAcc] = useState(0);
  const [, tick] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [startedAt]);
  const running = startedAt !== null;
  const seconds = acc + (running ? Math.max(0, Math.floor((clock().getTime() - startedAt) / 1000)) : 0);
  return {
    running,
    seconds,
    start: () => setStartedAt(clock().getTime()),
    stop: () => {
      if (startedAt === null) return;
      setAcc(seconds);
      setStartedAt(null);
    },
    reset: () => {
      setStartedAt(null);
      setAcc(0);
    },
  };
}

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function CallResultForm({ broker, counts, canPlace, scriptLines, areaBand, clock = () => new Date(), onSave, onOptOut }: CallResultFormProps) {
  const uid = useId();
  const [optedOut, setOptedOut] = useState(false);
  const timer = useCallTimer(clock);
  const [outcome, setOutcome] = useState<CallOutcome | null>(null);
  const [listing, setListing] = useState<Listing>('unknown');
  const [count, setCount] = useState<'' | '1' | '2-3' | '4+'>('');
  const [askingText, setAskingText] = useState('');
  const [readback, setReadback] = useState(false);
  const [floor, setFloor] = useState<'' | 'low' | 'mid' | 'high'>('');
  const [moveIn, setMoveIn] = useState<MoveIn>('');
  const [moveMonth, setMoveMonth] = useState('');
  const [tenant, setTenant] = useState<(typeof TENANT_STATUSES)[number]>('unknown');
  const [visit, setVisit] = useState('');
  const [memo, setMemo] = useState('');
  const [errors, setErrors] = useState<{ path: string; message: string }[]>([]);
  const [saved, setSaved] = useState<CallResult | null>(null);
  const errRef = useRef<HTMLDivElement>(null);

  const answered = outcome === 'answered';
  const hasListing = answered && listing === 'yes';
  const asking = useMemo(() => (hasListing && askingText.trim() ? parseAskingInput(askingText) : null), [hasListing, askingText]);
  const askingOk = asking !== null && asking.min !== null;
  const saveDisabled = outcome === null || (askingOk && !readback) || (asking !== null && !askingOk);

  const build = (): CallResultInput => ({
    outcome: outcome ?? 'no_answer',
    listing_exists: answered ? listing : 'unknown',
    listing_count_band: hasListing && count ? count : null,
    asking_min: askingOk ? asking.min : null,
    asking_max: askingOk ? asking.max : null,
    asking_readback_ok: askingOk ? readback : false,
    floor_band: answered && floor ? floor : null,
    move_in_from: answered ? (moveIn === 'now' ? 'now' : moveIn === 'month' && /^\d{4}-\d{2}$/.test(moveMonth) ? moveMonth : null) : null,
    tenant_status: answered ? tenant : 'unknown',
    visit_slots: visit.trim() ? visit.trim() : null,
    contact_share_ok: null,
    memo: memo.trim() ? memo.trim() : null,
    duration_sec: timer.seconds,
    area_band: areaBand,
    called_at: seoulIso(clock()),
    source: 'human',
  });

  const save = () => {
    timer.stop();
    const r = parseCallResult(build());
    if (r.ok) {
      setErrors([]);
      setSaved(r.value);
      onSave?.(r.value);
    } else {
      setErrors(r.errors);
      setSaved(null);
      requestAnimationFrame(() => errRef.current?.focus());
    }
  };

  const phone = firstPhone(broker.phone);
  const id = (k: string) => `${uid}-${k}`;

  return (
    <form
      className="space-y-4"
      data-testid="call-result-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!saveDisabled) save();
      }}
    >
      <section className="space-y-1 rounded-card border border-border p-3" data-testid="ops-broker">
        <p className="font-semibold" data-role="name" data-testid="ops-broker-name">
          {broker.name}
        </p>
        <p className="text-sm text-ink-sub">{C.regNo(broker.reg_no)}</p>
        <p className="text-sm">
          {C.phone} <span data-testid="ops-broker-phone">{phone ?? C.phoneNone}</span>
        </p>
        <p className="text-sm" data-testid="ops-counts">
          {C.counts(counts.today, counts.week)}
        </p>
        <button
          type="button"
          className="inline-flex min-h-11 items-center rounded-control border border-border px-3 text-sm"
          disabled={optedOut}
          data-testid="ops-opt-out"
          onClick={() => {
            setOptedOut(true);
            onOptOut?.();
          }}
        >
          {optedOut ? C.optOutDone : C.optOut}
        </button>
      </section>

      <div
        role="status"
        className={`rounded-card border p-3 text-sm ${canPlace.ok ? 'border-ok bg-surface' : 'border-warn-text'}`}
        data-testid="ops-can-place"
        data-ok={canPlace.ok ? '1' : '0'}
      >
        <p className="font-semibold">{canPlace.ok ? `✓ ${C.canCall}` : `✕ ${C.cannotCall}`}</p>
        {!canPlace.ok && (
          <ul className="list-disc pl-5" data-testid="ops-blocks">
            {canPlace.blocks.map((b) => (
              <li key={b} data-block={b}>
                {CALL_BLOCK_TEXT[b]}
              </li>
            ))}
          </ul>
        )}
      </div>

      <details className="rounded-card border border-border p-3" data-testid="ops-script">
        <summary className="cursor-pointer font-medium">{C.script}</summary>
        <ol className="mt-2 space-y-1 text-sm">
          {scriptLines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ol>
      </details>

      <section className="space-y-1" data-testid="ops-timer" aria-labelledby={id('timer')}>
        <h2 id={id('timer')} className="text-sm font-medium">
          {C.timer} <span data-testid="ops-timer-value">{mmss(timer.seconds)}</span>
        </h2>
        <div className="flex gap-1">
          <button type="button" className={radioCls} onClick={timer.running ? timer.stop : timer.start} data-testid="ops-timer-toggle">
            {timer.running ? C.timerStop : C.timerStart}
          </button>
          <button type="button" className={radioCls} onClick={timer.reset} data-testid="ops-timer-reset">
            {C.timerReset}
          </button>
        </div>
      </section>

      <Radios name={id('outcome')} label={C.outcome} value={outcome} options={OUTCOMES.map((o) => [o, OUTCOME_LABEL[o]] as [CallOutcome, string])} onChange={setOutcome} testId="ops-outcome" />

      {answered && (
        <div className="space-y-3" data-testid="ops-answered">
          <Radios<Listing>
            name={id('listing')}
            label={C.listing}
            value={listing}
            options={[
              ['yes', C.listingYes],
              ['no', C.listingNo],
              ['unknown', C.listingUnknown],
            ]}
            onChange={setListing}
            testId="ops-listing"
          />
          {hasListing && (
            <>
              <Radios<'' | '1' | '2-3' | '4+'> name={id('count')} label={C.count} value={count} options={[['', C.countNone], ...(Object.entries(COUNT_LABEL) as ['1' | '2-3' | '4+', string][])]} onChange={setCount} testId="ops-count" />
              <div className="space-y-1" data-testid="ops-asking">
                <label htmlFor={id('asking')} className="block text-sm font-medium">
                  {C.asking}
                </label>
                <input
                  id={id('asking')}
                  className="min-h-11 w-full rounded-control border border-border px-3"
                  value={askingText}
                  placeholder={C.askingHint}
                  aria-describedby={id('asking-preview')}
                  onChange={(e) => {
                    // 호가를 고치면 복창 체크를 다시 받는다
                    setAskingText(e.target.value);
                    setReadback(false);
                  }}
                  data-testid="ops-asking-input"
                />
                <p id={id('asking-preview')} className="text-sm" data-testid="ops-asking-preview" aria-live="polite">
                  {asking === null ? '' : asking.min !== null ? asking.preview : AMOUNT_REASON_TEXT[asking.reason]}
                </p>
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" checked={readback} disabled={!askingOk} onChange={(e) => setReadback(e.target.checked)} data-testid="ops-readback" />
                  {C.readback}
                </label>
                {askingOk && !readback && (
                  <p className="text-xs text-warn-text" data-testid="ops-readback-needed">
                    {C.readbackNeeded}
                  </p>
                )}
              </div>
            </>
          )}
          <Radios<'' | 'low' | 'mid' | 'high'> name={id('floor')} label={C.floor} value={floor} options={[['', C.floorNone], ...(Object.entries(FLOOR_LABEL) as ['low' | 'mid' | 'high', string][])]} onChange={setFloor} testId="ops-floor" />
          <fieldset className="space-y-1" data-testid="ops-move-in">
            <legend className="text-sm font-medium">{C.moveIn}</legend>
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  ['', C.moveInNone],
                  ['now', C.moveInNow],
                  ['month', C.moveInMonth],
                ] as [MoveIn, string][]
              ).map(([v, l]) => (
                <label key={v} className={radioCls}>
                  <input type="radio" name={id('movein')} checked={moveIn === v} onChange={() => setMoveIn(v)} />
                  {l}
                </label>
              ))}
              {moveIn === 'month' && <input type="month" aria-label={C.moveInMonth} className="min-h-11 rounded-control border border-border px-2" value={moveMonth} onChange={(e) => setMoveMonth(e.target.value)} data-testid="ops-move-month" />}
            </div>
          </fieldset>
          <Radios name={id('tenant')} label={C.tenant} value={tenant} options={TENANT_STATUSES.map((t) => [t, TENANT_LABEL[t]] as [(typeof TENANT_STATUSES)[number], string])} onChange={setTenant} testId="ops-tenant" />
        </div>
      )}

      {outcome !== null && (
        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor={id('visit')} className="block text-sm font-medium">
              {C.visit}
            </label>
            <input id={id('visit')} maxLength={200} className="min-h-11 w-full rounded-control border border-border px-3" value={visit} onChange={(e) => setVisit(e.target.value)} data-testid="ops-visit" />
          </div>
          <div className="space-y-1">
            <label htmlFor={id('memo')} className="block text-sm font-medium">
              {C.memo}
            </label>
            <textarea id={id('memo')} maxLength={500} rows={2} className="w-full rounded-control border border-border px-3 py-2" value={memo} onChange={(e) => setMemo(e.target.value)} data-testid="ops-memo" />
          </div>
        </div>
      )}

      {errors.length > 0 && (
        <div ref={errRef} tabIndex={-1} role="alert" className="rounded-card border border-warn-text p-3 text-sm" data-testid="ops-errors">
          <p className="font-semibold">{C.errors}</p>
          <ul className="list-disc pl-5">
            {errors.map((e, i) => (
              <li key={i} data-path={e.path}>
                {e.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <button type="submit" disabled={saveDisabled} className="inline-flex min-h-11 items-center rounded-control bg-primary px-5 font-semibold text-white disabled:opacity-50" data-testid="ops-save">
        {C.save}
      </button>

      {saved && (
        <section className="space-y-1" data-testid="ops-saved">
          <h2 className="text-sm font-medium">{C.saved}</h2>
          <pre className="overflow-x-auto rounded-card bg-surface p-2 text-xs">{JSON.stringify(saved, null, 1)}</pre>
        </section>
      )}
    </form>
  );
}
