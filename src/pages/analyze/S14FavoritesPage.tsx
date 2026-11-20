/**
 * P14 D-2 S14 즐겨찾기 정리(기본형). 지도(S13)에서 별표한 단지·오피스텔·필지를 카드로 보여 준다.
 * - 단지: 이름, 유형, 동, 평형대, 추정 시세 범위·신뢰도, 필요한 내 돈(전세·월세), 연결된 계획·사업 고시, 메모, 빼기, 순서 바꾸기(위/아래)
 *   숫자는 S12·S13과 같은 엔진(regionsModel → engine/regions assetRows)으로, 즐겨찾기한 평형대 기준이다.
 * - 필지: 지번·용도지역·면적만. 토지 정보는 저장하지 않으므로 이번 화면 세션에서 조회한 값만 보이고, 없으면 "지도에서 보기"로 다시 조회한다.
 * - 비교표는 만들지 않는다. P18: "다음 · 중개사무소 찾기"를 켰다(즐겨찾기 1개 이상, 보이면 다음 화면 묶음을 미리 받음).
 * 점수·순위 없음. 순서는 사용자가 정한 순서 그대로.
 */
import FitWhy from '../../components/fit/FitWhy';
import BuiltYearCell from '../../components/age/BuiltYearCell';
import { useConditionCalc } from '../../lib/useConditionCalc';
import { classifyAll, profileWithBand, type FitResult } from '../../engine/fit';
import type { Trace } from '../../engine/types';
import NumMark from '../../components/NumMark';
import { educationSummaryLine } from '../../lib/educationView';
import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { gangnamLoaders } from '../../data/loadGangnam';
import { formatRatio } from '../../data/format';
import { anyBandLabel } from '../../engine/areaBand';
import { addressFromPnu } from '../../engine/placeAddress';
import { isDepositMode, type AssetRowItem, type RegionsInput } from '../../engine/regions';
import { sessionParcels } from '../../features/map/parcel/useParcelLookup';
import { complexGosiLines } from '../../lib/gosiView';
import { formatManShort } from '../../lib/money';
import { officetelDisplayName } from '../../lib/officetelNotes';
import { buildOfficetelRegionsInput, buildRegionsInput } from '../../lib/regionsModel';
import { s13Url } from '../../lib/s13Model';
import { complexStatuses } from '../../lib/s13Map';
import { useFundingView } from '../../lib/useFundingModel';
import { todaySeoul } from '../../lib/depositNotes';
import { FAVORITE_MEMO_MAX, type Favorite } from '../../store/favorites';
import { useAnalysisStore, type AnalysisSections } from '../../store/analysis';
import { getScreen, nextButtonLabel } from '../../screens';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import { FAV_KIND_TEXT } from './S13Favorites';
import { usePrefetchScreen } from '../../components/usePrefetchScreen';
import TermText from '../../components/TermText';

export const S14_EMPTY = '아직 별표한 단지가 없어요';
export const S14_GO_MAP = '지도로 가기';
/** P15 A-1 다음 버튼 규칙("다음 · {다음 화면 navLabel}"). P18: 즐겨찾기가 있으면 켬 */
export const S14_NEXT_LABEL = nextButtonLabel(getScreen('S15'));
export const S14_PARCEL_RELOOKUP =
  '토지 정보는 저장하지 않아요. 지도에서 보기로 다시 조회해 주세요';

/** 지도에서 보기 주소(그 동·그 단지 선택). 필지는 sel=parcel:{PNU} */
export function favoriteMapUrl(f: Favorite): string {
  if (f.kind === 'parcel') return `${s13Url({ bjd: f.bjd_code })}&sel=parcel:${f.id}`;
  return s13Url({ bjd: f.bjd_code, complexId: f.id });
}

function Row({ label, value, testId }: { label: string; value: React.ReactNode; testId: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 text-sm">
      <dt className="text-ink-muted">
        <TermText text={label} />
      </dt>
      <dd className="text-right font-medium" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

function FavoriteCard({
  f,
  index,
  total,
  name,
  dongName,
  row,
  mode,
  gosiLines,
  eduLine,
  fit,
}: {
  f: Favorite;
  index: number;
  total: number;
  name: string;
  dongName: string | null;
  row: AssetRowItem | null | undefined;
  mode: RegionsInput['mode'];
  gosiLines: { name: string; stage: string }[];
  /** P17 B-6 교육 요약 한 줄(교육 자료가 없으면 null) */
  eduLine: string | null;
  /** P32 E 즐겨찾기한 평형대 기준 조건 비교 결과(필지·자료 전이면 undefined) */
  fit?: { result: FitResult; trace: Trace } | undefined;
}) {
  const remove = useAnalysisStore((s) => s.removeFavorite);
  const reorder = useAnalysisStore((s) => s.reorder);
  const setMemo = useAnalysisStore((s) => s.setMemo);
  const navigate = useNavigate();
  const dep = isDepositMode(mode);
  const parcel = f.kind === 'parcel' ? sessionParcels.get(f.id) : undefined;
  return (
    <li
      className="rounded-card border border-border bg-white p-4"
      data-testid="fav-card"
      data-key={f.key}
    >
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-muted">
            {FAV_KIND_TEXT[f.kind]} · {dongName ?? f.bjd_code}
            {f.area_band ? ` · ${anyBandLabel(f.area_band as never)}` : ''}
          </p>
          <h2 className="text-base font-semibold" data-testid="fav-name">
            {name}
          </h2>
          {f.kind !== 'parcel' && (
            <p className="text-xs">
              <BuiltYearCell complexId={f.id} prefix />
            </p>
          )}
        </div>
        {fit && (
          <div className="basis-full" data-testid="fav-fit">
            <FitWhy result={fit.result} trace={fit.trace} testId="fav-fit-why" fold />
          </div>
        )}
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="rounded-control border border-border px-2 py-1 text-xs disabled:opacity-40"
            aria-label={`${name} 위로`}
            data-testid="fav-up"
            disabled={index === 0}
            onClick={() => reorder(f.key, -1)}
          >
            ↑ 위로
          </button>
          <button
            type="button"
            className="rounded-control border border-border px-2 py-1 text-xs disabled:opacity-40"
            aria-label={`${name} 아래로`}
            data-testid="fav-down"
            disabled={index === total - 1}
            onClick={() => reorder(f.key, 1)}
          >
            ↓ 아래로
          </button>
          <button
            type="button"
            className="rounded-control border border-border px-2 py-1 text-xs text-ink-sub"
            aria-label={`${name} 즐겨찾기에서 빼기`}
            data-testid="fav-remove"
            onClick={() => remove(f.key)}
          >
            빼기
          </button>
        </div>
      </div>

      <dl className="mt-3">
        {f.kind === 'parcel' ? (
          <>
            <Row label="용도지역" testId="fav-zone" value={parcel?.zone ?? '—'} />
            <Row
              label="면적"
              testId="fav-area"
              value={parcel?.area_m2 != null ? `${parcel.area_m2.toLocaleString('ko-KR')}㎡` : '—'}
            />
            {!parcel && (
              <div className="mt-1 text-xs text-ink-muted">
                <dt className="sr-only">필지 정보</dt>
                <dd data-testid="fav-parcel-note">{S14_PARCEL_RELOOKUP}</dd>
              </div>
            )}
          </>
        ) : !row ? (
          <div className="text-sm text-ink-muted">
          <dt className="sr-only">추정 시세</dt>
          <dd data-testid="fav-no-estimate">
            {f.area_band
              ? `${anyBandLabel(f.area_band as never)}에는 추정 시세가 없어요`
              : '평형대를 정하지 않아 추정 시세를 고르지 못했어요'}
          </dd>
          </div>
        ) : (
          <>
            <Row
              label="추정 범위"
              testId="fav-range"
              value={
                row.row.low_man !== null && row.row.high_man !== null && row.row.mid_man !== null ? (
                  <>
                    {`${formatManShort(row.row.low_man)} ~ ${formatManShort(row.row.high_man)} (중심 ${formatManShort(row.row.mid_man)})`}
                    <NumMark kind="est-range" k={`${row.complex_id}|${row.row.area_band}`} lo={row.row.low_man} hi={row.row.high_man} complex={row.complex_id} area={row.row.area_band} />
                  </>
                ) : (
                  '—'
                )
              }
            />
            <Row label="신뢰도" testId="fav-grade" value={row.row.grade ?? '—'} />
            <Row
              label="전세가율"
              testId="fav-jeonse"
              value={row.jeonse_ratio === null ? '자료 없음' : formatRatio(row.jeonse_ratio)}
            />
            {dep && (
              <Row
                label="필요한 내 돈(중심값 기준)"
                testId="fav-funds"
                value={
                  row.deposit_ge
                    ? '받을 보증금이 추정 시세 이상'
                    : row.funds_needed === null
                      ? '보증금 자료 없음'
                      : (
                          <>
                            {formatManShort(row.funds_needed)}
                            <NumMark kind="funds" k={`${row.complex_id}|${row.row.area_band}`} lo={row.funds_needed} />
                          </>
                        )
                }
              />
            )}
          </>
        )}
        {f.kind !== 'parcel' && eduLine && (
          <div className="mt-2 text-sm text-ink-sub">
            <dt className="sr-only">교육 시설</dt>
            <dd data-testid="fav-edu">
              <TermText text={eduLine} />
              <span className="ml-1 text-xs text-ink-muted">(직선거리)</span>
            </dd>
          </div>
        )}
        {f.kind !== 'parcel' && (
          <div className="mt-2 text-sm">
            <dt className="text-ink-muted">
              <TermText text="연결된 계획·사업 고시" />
            </dt>
            <dd data-testid="fav-gosi">
              {gosiLines.length ? (
                <ul className="list-disc pl-5">
                  {gosiLines.map((g) => (
                    <li key={`${g.name}-${g.stage}`}>
                      {g.name} · {g.stage}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-ink-muted">연결된 계획·사업 고시 없음</span>
              )}
            </dd>
          </div>
        )}
      </dl>

      <label className="mt-3 block text-xs text-ink-muted">
        메모({(f.memo ?? '').length}/{FAVORITE_MEMO_MAX})
        <textarea
          className="mt-1 block w-full rounded-control border border-border p-2 text-sm text-ink"
          rows={2}
          maxLength={FAVORITE_MEMO_MAX}
          value={f.memo ?? ''}
          data-testid="fav-memo"
          onChange={(e) => setMemo(f.key, e.target.value)}
        />
      </label>
      <button
        type="button"
        className="mt-3 rounded-control bg-primary-softer px-3 py-1.5 text-sm font-medium text-primary"
        data-testid="fav-map"
        onClick={() => navigate(favoriteMapUrl(f))}
      >
        지도에서 보기
      </button>
    </li>
  );
}

export default function S14FavoritesPage() {
  const favorites = useAnalysisStore((s) => s.favorites);
  const academyExclude = useAnalysisStore((s) => s.preferences.academyExclude === true);
  const { attach: prefetchRef, onMouseEnter: prefetchHover, onFocus: prefetchFocus } = usePrefetchScreen<HTMLAnchorElement>(favorites.length ? 'S15' : undefined);
  const sorted = useMemo(() => [...favorites].sort((a, b) => a.order - b.order), [favorites]);
  const view = useFundingView({ productKinds: ['mortgage', 'credit'] });
  // P32 E 즐겨찾기한 평형대 기준으로 단지 조건 비교(칩 바와 같은 자료·같은 엔진)
  const cc = useConditionCalc();
  const fitByKey = useMemo(() => {
    const out = new Map<string, { result: FitResult; trace: Trace }>();
    if (!cc.fitData) return out;
    for (const f of favorites) {
      if (f.kind === 'parcel' || !f.area_band) continue;
      const type = f.kind === 'officetel' ? 'officetel' : 'apartment';
      const all = classifyAll(profileWithBand(cc.profile, type, f.area_band), cc.fitData);
      const r = all.value.byId[f.id];
      if (r) out.set(f.key, { result: r, trace: all.trace });
    }
    return out;
  }, [favorites, cc.fitData, cc.profile]);
  const needOffi = sorted.some((f) => f.kind === 'officetel');
  const complexes = gangnamLoaders.complexes.useData();
  const estimates = gangnamLoaders.estimates.useData();
  const rents = gangnamLoaders.rentCompare.useData();
  const index = gangnamLoaders.index.useData();
  const gosi = gangnamLoaders.gosi.useData();
  const oComplexes = gangnamLoaders.officetelComplexes.useData(needOffi);
  const oEstimates = gangnamLoaders.officetelEstimates.useData(needOffi);
  const oRents = gangnamLoaders.officetelRentCompare.useData(needOffi);
  const eduFile = gangnamLoaders.complexEducation.useData();
  const eduById = useMemo(
    () => new Map((eduFile.data?.complexes ?? []).map((c) => [c.id, c])),
    [eduFile.data],
  );
  const { model, rules, rates, indices, sections, asOf } = view;
  const today = useMemo(() => todaySeoul(), []);
  const settled = (s: string) => s !== 'loading';
  const ready =
    complexes.status === 'ready' &&
    estimates.status === 'ready' &&
    settled(rents.status) &&
    settled(index.status) &&
    settled(gosi.status) &&
    view.status !== 'loading' &&
    (!needOffi ||
      (oComplexes.status === 'ready' && oEstimates.status === 'ready' && settled(oRents.status)));
  const ctx = useMemo(
    () => (rules ? { rules, asOf, rates, indices } : null),
    [rules, asOf, rates, indices],
  );

  // 즐겨찾기한 평형대마다 S12·S13과 같은 입력을 만들어 그 행을 고른다
  const rowsByKey = useMemo(() => {
    const out = new Map<string, AssetRowItem | null>();
    if (!ready || !complexes.data || !estimates.data) return out;
    const cache = new Map<string, Map<string, AssetRowItem>>();
    for (const f of sorted) {
      if (f.kind === 'parcel' || !f.area_band) continue;
      const ck = `${f.kind}:${f.area_band}`;
      if (!cache.has(ck)) {
        const sec: AnalysisSections =
          f.kind === 'officetel'
            ? { ...sections, regions: { ...sections.regions, officetelBand: f.area_band as never } }
            : { ...sections, regions: { ...sections.regions, band: f.area_band as never } };
        const base = buildRegionsInput({
          sections: sec,
          model,
          ctx,
          complexes: complexes.data,
          estimates: estimates.data,
          rents: rents.data ?? null,
          index: index.data ?? null,
          gosi: gosi.data ?? null,
          today,
        });
        const input =
          f.kind === 'officetel' && oComplexes.data && oEstimates.data
            ? buildOfficetelRegionsInput({
                base,
                sections: sec,
                model,
                ctx,
                complexes: oComplexes.data,
                estimates: oEstimates.data,
                rents: oRents.data ?? null,
              })
            : f.kind === 'officetel'
              ? null
              : base;
        cache.set(ck, input ? complexStatuses([input]).rows : new Map());
      }
      out.set(f.key, cache.get(ck)!.get(f.id) ?? null);
    }
    return out;
  }, [
    ready,
    sorted,
    sections,
    model,
    ctx,
    complexes.data,
    estimates.data,
    rents.data,
    index.data,
    gosi.data,
    today,
    oComplexes.data,
    oEstimates.data,
    oRents.data,
  ]);

  const names = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of complexes.data?.complexes ?? []) m.set(c.complex_id, c.name);
    for (const o of oComplexes.data?.complexes ?? [])
      m.set(o.officetel_id, officetelDisplayName(o));
    return m;
  }, [complexes.data, oComplexes.data]);
  const dongNames = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of complexes.data?.complexes ?? []) m.set(c.bjd_code, c.dong_name);
    return m;
  }, [complexes.data]);
  const mode = (buildModeOf(sections) ?? 'live') as RegionsInput['mode'];

  const next = getScreen('S15');
  return (
    <ScreenLayout id="S14">
      {sorted.length === 0 ? (
        <section
          className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-card border border-dashed border-border bg-surface text-center"
          data-testid="s14-empty"
        >
          <p className="text-base font-medium text-ink-sub">{S14_EMPTY}</p>
          <Link
            to={getScreen('S13').path}
            className="rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white"
            data-testid="s14-go-map"
          >
            {S14_GO_MAP}
          </Link>
        </section>
      ) : !ready ? (
        <LoadingNote error={complexes.error ?? estimates.error ?? view.error ?? null} />
      ) : (
        <ol className="space-y-3" data-testid="s14-list">
          {sorted.map((f, i) => {
            const dong = dongNames.get(f.bjd_code) ?? null;
            const name =
              f.kind === 'parcel'
                ? ((
                    sessionParcels.get(f.id)?.jibun ??
                    (dong ? addressFromPnu(f.id, dong).address : null)
                  )?.replace(/^서울특별시 강남구 /, '') ?? f.id)
                : (names.get(f.id) ?? f.id);
            return (
              <FavoriteCard
                key={f.key}
                f={f}
                index={i}
                total={sorted.length}
                name={name}
                dongName={dong}
                row={rowsByKey.get(f.key)}
                mode={mode}
                gosiLines={f.kind === 'parcel' ? [] : complexGosiLines(gosi.data ?? null, f.id)}
                eduLine={eduFile.data ? educationSummaryLine(eduById.get(f.id), academyExclude) : null}
                fit={fitByKey.get(f.key)}
              />
            );
          })}
        </ol>
      )}
      <div className="mt-6 flex items-center justify-end gap-3">
        {sorted.length === 0 ? (
          <>
            <span className="text-xs text-ink-muted">단지를 하나 이상 별표해 주세요</span>
            <button
              type="button"
              disabled
              aria-disabled="true"
              data-testid="s14-next"
              className="rounded-control bg-border px-4 py-2 text-sm font-semibold text-ink-muted"
            >
              {S14_NEXT_LABEL}
            </button>
          </>
        ) : (
          <Link
            to={next.path}
            ref={prefetchRef}
            onMouseEnter={prefetchHover}
            onFocus={prefetchFocus}
            data-testid="s14-next"
            className="rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white"
          >
            {S14_NEXT_LABEL}
          </Link>
        )}
      </div>
    </ScreenLayout>
  );
}

function buildModeOf(s: AnalysisSections): string | undefined {
  return s.listing?.use;
}
