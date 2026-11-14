import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { gangnamLoaders } from '../data/loadGangnam';
import type { GosiFile } from '../data/gosi';
import { complexGosiLines } from '../lib/gosiView';
import { getScreen } from '../screens';
import type { Complex } from '../data/gangnam';
import type { EstimateRow } from '../data/estimates';
import { AREA_BAND_LABEL, type AreaBand } from '../engine/areaBand';
import { METHOD_LABEL, monthLabel } from '../engine/estimate';
import {
  estimateSource,
  formatRange,
  NO_ESTIMATE_NOTE,
  searchComplexes,
} from '../lib/estimateView';
import { useAnalysisStore } from '../store/analysis';
import { useSearchDialog, type SearchMode } from '../store/searchDialog';
import { IconSearch } from './Icons';

/** Ctrl K(⌘K)로 여는 지역·단지 검색. AppShell이 한 번 둔다 */
export default function ComplexSearchDialog() {
  const { open, mode, complexId, band, openDialog, close } = useSearchDialog();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openDialog('browse');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openDialog]);
  if (!open) return null;
  return <DialogBody mode={mode} onClose={close} initialId={complexId} initialBand={band} />;
}

function DialogBody({
  mode,
  onClose,
  initialId,
  initialBand,
}: {
  mode: SearchMode;
  onClose: () => void;
  initialId: string | null;
  initialBand: AreaBand | null;
}) {
  const complexes = gangnamLoaders.complexes.useData();
  const estimates = gangnamLoaders.estimates.useData();
  const gosi = gangnamLoaders.gosi.useData();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  // undefined = 아직 고르지 않음(s12면 넘겨받은 단지를 연다), null = 검색 화면
  const [pickedState, setPicked] = useState<Complex | null | undefined>(undefined);
  const picked =
    pickedState !== undefined
      ? pickedState
      : initialId
        ? (complexes.data?.complexes.find((c) => c.complex_id === initialId) ?? null)
        : null;
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(
    () => (complexes.data ? searchComplexes(complexes.data.complexes, query) : []),
    [complexes.data, query],
  );
  useEffect(() => {
    if (!picked) inputRef.current?.focus();
  }, [picked]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (picked) setPicked(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picked, onClose]);

  const onInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      setPicked(results[active]!);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 px-4 pt-[10vh]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="지역·단지 검색"
        className="flex max-h-[75vh] w-full max-w-xl flex-col overflow-hidden rounded-card bg-white shadow-xl"
      >
        {picked ? (
          <ComplexSummary
            complex={picked}
            rows={(estimates.data?.rows ?? []).filter((r) => r.complex_id === picked.complex_id)}
            baseMonth={estimates.data?.base_month ?? null}
            gosi={gosi.data ?? null}
            mode={mode}
            initialBand={initialBand}
            onBack={() => setPicked(null)}
            onDone={onClose}
          />
        ) : (
          <>
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <IconSearch />
              <input
                ref={inputRef}
                role="combobox"
                aria-expanded={results.length > 0}
                aria-controls="complex-search-list"
                aria-activedescendant={results[active] ? `complex-opt-${active}` : undefined}
                aria-label="단지 이름 또는 법정동"
                placeholder="단지 이름 또는 법정동(예: 은마, 대치동)"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onInputKey}
                className="w-full bg-transparent text-[15px] outline-none"
              />
              <kbd className="rounded border border-border px-1.5 py-0.5 text-xs text-ink-muted">
                Esc
              </kbd>
            </div>
            <ul
              id="complex-search-list"
              role="listbox"
              aria-label="검색 결과"
              className="overflow-y-auto py-1"
            >
              {complexes.status === 'loading' && (
                <li className="px-4 py-3 text-sm text-ink-muted">불러오는 중…</li>
              )}
              {complexes.status === 'error' && (
                <li className="px-4 py-3 text-sm text-warn-text">
                  단지 목록을 불러오지 못했어요({complexes.error})
                </li>
              )}
              {complexes.status === 'ready' && query && results.length === 0 && (
                <li className="px-4 py-3 text-sm text-ink-muted">
                  맞는 단지가 없어요(지금은 강남구 아파트만 있어요)
                </li>
              )}
              {results.map((c, i) => (
                <li
                  key={c.complex_id}
                  id={`complex-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => setPicked(c)}
                  className={`flex cursor-pointer items-center justify-between px-4 py-2.5 text-sm ${i === active ? 'bg-primary-soft' : ''}`}
                >
                  <span className="font-medium text-ink">{c.name}</span>
                  <span className="text-xs text-ink-muted">
                    {c.dong_name} · 거래 {c.trade_count_36m}건
                  </span>
                </li>
              ))}
            </ul>
            <p className="border-t border-border px-4 py-2 text-xs text-ink-muted">
              ↑↓로 고르고 Enter로 열어요 · 강남구 아파트(국토교통부 실거래·공동주택 단지 자료)
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function ComplexSummary({
  complex: c,
  rows,
  baseMonth,
  gosi,
  mode,
  initialBand,
  onBack,
  onDone,
}: {
  complex: Complex;
  rows: EstimateRow[];
  baseMonth: string | null;
  gosi: GosiFile | null;
  mode: SearchMode;
  initialBand: AreaBand | null;
  onBack: () => void;
  onDone: () => void;
}) {
  const setSection = useAnalysisStore((s) => s.setSection);
  const navigate = useNavigate();
  const firstEstimated =
    (initialBand && rows.some((r) => r.area_band === initialBand) ? initialBand : null) ??
    rows.find((r) => r.mid_man !== null)?.area_band ??
    rows[0]?.area_band ??
    null;
  const [band, setBand] = useState<AreaBand | null>(firstEstimated);
  const gosiLines = complexGosiLines(gosi, c.complex_id);
  const choosable = mode === 's06' || mode === 's12';
  const backRef = useRef<HTMLButtonElement>(null);
  useEffect(() => backRef.current?.focus(), []);
  const row = rows.find((r) => r.area_band === band) ?? null;

  const apply = () => {
    if (!band || !baseMonth) return;
    const src = row ? estimateSource(row, baseMonth) : ({ kind: 'no_estimate' } as const);
    setSection('mortgage', {
      selectedComplex: { complexId: c.complex_id, name: c.name, band },
      priceSource: src,
      unitFloor: null,
      ...(src.kind === 'estimate' && row?.mid_man ? { priceMan: row.mid_man } : {}),
    });
    onDone();
    if (mode === 's12') navigate(getScreen('S06').path);
  };

  return (
    <div className="overflow-y-auto p-5" data-testid="complex-summary">
      <button
        ref={backRef}
        type="button"
        onClick={onBack}
        className="text-sm text-primary-ink hover:underline"
      >
        ← 검색으로
      </button>
      <h2 className="mt-2 text-lg font-semibold text-ink">{c.name}</h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-ink-muted">법정동</dt>
        <dd>{c.dong_name}</dd>
        <dt className="text-ink-muted">세대수</dt>
        <dd>
          {c.households === null ? '정보 없음' : `${c.households.toLocaleString('ko-KR')}세대`}
        </dd>
        <dt className="text-ink-muted">사용승인·건축연도</dt>
        <dd>
          {c.approved_on ?? '사용승인일 정보 없음'} ·{' '}
          {c.build_year === null ? '건축연도 정보 없음' : `${c.build_year}년`}
        </dd>
        {gosiLines.length > 0 && (
          <>
            <dt className="text-ink-muted">관련 계획·사업 고시</dt>
            <dd data-testid="complex-gosi">
              <ul className="space-y-1">
                {gosiLines.map((g) => (
                  <li key={g.key}>
                    {g.name} · {g.stage} · {g.asOf} 기준
                    <span className="block text-xs text-ink-muted">{g.basis}</span>
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
      </dl>
      <h3 className="mt-5 text-sm font-semibold text-ink">
        평형대별 추정 시세 범위{baseMonth ? ` (${monthLabel(baseMonth)} 기준)` : ''}
      </h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-muted">{NO_ESTIMATE_NOTE}</p>
      ) : (
        <div
          role={choosable ? 'radiogroup' : undefined}
          aria-label="평형대"
          className="mt-2 space-y-1.5"
        >
          {rows.map((r) => {
            const body = (
              <>
                <span className="w-16 shrink-0 font-medium">{AREA_BAND_LABEL[r.area_band]}</span>
                {r.mid_man !== null ? (
                  <>
                    <span className="flex-1">{formatRange(r.low_man!, r.high_man!)}</span>
                    <span
                      className="rounded border border-border px-1.5 text-xs"
                      title={METHOD_LABEL[r.primary_method!]}
                    >
                      신뢰도 {r.grade}
                    </span>
                  </>
                ) : (
                  <span className="flex-1 text-ink-muted">추정할 거래가 부족해요</span>
                )}
              </>
            );
            return choosable ? (
              <button
                key={r.area_band}
                type="button"
                role="radio"
                aria-checked={band === r.area_band}
                onClick={() => setBand(r.area_band)}
                className={`flex w-full items-center gap-3 rounded-control border px-3 py-2 text-left text-sm ${band === r.area_band ? 'border-primary bg-primary-soft' : 'border-border'}`}
              >
                {body}
              </button>
            ) : (
              <div
                key={r.area_band}
                className="flex items-center gap-3 rounded-control border border-border px-3 py-2 text-sm"
              >
                {body}
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-3 text-xs text-ink-muted">
        추정 시세는 실거래를 시점 보정해 만든 범위예요. 평형대는 전용면적 기준이에요.
      </p>
      {choosable && (
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={apply}
            disabled={!band}
            className="rounded-control bg-primary-gradient px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {mode === 's12' ? '이 단지로 자금 계획 다시 보기' : '이 단지로 시세 입력'}
          </button>
        </div>
      )}
    </div>
  );
}
