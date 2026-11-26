/**
 * P56 2-1·2-2 "더 알려 주기"(D194): "나에게 중요한 것" 맨 아래(안내 한 줄 바로 위) 버튼 하나 → 그 탭 목적의 질문 2개.
 * 답을 고르면 바로 저장·바로 반영([저장] 없음). 모든 질문 오른쪽 [지우기]. 답은 이 기기에만(분석 store purposeAnswers) — 공유 링크에 넣지 않는다.
 * 답은 판정·경로·칩을 바꾸지 않는다(문장만 고름, domain/purposeAnswers).
 */
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import {
  BOUGHT_YEARS_BACK,
  answeredCount,
  questionsOf,
  type ChoiceQuestion,
  type MonthQuestion,
  type SetPurposeKey,
  type StoredAnswer,
  type YearMonth,
} from '../../../domain/purposeAnswers';
import { thisYearMonth, useAnalysisStore } from '../../../store/analysis';
import { FOLLOW_UP_COPY as F } from '../../../lib/purposeViewCopy';
import type { Purpose } from '../../../domain/purpose';

const clearBtn = 'shrink-0 text-xs text-brand-indigo hover:underline disabled:text-ink-muted disabled:no-underline';

function ChoiceRow({ q, value, onSet }: { q: ChoiceQuestion; value: string | undefined; onSet: (v: string | null) => void }) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const cur = q.options.findIndex((o) => o.value === value);
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = q.options.length;
    const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % n : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i - 1 + n) % n : -1;
    if (to < 0) return;
    e.preventDefault();
    onSet(q.options[to]!.value);
    refs.current[to]?.focus();
  };
  return (
    <div className="flex items-start gap-2" data-testid="followup-question" data-key={q.key}>
      <div className="min-w-0 flex-1">
        <p id={id} className="text-xs text-ink">
          {q.text}
        </p>
        <div role="radiogroup" aria-labelledby={id} className="mt-0.5 flex flex-wrap gap-1" data-testid={`followup-${q.key}`}>
          {q.options.map((o, i) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on || (cur < 0 && i === 0) ? 0 : -1}
                onClick={() => onSet(o.value)}
                onKeyDown={(e) => onKey(e, i)}
                className={`shrink-0 whitespace-nowrap rounded-chip border px-2 py-0.5 text-xs ${on ? 'border-brand-indigo bg-brand-indigo text-white' : 'border-border text-ink hover:bg-white'}`}
                data-testid={`followup-${q.key}-${o.value}`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      </div>
      <button type="button" className={clearBtn} disabled={value === undefined} onClick={() => onSet(null)} aria-label={`${q.text} ${F.clear}`} data-testid={`followup-${q.key}-clear`}>
        {F.clear}
      </button>
    </div>
  );
}

function MonthRow({ q, value, onSet }: { q: MonthQuestion; value: StoredAnswer | undefined; onSet: (v: StoredAnswer | null) => void }) {
  const id = useId();
  const today = thisYearMonth();
  const saved = value && typeof value === 'object' ? value : null;
  const unknown = value === 'unknown';
  // 연도만 고른 동안은 화면에만 둔다(월까지 고르면 저장)
  const [draftYear, setDraftYear] = useState<number | null>(null);
  const year = saved?.year ?? draftYear;
  const years = Array.from({ length: BOUGHT_YEARS_BACK + 1 }, (_, i) => today.year - i);
  const maxMonth = year === today.year ? today.month : 12;
  const setYear = (y: number | null) => {
    setDraftYear(y);
    if (y === null) return;
    // 이미 월이 있으면 바로 저장(미래 월이 되면 월을 비움)
    if (saved && (y !== today.year || saved.month <= today.month)) onSet({ year: y, month: saved.month } satisfies YearMonth);
    else if (saved) onSet(null);
  };
  return (
    <div className="flex items-start gap-2" data-testid="followup-question" data-key={q.key}>
      <div className="min-w-0 flex-1">
        <p id={id} className="text-xs text-ink">
          {q.text}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs" role="group" aria-labelledby={id}>
          <select
            aria-label={F.year}
            className="rounded-control border border-border px-1 py-0.5"
            value={year ?? ''}
            disabled={unknown}
            onChange={(e) => setYear(e.target.value ? Number(e.target.value) : null)}
            data-testid="followup-mu_bought_when-year"
          >
            <option value="">{F.pickYear}</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select
            aria-label={F.month}
            className="rounded-control border border-border px-1 py-0.5"
            value={saved?.month ?? ''}
            disabled={unknown || year === null}
            onChange={(e) => {
              const m = Number(e.target.value);
              if (year !== null && m >= 1 && m <= maxMonth) onSet({ year, month: m });
            }}
            data-testid="followup-mu_bought_when-month"
          >
            <option value="">{F.pickMonth}</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m} disabled={m > maxMonth}>
                {m}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1">
            <input
              type="checkbox"
              checked={unknown}
              onChange={(e) => {
                setDraftYear(null);
                onSet(e.target.checked ? 'unknown' : null);
              }}
              data-testid="followup-mu_bought_when-unknown"
            />
            {F.unknown}
          </label>
        </div>
      </div>
      <button
        type="button"
        className={clearBtn}
        disabled={value === undefined && draftYear === null}
        onClick={() => {
          setDraftYear(null);
          onSet(null);
        }}
        aria-label={`${q.text} ${F.clear}`}
        data-testid="followup-mu_bought_when-clear"
      >
        {F.clear}
      </button>
    </div>
  );
}

export default function PurposeFollowUp({ purpose }: { purpose: Purpose }) {
  const [open, setOpen] = useState(false);
  const row = useAnalysisStore((s) => (purpose === 'unset' ? null : s.purposeAnswers[purpose]));
  const setAnswer = useAnalysisStore((s) => s.setPurposeAnswer);
  const areaId = useId();
  // 탭 미선택(unset)이면 버튼 없음(2-1)
  if (purpose === 'unset') return null;
  const p = purpose as SetPurposeKey;
  const n = answeredCount(row);
  return (
    <div className="space-y-1" data-testid="followup">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={areaId}
        onClick={() => setOpen((v) => !v)}
        className="text-xs text-brand-indigo hover:underline"
        data-testid="followup-toggle"
        data-answered={n}
      >
        {n > 0 ? F.change(n) : F.open}
      </button>
      {open && (
        <div id={areaId} role="group" aria-label={F.areaLabel} className="space-y-1.5 rounded-control border border-border bg-surface p-1.5" data-testid="followup-area">
          {questionsOf(p).map((q) =>
            q.kind === 'month' ? (
              <MonthRow key={q.key} q={q} value={row?.[q.key]} onSet={(v) => setAnswer(p, q.key, v)} />
            ) : (
              <ChoiceRow key={q.key} q={q} value={row?.[q.key] as string | undefined} onSet={(v) => setAnswer(p, q.key, v)} />
            ),
          )}
          <p className="text-xs text-ink-muted" data-testid="followup-note">
            {F.note}
          </p>
        </div>
      )}
    </div>
  );
}
