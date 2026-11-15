import { useEffect, useMemo, useRef, useState } from 'react';
import FavoriteStar from './FavoriteStar';
import MapLink from './MapLink';
import { useNavigate } from 'react-router-dom';
import { gangnamLoaders } from '../data/loadGangnam';
import type { GosiFile } from '../data/gosi';
import { complexGosiLines } from '../lib/gosiView';
import { getScreen } from '../screens';
import type { Complex } from '../data/gangnam';
import type { EstimateRow } from '../data/estimates';
import {
  AREA_BAND_LABEL,
  OFFICETEL_BAND_LABEL,
  type AreaBand,
  type OfficetelBand,
} from '../engine/areaBand';
import type { OfficetelComplex, OfficetelEstimateRow } from '../data/officetel';
import {
  JIBUN_ONLY_NOTE,
  isJibunOnlyName,
  officetelDisplayName,
  officetelNotes,
} from '../lib/officetelNotes';
import { METHOD_LABEL, monthLabel } from '../engine/estimate';
import {
  estimateSource,
  formatRange,
  NO_ESTIMATE_NOTE,
  searchAll,
  type SearchHit,
} from '../lib/estimateView';
import { listingAssetTypes, useAnalysisStore } from '../store/analysis';
import RentRangeTable from './RentRangeTable';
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
  initialBand: AreaBand | OfficetelBand | null;
}) {
  const complexes = gangnamLoaders.complexes.useData();
  const estimates = gangnamLoaders.estimates.useData();
  const gosi = gangnamLoaders.gosi.useData();
  // P10 B-6 오피스텔도 검색한다(유형 표시)
  const offis = gangnamLoaders.officetelComplexes.useData();
  const offiEst = gangnamLoaders.officetelEstimates.useData();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  // undefined = 아직 고르지 않음(s12면 넘겨받은 단지를 연다), null = 검색 화면
  const [pickedState, setPicked] = useState<SearchHit | null | undefined>(undefined);
  const initialHit = useMemo(() => {
    if (!initialId) return null;
    const c = complexes.data?.complexes.find((x) => x.complex_id === initialId);
    if (c)
      return {
        type: 'apartment' as const,
        id: c.complex_id,
        name: c.name,
        dong_name: c.dong_name,
        trades: c.trade_count_36m,
        complex: c,
      };
    const o = offis.data?.complexes.find((x) => x.officetel_id === initialId);
    return o
      ? {
          type: 'officetel' as const,
          id: o.officetel_id,
          name: o.name,
          dong_name: o.dong_name,
          trades: o.trade_count_36m,
          officetel: o,
        }
      : null;
  }, [initialId, complexes.data, offis.data]);
  const picked = pickedState !== undefined ? pickedState : initialHit;
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(
    () =>
      complexes.data ? searchAll(complexes.data.complexes, offis.data?.complexes ?? [], query) : [],
    [complexes.data, offis.data, query],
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
        {picked && picked.type === 'dong' ? (
          <DongSummary bjd={picked.bjd_code} name={picked.name} onBack={() => setPicked(null)} />
        ) : picked && picked.type === 'officetel' ? (
          <OfficetelSummary
            o={picked.officetel}
            rows={(offiEst.data?.rows ?? []).filter((r) => r.complex_id === picked.id)}
            baseMonth={offiEst.data?.base_month ?? null}
            notes={officetelNotes(offiEst.data ?? null)}
            mode={mode}
            initialBand={initialBand as OfficetelBand | null}
            onBack={() => setPicked(null)}
            onDone={onClose}
          />
        ) : picked ? (
          <ComplexSummary
            complex={picked.complex}
            rows={(estimates.data?.rows ?? []).filter((r) => r.complex_id === picked.id)}
            baseMonth={estimates.data?.base_month ?? null}
            gosi={gosi.data ?? null}
            mode={mode}
            initialBand={initialBand as AreaBand | null}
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
                  맞는 단지가 없어요(지금은 강남구 아파트·오피스텔만 있어요)
                </li>
              )}
              {results.map((c, i) => (
                <li
                  key={c.id}
                  id={`complex-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => setPicked(c)}
                  className={`flex cursor-pointer items-center justify-between px-4 py-2.5 text-sm ${i === active ? 'bg-primary-soft' : ''}`}
                >
                  <span className="font-medium text-ink">
                    {c.name}
                    <span
                      className="ml-2 rounded border border-border px-1.5 text-xs font-normal text-ink-sub"
                      data-testid="search-type"
                    >
                      {c.type === 'dong'
                        ? '법정동'
                        : c.type === 'officetel'
                          ? '오피스텔'
                          : '아파트'}
                    </span>
                  </span>
                  <span className="text-xs text-ink-muted">
                    {c.type === 'dong'
                      ? `${c.dong_name} · 단지 ${c.trades}개`
                      : `${c.dong_name} · 거래 ${c.trades}건`}
                  </span>
                </li>
              ))}
            </ul>
            <p className="border-t border-border px-4 py-2 text-xs text-ink-muted">
              ↑↓로 고르고 Enter로 열어요 · 강남구 법정동·아파트·오피스텔(국토교통부 실거래·공동주택
              단지 자료)
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** P12 B-3 법정동을 고르면 그 동 전월세 범위(매물 조건에서 고른 유형별) */
function DongSummary({ bjd, name, onBack }: { bjd: string; name: string; onBack: () => void }) {
  const file = gangnamLoaders.rentRanges.useData();
  const listing = useAnalysisStore((s) => s.listing);
  const types = listingAssetTypes({ listing });
  const close = useSearchDialog((s) => s.close);
  return (
    <div className="overflow-y-auto p-5" data-testid="dong-summary">
      <button type="button" onClick={onBack} className="mb-3 text-sm text-primary-ink underline">
        ← 검색으로
      </button>
      <h3 className="mb-2 text-lg font-semibold text-ink">강남구 {name}</h3>
      {file.status === 'loading' ? (
        <p className="text-sm text-ink-muted">불러오는 중…</p>
      ) : (
        <RentRangeTable
          file={file.data ?? null}
          bjd={bjd}
          assetTypes={types}
          title={`${name} 전월세 범위`}
        />
      )}
      {/* P13 동을 고르면 S13 동네 지도로 */}
      <div className="mt-4" data-testid="summary-map">
        <MapLink bjd={bjd} size="md" onNavigate={close} />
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
      <div className="mt-3" data-testid="summary-favorite">
        <FavoriteStar input={{ kind: 'complex', id: c.complex_id, bjd_code: c.bjd_code, ...(band ? { area_band: String(band) } : {}) }} name={c.name} />
      </div>
      <MapRow bjd={c.bjd_code} complexId={c.complex_id} />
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

/** P13 단지 요약의 "지도에서 보기": S13 동네 지도로 이동(그 동, 그 단지 선택) */
function MapRow({ bjd, complexId }: { bjd: string; complexId: string }) {
  const close = useSearchDialog((s) => s.close);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs" data-testid="summary-map">
      <MapLink bjd={bjd} complexId={complexId} size="md" onNavigate={close} />
    </div>
  );
}

/** P10 B-6 오피스텔 요약(면적 구간별 추정, 고지 문구, S06 '이 단지로 시세 입력') */
function OfficetelSummary({
  o,
  rows,
  baseMonth,
  notes,
  mode,
  initialBand,
  onBack,
  onDone,
}: {
  o: OfficetelComplex;
  rows: OfficetelEstimateRow[];
  baseMonth: string | null;
  notes: string[];
  mode: SearchMode;
  initialBand: OfficetelBand | null;
  onBack: () => void;
  onDone: () => void;
}) {
  const setSection = useAnalysisStore((s) => s.setSection);
  const navigate = useNavigate();
  const first =
    (initialBand && rows.some((r) => r.area_band === initialBand) ? initialBand : null) ??
    rows.find((r) => r.mid_man !== null)?.area_band ??
    rows[0]?.area_band ??
    null;
  const [band, setBand] = useState<OfficetelBand | null>(first);
  const choosable = mode === 's06' || mode === 's12';
  const row = rows.find((r) => r.area_band === band) ?? null;
  const apply = () => {
    if (!band || !baseMonth) return;
    const src =
      row && row.mid_man !== null && row.grade !== null
        ? ({
            kind: 'estimate',
            grade: row.grade,
            baseMonth,
            lowMan: row.low_man!,
            highMan: row.high_man!,
          } as const)
        : ({ kind: 'no_estimate' } as const);
    setSection('mortgage', {
      selectedComplex: {
        complexId: o.officetel_id,
        name: officetelDisplayName(o),
        band,
        assetType: 'officetel',
      },
      priceSource: src,
      unitFloor: null,
      ...(src.kind === 'estimate' && row?.mid_man ? { priceMan: row.mid_man } : {}),
    });
    onDone();
    if (mode === 's12') navigate(getScreen('S06').path);
  };
  return (
    <div className="overflow-y-auto p-5" data-testid="officetel-summary">
      <button type="button" onClick={onBack} className="text-sm text-primary-ink hover:underline">
        ← 검색으로
      </button>
      <h2 className="mt-2 text-lg font-semibold text-ink">
        {officetelDisplayName(o)} <span className="text-sm font-normal text-ink-sub">오피스텔</span>
      </h2>
      {isJibunOnlyName(o) && (
        <p className="mt-1 text-xs text-warn-text" data-testid="jibun-only-note">
          {JIBUN_ONLY_NOTE}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-ink-muted">법정동</dt>
        <dd>{o.dong_name}</dd>
        <dt className="text-ink-muted">건축연도(실거래)</dt>
        <dd>{o.build_year === null ? '정보 없음' : `${o.build_year}년`}</dd>
        <dt className="text-ink-muted">36개월 거래</dt>
        <dd>
          매매 {o.trade_count_36m}건 · 전월세 {o.rent_count_36m}건
        </dd>
      </dl>
      <h3 className="mt-5 text-sm font-semibold text-ink">
        면적 구간별 추정 시세 범위{baseMonth ? ` (${monthLabel(baseMonth)} 기준)` : ''}
      </h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-muted">{NO_ESTIMATE_NOTE}</p>
      ) : (
        <div
          role={choosable ? 'radiogroup' : undefined}
          aria-label="면적 구간"
          className="mt-2 space-y-1.5"
        >
          {rows.map((r) => {
            const body = (
              <>
                <span className="w-28 shrink-0 font-medium">
                  {OFFICETEL_BAND_LABEL[r.area_band]}
                </span>
                {r.mid_man !== null ? (
                  <>
                    <span className="flex-1">{formatRange(r.low_man!, r.high_man!)}</span>
                    <span className="rounded border border-border px-1.5 text-xs">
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
      <ul
        className="mt-3 list-disc space-y-0.5 pl-5 text-xs text-ink-muted"
        data-testid="officetel-summary-notes"
      >
        {notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <div className="mt-3" data-testid="summary-favorite">
        <FavoriteStar input={{ kind: 'officetel', id: o.officetel_id, bjd_code: o.bjd_code, ...(band ? { area_band: String(band) } : {}) }} name={officetelDisplayName(o)} />
      </div>
      <MapRow bjd={o.bjd_code} complexId={o.officetel_id} />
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
