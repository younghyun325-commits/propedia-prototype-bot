/**
 * P13 S13 동네 지도(흐름의 마지막 화면). 원본 지도 대시보드를 이 앱 안으로 옮겼다(src/features/map).
 * - 고른 법정동만 또렷하게(덮개·다른 동 도형 숨김·이동 범위), 동은 ?bjd → store map.bjd → S12 맨 위 동 순서로 정한다.
 * - 단지 점: P32 신호등 핀(engine/fit.ts classifyAll — 칩 바 개수와 같은 결과, lib/fitStore selectComplexFitMap).
 * - URL에는 bjd와 지도 값(sel·c·z·layers·base)만. 사용자 입력 값은 넣지 않는다.
 * 점수·순위 없음.
 */
import NumMark from '../../components/NumMark';
import { maxPurchaseRules } from '../../lib/regionsModel';
import RuleMark from '../../components/RuleMark';
import AcademyBreakdown, { AcademyExcludeSwitch } from '../../components/AcademyBreakdown';
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { dashEntryOf, enterDong, followSelectionIn3d, parseScope, setMapScope, setScopeUrlSync } from '../../features/map/state/mapScope';
import { filledConditionCount } from '../../lib/dashCopy';
import { useLocation } from 'react-router-dom';
import RentRangeTable from '../../components/RentRangeTable';
import { gangnamLoaders } from '../../data/loadGangnam';
import type { GosiFile } from '../../data/gosi';
import { anyBandLabel } from '../../engine/areaBand';
import { isDepositMode, type AssetRowItem, type RegionsInput } from '../../engine/regions';
import { formatRatio } from '../../data/format';
import { DEPOSIT_GE_NOTES, todaySeoul, USE_MODE_LABEL } from '../../lib/depositNotes';
import { complexGosiLines } from '../../lib/gosiView';
import { formatManShort } from '../../lib/money';
import { officetelDisplayName } from '../../lib/officetelNotes';
import { buildOfficetelRegionsInput, buildRegionsInput } from '../../lib/regionsModel';
import { aptBandsOf, offiBandsOf } from '../../engine/conditions/fields';
import {
  bjdFromSearch,
  S13_ALL_MATCH_LABEL,
  S13_GREEN_NOTE,
  S13_PRICE_EDU_LABEL,
  S13_ALL_MATCH_SUFFIX,
  S13_EDU_ONLY_LABEL,
  S13_EDU_ONLY_SUFFIX,
  s13MatchLegend,
} from '../../lib/s13Model';
import {
  complexStatuses,
  dongSummaryOf,
  firstSortedDong,
  type DongSummary,
} from '../../lib/s13Map';
import { useFundingView } from '../../lib/useFundingModel';
import { joinComplexes, officetelCoords } from '../../features/map/joinComplexes';
import { applyPnuOverrides, forcedLinks } from '../../lib/pnuOverrides';
import { mapLoaders } from '../../data/mapData';
import { useAppLayer, type AppCardOpts, type AppPoint } from '../../features/map/state/appLayer';
import { FLOW_COPY } from '../../lib/interestCopy';
import { useMapStore } from '../../features/map/state/useMapStore';
import { selectionFor } from '../../features/map/state/appLayer';
import {
  assetViewOf,
  listingAssetTypes,
  useAnalysisStore,
  type RegionsAssetView,
} from '../../store/analysis';
import { LoadingNote } from './ScreenLayout';
import Disclaimer from '../../components/Disclaimer';
import { getScreen } from '../../screens';
import FavoriteStar from '../../components/FavoriteStar';
import { lookupParcelByPnu } from '../../features/map/parcel/useParcelLookup';
import { UI as MAP_UI } from '../../features/map/copy/ui';
import { FavoritesPanel, S13NextBar } from './S13Favorites';
import type { ComplexEducation, ComplexEducationFile } from '../../data/education';
import {
  academyText,
  childcareText,
  dongEducationLines,
  eduSourceLine,
  elemText,
  libraryText,
  middleText,
} from '../../lib/educationView';
import { ZONE_REF_NOTE, prefChipText } from '../../config/education';
import { appPointFor } from '../../features/map/state/appLayer';
import { pointInFeature } from '../../features/map/map/focus';
import type { Feature, FeatureCollection } from 'geojson';
import TermText from '../../components/TermText';
import FitWhy from '../../components/fit/FitWhy';
import { buildChips, chipLine } from '../../lib/conditionChips';
import { FitDot } from '../../components/fit/FitBadge';
import { useConditionCalc } from '../../lib/useConditionCalc';
import AgeCard from '../../components/age/AgeCard';
import { computeComplexAges, publishAges, type ComplexAge, type ComplexAges } from '../../lib/ageStore';
import type { ComplexBuildings, ComplexUnits } from '../../data/buildings';
import { selectComplexFitMap, useFitStore } from '../../lib/fitStore';
import { countByStatus, FIT_COLOR_NAME, FIT_STATUSES, type FitResult, type FitStatus } from '../../engine/fit';
import type { Trace } from '../../engine/types';
import { useDashMode } from '../../lib/dashMode';
import { useUiPrefs } from '../../store/uiPrefs';
import Accordion from '../../components/dash/Accordion';
import { PromoteScope, PromoteSlot } from '../../components/dash/PromotableSections';
import StatTile from '../../components/dash/StatTile';
import { FIT_TEXT } from '../../engine/fit';
import { FIT_WHY_TITLE, fitSummaryLine } from '../../lib/fitView';
import { TEXT_BUDGET } from '../../config/textBudget';
import AreaInfoSection, { type AreaHead } from '../../components/area/AreaInfoSection';
import LandPriceSection from '../../components/landPrice/LandPriceSection';
import TransitSection from '../../components/transit/TransitSection';
import ProsConsSection from '../../features/map/inspector/ProsConsSection';
import PlanOutlookSection from '../../features/map/inspector/PlanOutlookSection';
import PurposeViewSection, { CardTopSummary } from '../../features/map/inspector/PurposeViewSection';
import { CardPurposeProvider, useCardPurpose } from '../../features/map/inspector/purposeViewData';
import { TYPE_LENS_COPY } from '../../lib/typeLensCopy';

const MapScreen = lazy(() => import('../../features/map/MapScreen'));
/** P31 C-6 지도 맨 위 조건 칩 바 */
const ConditionChipBar = lazy(() => import('../../components/conditions/ConditionChipBar'));

const ASSET_TEXT = { apartment: '아파트', officetel: '오피스텔' } as const;
/** P62 D238 위치 없는 단지 카드 한 줄 */
export const NO_LOCATION_CARD_LINE = '지도 위치를 아직 확인하지 못했어요';
function Num({ label, value, testId }: { label: string; value: ReactNode; testId: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-0.5">
      <dt className="text-ink-muted">
        <TermText text={label} />
      </dt>
      <dd className="font-semibold" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

/** 좌측 '이 동' 탭: S12 같은 동 행의 숫자(dongSummaryOf) + 동 전월세 범위(P12) + 위치 없는 단지 */
function DongPanel({
  summaries,
  limitKnown,
  limitRules = [],
  mode,
  rentRanges,
  types,
  noLocation,
  eduFile,
  eduChips,
  fitCounts,
}: {
  /** P32 B-5 이 동 단지 조건 비교 색별 수(자료 전이면 null) */
  fitCounts: Record<FitStatus, number> | null;
  summaries: DongSummary[];
  limitKnown: boolean;
  /** P20 A-2 조건 맞는 수의 기준인 최대 매입가를 만든 규칙(실거주·아파트일 때) */
  limitRules?: { rule_key: string; verified: boolean; value_null?: boolean }[];
  mode: string;
  rentRanges: Parameters<typeof RentRangeTable>[0]['file'];
  types: readonly ('apartment' | 'officetel')[];
  noLocation: { complexId: string; name: string; assetType: 'apartment' | 'officetel' }[];
  /** P17 B-5 교육 요약(dong_education)과 고른 교육 조건 칩 */
  eduFile: ComplexEducationFile | null;
  eduChips: string[];
}) {
  const first = summaries[0];
  if (!first) return <p className="text-ink-muted">이 동 자료가 없어요</p>;
  return (
    <div className="space-y-4" data-testid="dong-summary-panel">
      <div>
        <h2 className="text-base font-semibold">{first.dong_name}</h2>
        <p className="text-xs text-ink-muted">
          <TermText text={`매수 후 ${mode} · 조건은 매물 조건(S01)·지역 목록(S12)과 같아요`} />
        </p>
      </div>
      {fitCounts && (
        <section className="rounded-control bg-white/60 p-2 text-xs" data-testid="dong-fit">
          <p className="mb-1 font-semibold">이 동 단지 조건 비교</p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {FIT_STATUSES.map((st) => (
              <li key={st} className="inline-flex items-center gap-1" data-testid={`dong-fit-${st}`} data-count={fitCounts[st]}>
                <FitDot status={st} size={18} />
                {FIT_COLOR_NAME[st]} {fitCounts[st]}곳
              </li>
            ))}
          </ul>
          <p className="mt-1 text-ink-muted" data-testid="dong-fit-note">
            <TermText text={S13_GREEN_NOTE} />
          </p>
        </section>
      )}
      {summaries.map((s) => (
        // P20 C-3 <dl> 안에는 dt·dd 묶음만(제목 줄은 dl 밖으로, 모양은 그대로)
        <div
          key={`${s.asset}-${s.band}`}
          className="rounded-control bg-white/60 p-2 text-xs"
          data-testid={`dong-summary-${s.asset}`}
        >
          <p className="mb-1 font-semibold">
            {ASSET_TEXT[s.asset]} · {anyBandLabel(s.band as never)}
          </p>
          <dl>
          <Num
            label={S13_PRICE_EDU_LABEL}
            testId="dong-matches"
            value={
              s.matches === null
                ? `추정 있음 ${s.estimated}곳(자금 계획 전이라 판정 없음)`
                : `${s.matches}곳`
            }
          />
          {s.matches !== null && limitRules.length > 0 && s.asset === 'apartment' && (
            <div className="text-xs text-ink-muted">
              <dt className="inline">최대 매입가 기준</dt>
              <dd className="inline">
                <RuleMark rules={limitRules} testId="dong-limit-mark" />
              </dd>
            </div>
          )}
          {s.deposit_ge > 0 && (
            <Num
              label="받을 보증금 ≥ 추정 시세"
              testId="dong-deposit-ge"
              value={`${s.deposit_ge}곳`}
            />
          )}
          <Num
            label="추정 시세 중앙값"
            testId="dong-median"
            value={
              s.median_price === null
                ? '추정 없음'
                : `${formatManShort(s.median_price)} (${s.median_n}곳)`
            }
          />
          <Num
            label="계획·사업 고시"
            testId="dong-gosi"
            value={`항목 ${s.gosi_items} · 사업 ${s.gosi_projects}`}
          />
          </dl>
        </div>
      ))}
      {!limitKnown && (
        <p className="text-xs text-ink-muted">
          자금 계획(S09)을 마치면 가격까지 비교해 단지 색을 칠해요
        </p>
      )}
      <section className="rounded-control bg-white/60 p-2 text-xs" data-testid="dong-edu-panel">
        <p className="mb-1 font-semibold">이 동 교육 시설</p>
        <ul>
          {dongEducationLines(
            eduFile?.dong_education.find((d) => d.bjd_code === first.bjd_code),
          ).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        {eduChips.length > 0 &&
          summaries.map((s) => (
            <div key={s.asset} className="mt-1">
              <p className="text-ink-muted">
                {ASSET_TEXT[s.asset]} · 교육 조건({eduChips.join(' · ')})
              </p>
              <p data-testid={`dong-edu-pass-${s.asset}`}>
                {S13_EDU_ONLY_LABEL}{' '}
                <span className="font-semibold">{s.edu_pass ?? 0}곳</span>
                {S13_EDU_ONLY_SUFFIX}
              </p>
              <p data-testid={`dong-all-pass-${s.asset}`}>
                {S13_ALL_MATCH_LABEL}{' '}
                <span className="font-semibold">
                  {s.matches === null ? '자금 계획 전' : `${s.matches}곳`}
                </span>
                {S13_ALL_MATCH_SUFFIX}
                {s.edu_excluded + s.edu_unknown > 0 && (
                  <span className="text-ink-muted">
                    {' '}
                    (가격 조건은 맞지만 교육 조건으로 빠짐 {s.edu_excluded}곳
                    {s.edu_unknown > 0 ? ` · 위치·자료 없음 ${s.edu_unknown}곳` : ''})
                  </span>
                )}
              </p>
            </div>
          ))}
        {eduChips.length > 0 && (
          <p className="mt-1" data-testid="dong-academy-exclude">
            <AcademyExcludeSwitch testId="dong-academy-exclude-switch" />
            <span className="ml-1 text-ink-muted">(켜면 학원 조건 판정과 지도 단지 색에 반영돼요)</span>
          </p>
        )}
        <p className="mt-1 text-ink-muted">
          동 경계 안 시설 수 · 거리는 직선거리(걸어서 재는 거리가 아니에요)
        </p>
      </section>
      <div className="text-xs">
        <RentRangeTable file={rentRanges} bjd={first.bjd_code} assetTypes={types} headingLevel={3} />
      </div>
      <section className="text-xs" data-testid="no-location">
        <h3 className="font-semibold">위치 없음 {noLocation.length}곳</h3>
        {noLocation.length === 0 ? (
          <p className="text-ink-muted">이 동 단지는 모두 지도에 있어요</p>
        ) : (
          <>
            <p className="text-ink-muted">
              원본 단지 대표점·GIS 건물 중심점이 모두 없어 지도에 그리지 않았어요
            </p>
            <ul className="mt-1 list-disc pl-4">
              {noLocation.map((n) => (
                <li key={n.complexId}>
                  {n.name} ({ASSET_TEXT[n.assetType]})
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section className="text-xs text-ink-muted">
        <p>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#5d34a9] align-middle" />{' '}
          <span data-testid="legend-match">{s13MatchLegend(eduChips.length > 0)}</span>
          <span className="ml-3 mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#b9a3e0] align-middle" />{' '}
          그 밖
          <span className="ml-3 mr-1 inline-block h-2.5 w-2.5 rounded-full border-2 border-[#8b9099] bg-white align-middle" />{' '}
          받을 보증금 ≥ 추정 시세
        </p>
      </section>
    </div>
  );
}

/** 인스펙터 맨 위 이 앱 카드 */
/** P17 B-5 인스펙터 이 앱 카드의 교육 칸(각 줄에 출처·기준일, 통학구역 참고 문구) */
function EduCard({ e, f }: { e: ComplexEducation | undefined; f: ComplexEducationFile | null }) {
  const academyExclude = useAnalysisStore((s) => s.preferences.academyExclude === true);
  if (!f) return null;
  if (!e)
    return (
      <div data-testid="card-edu">
        <p className="font-semibold">교육 시설</p>
        <p className="text-ink-muted">위치 없음(판정 안 함)</p>
      </div>
    );
  const line = (label: string, value: string, src: string, testId: string) => (
    <li data-testid={testId}>
      <span className="text-ink-muted">{label}</span> <TermText text={value} />
      <span className="block text-xs text-ink-muted">
        <TermText text={src} />
      </span>
    </li>
  );
  return (
    <div data-testid="card-edu">
      <p className="font-semibold">교육 시설 (직선거리)</p>
      <ul className="space-y-1">
        {line(
          '초등학교',
          elemText(e),
          `${eduSourceLine(f, 'schools')} · ${eduSourceLine(f, 'zones')}`,
          'card-edu-elem',
        )}
        {e.elem.zone && (
          <li className="text-xs text-warn-text" data-testid="card-edu-zone-note">
            <TermText text={`통학구역 판정은 참고용이에요. ${ZONE_REF_NOTE}`} />
          </li>
        )}
        {line('중학교', middleText(e), eduSourceLine(f, 'schools'), 'card-edu-middle')}
        <li data-testid="card-edu-academy">
          <span className="text-ink-muted">학원</span> {academyText(e, academyExclude)}
          <span className="block text-xs text-ink-muted">{eduSourceLine(f, 'academies')}</span>
          <AcademyBreakdown e={e} testId="card-academy-breakdown" />
        </li>
        {line('도서관', libraryText(e), eduSourceLine(f, 'libraries'), 'card-edu-library')}
        {line(
          '어린이집·유치원',
          childcareText(e),
          e.childcare ? eduSourceLine(f, 'daycare') : '어린이집·유치원 자료를 확보하지 못했어요',
          'card-edu-childcare',
        )}
      </ul>
      <p className="mt-1 text-xs text-ink-muted">
        위치 기준: {e.loc_basis === 'origin_point' ? '원본 단지 대표점' : 'GIS 건물 중심점'} ·
        걸어서 재는 거리가 아니에요
      </p>
    </div>
  );
}

function AppCard({
  p,
  row,
  gosi,
  mode,
  band,
  edu,
  eduFile,
  fit,
  fitTrace,
  building,
  age,
  ages,
  units,
}: {
  /** P34 E-4 건물 나이(자료 전이면 undefined) */
  building?: ComplexBuildings;
  age?: ComplexAge;
  ages?: ComplexAges | null;
  units?: ComplexUnits;
  /** P32 D 이 단지 조건 비교 결과(자료 전이면 undefined) */
  fit?: FitResult;
  fitTrace?: Trace | null;
  p: AppPoint;
  row: AssetRowItem | undefined;
  gosi: GosiFile | null;
  mode: RegionsInput['mode'];
  band: string;
  edu: ComplexEducation | undefined;
  eduFile: ComplexEducationFile | null;
}) {
  const dep = isDepositMode(mode);
  const lines = complexGosiLines(gosi, p.complexId);
  return (
    <div className="space-y-2 text-xs" data-testid="app-card-body">
      {/* P14 C-2: 카드 맨 위 별(평형대는 지금 고른 평형대) */}
      <div className="flex items-center justify-between gap-2">
        <FavoriteStar
          input={{
            kind: p.assetType === 'officetel' ? 'officetel' : 'complex',
            id: p.complexId,
            bjd_code: p.bjd,
            area_band: row?.row.area_band ?? band,
          }}
          name={p.name}
        />
        {p.pnu && (
          <button
            type="button"
            data-testid="card-parcel"
            onClick={() => void lookupParcelByPnu(p.pnu!)}
            className="rounded-control border border-border px-2 py-1 text-xs hover:bg-white"
          >
            {MAP_UI.parcel.view}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <span className="rounded-full bg-brand-indigo/10 px-2 py-0.5 font-semibold text-brand-indigo">
          이 앱 분석
        </span>
        <span className="text-ink-muted">{ASSET_TEXT[p.assetType]}</span>
      </div>
      <p className="text-sm font-semibold">{p.name}</p>
      {fit && <FitWhy result={fit} trace={fitTrace ?? null} />}
      {!row ? (
        <p className="text-ink-muted">고른 평형대에는 추정 시세가 없어요</p>
      ) : (
        <dl>
          <Num
            label={`추정 범위(${anyBandLabel(row.row.area_band as never)})`}
            testId="card-range"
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
          <Num label="신뢰도" testId="card-grade" value={row.row.grade ?? '—'} />
          <Num
            label="전세가율"
            testId="card-jeonse"
            value={row.jeonse_ratio === null ? '자료 없음' : formatRatio(row.jeonse_ratio)}
          />
          {dep && (
            <Num
              label="필요한 내 돈(중심값 기준)"
              testId="card-funds"
              value={
                row.funds_needed === null ? (
                  '보증금 자료 없음'
                ) : (
                  <>
                    {formatManShort(row.funds_needed)}
                    <NumMark kind="funds" k={`${row.complex_id}|${row.row.area_band}`} lo={row.funds_needed} />
                  </>
                )
              }
            />
          )}
        </dl>
      )}
      {row?.deposit_ge && (
        <p className="text-warn" data-testid="card-deposit-ge">
          {DEPOSIT_GE_NOTES[0]}
        </p>
      )}
      <div>
        <p className="font-semibold">관련 사업</p>
        {lines.length ? (
          <ul className="list-disc pl-4">
            {lines.map((g) => (
              <li key={`${g.name}-${g.stage}`}>
                {g.name} · {g.stage}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted">
            <TermText text="연결된 계획·사업 고시 없음" />
          </p>
        )}
      </div>
      <AgeCard building={building} age={age} ages={ages ?? null} units={units} />
      <EduCard e={edu} f={eduFile} />
      <p className="text-ink-muted">
        위치:{' '}
        <TermText text={p.coord === 'origin' ? '실거래 신고 지번 필지 경계 대표점' : 'GIS건물통합정보 건물 중심점'} />
      </p>
    </div>
  );
}

/** 접힌 섹션 요약 한 줄(글자 예산 28자, D49): 넘치면 자르고 전체는 펼친 본문에 그대로 있다 */
function fitLine(s: string | null | undefined, max = TEXT_BUDGET.summaryMax): string {
  const t = (s ?? '').trim();
  return t.replace(/\s+/g, '').length <= max ? t : `${t.slice(0, max - 1)}…`;
}

/**
 * P38 F-2 대시보드 단지 카드: 머리(이름·동·색 배지·별) · 숫자 3개(준공 연도·세대수·지금 색 기준 상태) · 접힌 섹션 묶음.
 * "왜 이 색이에요?"가 맨 위(요약은 접혀도 보임). 문구·숫자는 P37 카드(AppCard)와 같고 기본 상태에서 보이는 양만 줄였다(펼치면 그대로).
 */
/** "왜 이 색이에요?" 섹션. P56 D190 카드 글자 예산을 넘는 카드만(3단계) 머리 요약을 숨긴다 — 맨 위 요약이 같은 까닭을 말한다 */
function FitWhyAccordion({ summary, children }: { summary: string; children: ReactNode }) {
  const { squeeze = 0 } = useCardPurpose();
  return (
    <Accordion title={FIT_WHY_TITLE} summary={squeeze >= 3 ? undefined : summary} testId="dash-sec-fit" promote>
      {children}
    </Accordion>
  );
}

/** '평형 정보' 섹션. P58 D216 카드 글자 예산을 넘는 카드만(6단계) 머리 요약을 숨긴다('공시지가 추이' 머리가 더해져서) */
function AreaInfoSqueezed({ complexId, head }: { complexId: string; head: AreaHead | null }) {
  const { squeeze = 0 } = useCardPurpose();
  return <AreaInfoSection complexId={complexId} head={head} hideSummary={squeeze >= 6} />;
}

/** P62 '가까운 역' 한 줄. 카드 글자 예산을 넘는 카드만(7단계) 머리에서 거리 숫자를 빼고 역 이름·걷는 시간만(거리는 펼친 곳에 그대로) */
function TransitSqueezed({ complexId, hasLocation }: { complexId: string; hasLocation: boolean }) {
  const { squeeze = 0 } = useCardPurpose();
  return <TransitSection complexId={complexId} hasLocation={hasLocation} short={squeeze >= 7} />;
}

export function DashAppCard({
  p,
  row,
  gosi,
  mode,
  band,
  edu,
  eduFile,
  fit,
  fitTrace,
  building,
  age,
  ages,
  units,
  households,
  dongName,
  flow,
  areaHead,
  estimateAsOf,
}: Parameters<typeof AppCard>[0] & {
  households: number | null;
  dongName: string | null;
  /** P49 좋은 점·아쉬운 점 가격 줄 기준월(estimates.json base_month) */
  estimateAsOf?: string | null;
  flow?: AppCardOpts['flow'];
  /** P44 평형 정보 머리(complexes.json area_bands·K-apt 여부). 아파트 단지만 */
  areaHead?: AreaHead | null;
}) {
  const colorMode = useUiPrefs((s) => s.mapColorMode);
  // P62 D238 위치 없는 단지는 점 없이(계획대로 되면·정비사업 해당 여부·걷는 시간 = 위치 확인 전)
  const point = useMemo(() => (p.noLocation || !Number.isFinite(p.lon) || !Number.isFinite(p.lat) ? null : ([p.lon, p.lat] as const)), [p.noLocation, p.lon, p.lat]);
  const proConFacts = useMemo(
    () => ({ assetType: p.assetType, estimateAsOf: estimateAsOf ?? null, educationSources: eduFile?.sources ?? null }),
    [p.assetType, estimateAsOf, eduFile],
  );
  const dep = isDepositMode(mode);
  const lines = complexGosiLines(gosi, p.complexId);
  const year = building?.approvedYear ?? (building?.approvedDate ? Number(building.approvedDate.slice(0, 4)) : null);
  const statusText =
    colorMode === 'age'
      ? age?.years !== null && age?.years !== undefined
        ? `준공 ${age.years}년`
        : '날짜 없음'
      : fit
        ? FIT_TEXT[fit.status]
        : '—';
  const range =
    row && row.row.low_man !== null && row.row.high_man !== null
      ? `${formatManShort(row.row.low_man)} ~ ${formatManShort(row.row.high_man)}`
      : '추정 없음';
  return (
    // P48 D133 섹션 묶음(인스펙터가 바깥 묶음을 두면 그대로 지나감 — 흐름 카드 ①은 이 카드가 묶음). 단지를 바꾸면 처음부터
    <PromoteScope key={p.complexId}>
    {/* P54 D183 카드 안 목적 탭(단지마다 처음 값 = 전체 목적, 저장 안 함) */}
    <CardPurposeProvider bjd={p.bjd}>
    <div className="space-y-2 text-xs" data-testid="app-card-body" data-dash="1">
      <div className="flex items-start gap-2" data-testid="dash-card-head">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold" title={p.name} data-role="name">
            {p.name}
          </p>
          <p className="truncate text-ink-muted">
            {dongName && <span data-role="name">{dongName}</span>}
            {dongName ? ' · ' : ''}
            {ASSET_TEXT[p.assetType]}
          </p>
        </div>
        {colorMode === 'fit' && fit && <FitDot status={fit.status} size={18} />}
        <FavoriteStar
          input={{
            kind: p.assetType === 'officetel' ? 'officetel' : 'complex',
            id: p.complexId,
            bjd_code: p.bjd,
            area_band: row?.row.area_band ?? band,
          }}
          name={p.name}
        />
      </div>
      {/* P48 D133 펼친 섹션이 올라오는 자리(카드 머리 바로 아래) */}
      {/* P56 D190 전체 목적 요약 한 줄(단지 이름 줄 바로 아래, unset이면 없음) */}
      {fit && <CardTopSummary result={fit} facts={proConFacts} point={point} bjd={p.bjd} />}
      <PromoteSlot />
      <div className="grid grid-cols-3 gap-1.5" data-testid="dash-card-stats">
        <StatTile label="준공 연도" value={year ?? '—'} tone={year ? 'default' : 'muted'} testId="dash-stat-year" />
        <StatTile label="세대수" value={households !== null ? households.toLocaleString('ko-KR') : '—'} tone={households !== null ? 'default' : 'muted'} testId="dash-stat-households" />
        <StatTile label={colorMode === 'age' ? '건물 나이' : '조건 비교'} value={statusText} testId="dash-stat-status" />
      </div>
      {/* P62 D236 가까운 역·걷는 시간(직선 기준) — 기본 정보 바로 아래, 단지 카드를 열 때 complex-transit.json을 한 번 받음 */}
      {!point && (
        <p className="text-xs text-ink-muted" role="note" data-testid="card-no-location">
          {NO_LOCATION_CARD_LINE}
        </p>
      )}
      <TransitSqueezed complexId={p.complexId} hasLocation={!!point} />
      <div className="space-y-1" data-testid="dash-card-sections">
        {/* P49 B-2·C-2 "왜 이 색이에요?" 바로 위: 좋은 점·아쉬운 점(늘) → 계획대로 되면(관련 사업이 있을 때만). 둘 다 기본 접힘·섹션 올리기 대상 */}
        {/* P55 3-5 오피스텔 카드: 업무용·주거용은 자료로 알 수 없음 */}
        {p.assetType === 'officetel' && (
          <p className="text-xs text-ink-muted" data-testid="officetel-use-note">
            {TYPE_LENS_COPY.officetelNote}
          </p>
        )}
        {/* P54 D172 "나에게 중요한 것"(목적 탭·한 줄 요약·규칙 순서) — 좋은 점·아쉬운 점 바로 위, 옛 "알아 둘 규칙"을 담음 */}
        {fit && <PurposeViewSection result={fit} trace={fitTrace ?? null} facts={proConFacts} complexId={p.complexId} point={point} />}
        {fit && (
          <ProsConsSection
            result={fit}
            trace={fitTrace ?? null}
            facts={proConFacts}
            complexId={p.complexId}
            name={p.name}
            dongName={dongName}
            point={point}
          />
        )}
        <PlanOutlookSection point={point} />
        {fit && (
          <FitWhyAccordion summary={fitLine(fitSummaryLine(fit) ?? FIT_TEXT[fit.status])}>
            <FitWhy result={fit} trace={fitTrace ?? null} />
          </FitWhyAccordion>
        )}
        {/* P44 D-1 평형 정보: "왜 이 색이에요?" 바로 아래(흐름 카드 ①도 같은 자리, "더 보기" 안에는 넣지 않음). 오피스텔은 없음 */}
        {p.assetType !== 'officetel' && <AreaInfoSqueezed complexId={p.complexId} head={areaHead ?? null} />}
        {/* P58 공시지가 추이: 평형 정보 바로 아래(아파트·오피스텔 모두, 펼칠 때만 자료를 받음 — 판정·목적과 상관없음 D209) */}
        <LandPriceSection complexId={p.complexId} officetel={p.assetType === 'officetel'} />

        {flow?.planned}
        <MoreWrap flow={!!flow} extra={flow?.more}>
        <Accordion title="추정 시세" summary={fitLine(range)} testId="dash-sec-price" promote>
          {!row ? (
            <p className="text-ink-muted">고른 평형대에는 추정 시세가 없어요</p>
          ) : (
            <dl>
              <Num
                label={`추정 범위(${anyBandLabel(row.row.area_band as never)})`}
                testId="card-range"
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
              <Num label="신뢰도" testId="card-grade" value={row.row.grade ?? '—'} />
              <Num label="전세가율" testId="card-jeonse" value={row.jeonse_ratio === null ? '자료 없음' : formatRatio(row.jeonse_ratio)} />
              {dep && (
                <Num
                  label="필요한 내 돈(중심값 기준)"
                  testId="card-funds"
                  value={
                    row.funds_needed === null ? (
                      '보증금 자료 없음'
                    ) : (
                      <>
                        {formatManShort(row.funds_needed)}
                        <NumMark kind="funds" k={`${row.complex_id}|${row.row.area_band}`} lo={row.funds_needed} />
                      </>
                    )
                  }
                />
              )}
            </dl>
          )}
          {row?.deposit_ge && (
            <p className="text-warn" data-testid="card-deposit-ge">
              {DEPOSIT_GE_NOTES[0]}
            </p>
          )}
        </Accordion>
        <Accordion title="관련 사업" summary={lines.length ? `${lines.length}건` : '없음'} testId="dash-sec-gosi" promote>
          {lines.length ? (
            <ul className="list-disc pl-4">
              {lines.map((g) => (
                <li key={`${g.name}-${g.stage}`}>
                  {g.name} · {g.stage}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-muted">
            <TermText text="연결된 계획·사업 고시 없음" />
          </p>
          )}
        </Accordion>
        <Accordion title="건물·높이" summary={year ? `${year}년 사용승인` : '날짜 없음'} testId="dash-sec-building" promote>
          <AgeCard building={building} age={age} ages={ages ?? null} units={units} />
        </Accordion>
        <Accordion title="교육" summary={edu ? '학교·학원·도서관' : '자료 없음'} testId="dash-sec-edu" promote>
          <EduCard e={edu} f={eduFile} />
        </Accordion>
        <Accordion title="위치·필지" summary={!point ? '위치 확인 전' : p.coord === 'origin' ? '필지 대표점' : '건물 중심점'} testId="dash-sec-loc" promote>
          <p className="text-ink-muted">
            위치: {!point ? '위치 확인 전' : <TermText text={p.coord === 'origin' ? '실거래 신고 지번 필지 경계 대표점' : 'GIS건물통합정보 건물 중심점'} />}
          </p>
          {p.pnu && (
            <button
              type="button"
              data-testid="card-parcel"
              onClick={() => void lookupParcelByPnu(p.pnu!)}
              className="mt-1 rounded-control border border-border px-2 py-1 text-xs hover:bg-white"
            >
              {MAP_UI.parcel.view}
            </button>
          )}
        </Accordion>
        </MoreWrap>
      </div>
    </div>
    </CardPurposeProvider>
    </PromoteScope>
  );
}

/**
 * P43 D-1 관심 단지 흐름 카드 ① 단지 확인: 기존 카드의 나머지 섹션(추정 시세·관련 사업·건물·교육·위치)과
 * 인스펙터 섹션(주변 미래 사업·실거래)을 지우지 않고 접힌 "더 보기" 하나 안으로. 흐름 카드가 아니면 그대로.
 */
function MoreWrap({ flow, extra, children }: { flow: boolean; extra?: ReactNode; children: ReactNode }) {
  if (!flow) return <>{children}</>;
  return (
    <Accordion title={FLOW_COPY.more} summary={FLOW_COPY.moreSummary} testId="flow-more">
      <div className="space-y-1">
        {children}
        {extra}
      </div>
    </Accordion>
  );
}

export default function S13MapPage() {
  const location = useLocation();
  const view = useFundingView({ productKinds: ['mortgage', 'credit'] });
  const set = useAnalysisStore((s) => s.setSection);
  const rv = useAnalysisStore((s) => s.regions);
  const storedBjd = useAnalysisStore((s) => s.map.bjd);
  const listing = useAnalysisStore((s) => s.listing);
  const assetView: RegionsAssetView = assetViewOf({ listing });
  const types = listingAssetTypes({ listing });
  const needOffi = assetView !== 'apartment';
  const complexes = gangnamLoaders.complexes.useData();
  const estimates = gangnamLoaders.estimates.useData();
  const rents = gangnamLoaders.rentCompare.useData();
  const index = gangnamLoaders.index.useData();
  const gosi = gangnamLoaders.gosi.useData();
  const rentRanges = gangnamLoaders.rentRanges.useData();
  // P14 A-3: 사람 결정(없거나 못 읽으면 지금 규칙 그대로)
  const pnuOv = gangnamLoaders.pnuOverrides.useData();
  const oComplexes = gangnamLoaders.officetelComplexes.useData(needOffi);
  const oEstimates = gangnamLoaders.officetelEstimates.useData(needOffi);
  const oRents = gangnamLoaders.officetelRentCompare.useData(needOffi);
  const oBuildings = gangnamLoaders.officetels.useData(needOffi);
  const origin = mapLoaders.originApartments.useData();
  const eduFile = gangnamLoaders.complexEducation.useData();
  // P34 건물 나이: 단지 대표 사용승인일 + 연한 규칙 → 나이 구분(지도 핀·범례·배지·인스펙터가 같은 결과)
  const cbFile = gangnamLoaders.complexBuildings.useData();
  const unitsFile = gangnamLoaders.complexUnits.useData();
  const originApts = useMemo(
    () => origin.data?.features.map((f) => f.properties) ?? null,
    [origin.data],
  );
  const { model, rules, rates, indices, sections, asOf } = view;
  const ages = useMemo(() => (cbFile.data && rules ? computeComplexAges(cbFile.data, rules) : null), [cbFile.data, rules]);
  useEffect(() => {
    publishAges(ages);
  }, [ages]);
  const cbById = useMemo(() => new Map((cbFile.data?.complexes ?? []).map((c) => [c.complexId, c])), [cbFile.data]);
  // P38 F-2 대시보드 카드 숫자 칸 '세대수'(complexes.json households, K-apt 기본 정보)
  const householdsById = useMemo(
    () => new Map((complexes.data?.complexes ?? []).map((c) => [c.complex_id, c.households ?? null] as const)),
    [complexes.data],
  );
  // P44 평형 정보 접힌 머리: 자료 파일을 받기 전에도 complexes.json 값만으로
  const areaHeadById = useMemo(
    () =>
      new Map(
        (complexes.data?.complexes ?? []).map((c) => [c.complex_id, { bands: c.area_bands, kapt: c.source === 'kapt' } satisfies AreaHead] as const),
      ),
    [complexes.data],
  );
  const unitsById = useMemo(() => new Map((unitsFile.data?.complexes ?? []).map((c) => [c.complexId, c])), [unitsFile.data]);
  const today = useMemo(() => todaySeoul(), []);
  const settled = (s: string) => s !== 'loading';
  const ready =
    complexes.status === 'ready' &&
    estimates.status === 'ready' &&
    settled(rents.status) &&
    settled(index.status) &&
    settled(gosi.status) &&
    settled(eduFile.status) &&
    view.status !== 'loading' &&
    (!needOffi ||
      (oComplexes.status === 'ready' &&
        oEstimates.status === 'ready' &&
        settled(oRents.status) &&
        settled(oBuildings.status)));
  const ctx = useMemo(
    () => (rules ? { rules, asOf, rates, indices } : null),
    [rules, asOf, rates, indices],
  );
  const input = useMemo(
    () =>
      ready && complexes.data && estimates.data
        ? buildRegionsInput({
            sections,
            model,
            ctx,
            complexes: complexes.data,
            estimates: estimates.data,
            rents: rents.data ?? null,
            index: index.data ?? null,
            gosi: gosi.data ?? null,
            today,
            education: eduFile.data ?? null,
          })
        : null,
    [
      ready,
      sections,
      model,
      ctx,
      complexes.data,
      estimates.data,
      rents.data,
      index.data,
      gosi.data,
      today,
      eduFile.data,
    ],
  );
  const offiInput = useMemo(
    () =>
      input && needOffi && oComplexes.data && oEstimates.data
        ? buildOfficetelRegionsInput({
            base: input,
            sections,
            model,
            ctx,
            complexes: oComplexes.data,
            estimates: oEstimates.data,
            rents: oRents.data ?? null,
          })
        : null,
    [input, needOffi, sections, model, ctx, oComplexes.data, oEstimates.data, oRents.data],
  );
  // P31 조건 평형대가 여러 개면 평형대마다 지역 입력을 만든다(지도 색·'이 동' 숫자 모두 같은 엔진, 평형대 하나면 지금과 같음)
  const aptBandKey = aptBandsOf(sections).join(',');
  const offiBandKey = offiBandsOf(sections).join(',');
  const parts: RegionsInput[] = useMemo(() => {
    if (!input) return [];
    const apt =
      assetView === 'officetel'
        ? []
        : aptBandKey.split(',').map((b) =>
            b === input.band
              ? input
              : buildRegionsInput({
                  band: b as never,
                  sections,
                  model,
                  ctx,
                  complexes: complexes.data!,
                  estimates: estimates.data!,
                  rents: rents.data ?? null,
                  index: index.data ?? null,
                  gosi: gosi.data ?? null,
                  today,
                  education: eduFile.data ?? null,
                }),
          );
    if (assetView === 'apartment') return apt;
    if (!offiInput || !oComplexes.data || !oEstimates.data) return [];
    const offi = offiBandKey.split(',').map((b) =>
      b === offiInput.band
        ? offiInput
        : buildOfficetelRegionsInput({
            band: b as never,
            base: input,
            sections,
            model,
            ctx,
            complexes: oComplexes.data!,
            estimates: oEstimates.data!,
            rents: oRents.data ?? null,
          }),
    );
    return [...apt, ...offi];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, offiInput, assetView, aptBandKey, offiBandKey]);
  const cur = parts[0] ?? null;
  const dongCodes = useMemo(() => new Set(input?.dongs.map((d) => d.bjd_code) ?? []), [input]);
  const valid = (c: string | null | undefined) => (c && dongCodes.has(c) ? c : null);

  // 들어올 때: ?bjd → 저장된 동 → S12 맨 위 동. 고른 동은 store map.bjd에 남긴다
  const [initialSearch] = useState(location.search);
  const dash = useDashMode();
  // P39 C-1·C-2 대시보드: 지도 범위 상태(state/mapScope.ts) 하나. 들어올 때 주소 d=(없으면 옛 bjd=, 그것도 없으면 강남구 전체) —
  // store map.bjd·S12 맨 위 동은 쓰지 않는다(새로 열면 늘 구 전체). 옛 bjd=는 d=로 바꿔 둔다(replace). 뒤로·앞으로 가기로 범위가 바뀐다.
  // 지도 store가 들어올 때 읽을 주소(MapScreen resetFromUrl): 대시보드는 옛 bjd= → d=, 구 전체인데 v=3d면 v를 뺀 주소(순수 계산)
  const [entry] = useState(() => (dash ? dashEntryOf(initialSearch) : { search: initialSearch, scope: null, dropped3d: false }));
  const mapSearch = entry.search;
  useLayoutEffect(() => {
    if (!dash || !entry.scope) return;
    setScopeUrlSync(true);
    setMapScope(entry.scope, 'replace');
    // v=3d인데 동이 없으면 2D로 열고 3D 버튼 안내를 한 번(F-3)
    if (entry.dropped3d) {
      useMapStore.setState({ view: null });
      useAppLayer.setState({ hint3d: true });
      try {
        window.history.replaceState(window.history.state, '', `${window.location.pathname}${entry.search}${window.location.hash}`);
      } catch {
        /* 주소를 못 바꿔도 화면은 그대로 */
      }
    }
    // 들어올 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!dash) return;
    const onPop = () => setMapScope(parseScope(window.location.search), 'none');
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      setScopeUrlSync(false);
    };
  }, [dash]);
  const scopeBjdNow = useAppLayer((s) => s.bjd);
  // URL 값(?bjd)은 들어올 때 한 번 store에 넣는다(그 뒤에는 동 칩이 store map.bjd를 바꾼다). 데이터를 받기 전이라 먼저 반영된다
  useEffect(() => {
    if (dash) return;
    const u = bjdFromSearch(initialSearch);
    if (u) set('map', { bjd: u });
    // 들어올 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const bjd = dash ? valid(scopeBjdNow) : cur ? (valid(storedBjd) ?? firstSortedDong(cur, rv)) : null;
  // P31 관심 동을 바꾸면 지금 동이 관심 동 밖일 때 관심 동 첫 곳으로(들어올 때 ?bjd는 그대로). P39 대시보드는 범위를 자동으로 바꾸지 않는다
  const interestKey = (sections.conditions.dongs ?? []).join(',');
  const interestSeen = useRef(interestKey);
  useEffect(() => {
    if (interestKey === interestSeen.current) return;
    interestSeen.current = interestKey;
    if (dash) return;
    const list = interestKey ? interestKey.split(',') : [];
    if (list.length && bjd && !list.includes(bjd)) set('map', { bjd: list[0]! });
  }, [interestKey, bjd, set, dash]);
  // P31 C-6 지도 맨 위 조건 칩 바(위에서부터 조건 칩 바 · 동 칩 · 규제 칩). P38 대시보드는 상단 바 '내 조건' 버튼으로 합쳐 지도 위에 두지 않는다
  useEffect(() => {
    if (dash) return;
    useAppLayer.setState({
      conditionBar: (
        <Suspense fallback={<div className="h-12" aria-hidden="true" />}>
          <ConditionChipBar screen="S13" />
        </Suspense>
      ),
    });
    return () => useAppLayer.setState({ conditionBar: null });
  }, [dash]);
  // P39 F-3 3D는 동 범위에서만: 구 전체인데 3D(화면 설정에서 온 값)면 2D로(화면 설정은 그대로)
  const view3d = useMapStore((s) => s.view === '3d');
  useEffect(() => {
    // 범위는 store에서 바로 읽는다(들어올 때 맞춘 값이 이 렌더의 값보다 먼저일 수 있음)
    if (dash && !useAppLayer.getState().bjd && view3d) useMapStore.setState({ view: null });
  }, [dash, scopeBjdNow, view3d]);
  useEffect(() => {
    if (!bjd || dash) return;
    // 같은 렌더에서 ?bjd가 먼저 store에 들어갔으면 그 값을 따른다(다음 렌더에서 bjd가 그 동으로 바뀐다)
    const now = useAnalysisStore.getState().map.bjd;
    if (now && now !== bjd && dongCodes.has(now)) return;
    if (bjd !== storedBjd) set('map', { bjd });
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get('bjd') !== bjd) {
        q.set('bjd', bjd);
        const s = q.toString().replaceAll('%2C', ',').replaceAll('%3A', ':');
        window.history.replaceState(window.history.state, '', `${window.location.pathname}?${s}`);
      }
    } catch {
      /* 주소를 못 바꿔도 화면은 그대로 */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bjd]);

  // P32 단지 조건 비교: 칩 바와 같은 계산(조건이 바뀌면 300ms 뒤 한 번). 핀 색은 같은 결과를 선택자로 읽는다
  const cc = useConditionCalc();
  const fitAll = useFitStore((st) => st.fit);
  const fitMap = useFitStore(selectComplexFitMap);
  const fitCounts = useMemo(() => (fitAll && bjd ? countByStatus(fitAll.value, [bjd]) : null), [fitAll, bjd]);

  const join = useMemo(() => {
    if (!originApts || !complexes.data) return null;
    const ov = pnuOv.data?.overrides ?? [];
    const apts = types.includes('apartment')
      ? applyPnuOverrides(
          complexes.data.complexes.map((c) => ({
            complex_id: c.complex_id,
            name: c.name,
            bjd_code: c.bjd_code,
            pnu: c.pnu,
            apt_seqs: c.apt_seqs,
            lat: c.lat,
            lon: c.lon,
            // P49 A-2 같은 자리 이전 단지 기록 판정(K-apt 사용승인 연도 → 실거래 건축연도)
            build_year: c.approved_on ? Number(c.approved_on.slice(0, 4)) : (c.build_year ?? null),
          })),
          ov,
        )
      : [];
    const offi =
      types.includes('officetel') && oComplexes.data && oBuildings.data
        ? officetelCoords(
            oComplexes.data.complexes.map((o) => ({
              officetel_id: o.officetel_id,
              name: officetelDisplayName(o),
              bjd_code: o.bjd_code,
              pnu: o.pnu ?? null,
            })),
            oBuildings.data.buildings,
          )
        : [];
    const st = complexStatuses(parts);
    // P32 핀 색 = 단지 조건 비교(fit.ts classifyAll, selectComplexFitMap — 3D와 같은 선택자)
    // P14: "필지 보기"용 대표 PNU(사람 결정 반영)
    const pnuOf = new Map<string, string | null>([
      ...apts.map((a) => [a.complex_id, a.pnu] as const),
      ...offi.map((o) => [o.officetel_id, o.pnu] as const),
    ]);
    const j = joinComplexes(
      originApts,
      apts,
      offi,
      (id) => fitMap[id]?.status ?? 'gray',
      forcedLinks(pnuOv.data?.overrides ?? []),
    );
    return {
      ...j,
      points: j.points.map((p) => ({ ...p, pnu: pnuOf.get(p.complexId) ?? null, age: ages?.byId[p.complexId]?.cls ?? 'unknown' })),
      rows: st.rows,
    };
  }, [originApts, complexes.data, oComplexes.data, oBuildings.data, types, parts, pnuOv.data, fitMap, ages]);

  const summaries = useMemo(
    () =>
      bjd
        ? parts.map((p) => dongSummaryOf(p, bjd)).filter((x): x is DongSummary => x !== null)
        : [],
    [parts, bjd],
  );
  const mode = input?.mode ?? 'live';
  const favorites = useAnalysisStore((s) => s.favorites);
  // P17 B-5 교육: 단지별 자료·고른 조건 칩·통학구역 레이어(기본 꺼짐) + 고른 단지 구역 외곽선
  const eduById = useMemo(
    () => new Map((eduFile.data?.complexes ?? []).map((c) => [c.id, c])),
    [eduFile.data],
  );
  const eduChips = useMemo(
    () => (input?.education?.prefs ?? []).map(prefChipText),
    [input?.education?.prefs],
  );
  const [zonesOn, setZonesOn] = useState(false);
  const selected = useMapStore((s) => s.selected);
  const selPoint = join ? appPointFor(join.points, selected) : null;
  const hasZones = !!eduFile.data?.zones_file;
  const zoneFile = gangnamLoaders.schoolZones.useData(hasZones && (zonesOn || !!selPoint));
  const zones = useMemo((): FeatureCollection | null => {
    const fc = zoneFile.data;
    if (!fc) return null;
    const out: Feature[] = [];
    if (zonesOn)
      for (const f of fc.features)
        out.push({ ...(f as unknown as Feature), properties: { ...f.properties, role: 'all' } });
    if (selPoint) {
      const z = fc.features.find((f) =>
        pointInFeature(
          [selPoint.lon, selPoint.lat],
          f as unknown as Parameters<typeof pointInFeature>[1],
        ),
      );
      if (z)
        out.push({
          ...(z as unknown as Feature),
          properties: { ...z.properties, role: 'selected' },
        });
    }
    return { type: 'FeatureCollection', features: out };
  }, [zoneFile.data, zonesOn, selPoint]);
  useEffect(() => {
    useAppLayer.setState({
      zoneLayer: hasZones
        ? {
            on: zonesOn,
            toggle: () => setZonesOn((v) => !v),
            source: eduFile.data ? eduSourceLine(eduFile.data, 'zones') : '',
          }
        : null,
      zones,
    });
  }, [hasZones, zonesOn, zones, eduFile.data]);
  useEffect(() => () => useAppLayer.setState({ zoneLayer: null, zones: null }), []);
  const band = cur ? String(cur.band) : '';
  const limitKnown = parts.some(
    (p) =>
      (isDepositMode(p.mode) || p.assetType === 'officetel'
        ? (p.equityMan ?? null)
        : p.maxPriceMan) !== null,
  );

  // P20 A-2 '이 동' 조건 맞는 수의 기준(최대 매입가) 규칙
  const limitRules = useMemo(
    () => (isDepositMode(mode) ? [] : maxPurchaseRules(view.sections, view.model)),
    [mode, view.sections, view.model],
  );

  // 지도에 넘길 값(화면 메모리, URL·저장 없음)
  useEffect(() => {
    if (!input || !join || (!bjd && !dash)) return;
    const noLoc = join.noLocation.filter((n) => n.bjd === bjd);
    useAppLayer.setState({
      // P39 대시보드는 범위(appLayer.bjd)를 mapScope가 정한다 — 여기서 덮어쓰지 않는다
      ...(dash ? {} : { bjd }),
      dongs: input.dongs.map((d) => ({ bjd_code: d.bjd_code, name: d.dong_name })),
      points: join.points,
      noLocation: join.noLocation,
      dongPanel: (
        <DongPanel
          summaries={summaries}
          limitKnown={limitKnown}
          limitRules={limitRules}
          mode={USE_MODE_LABEL[mode].replace(/^매수 후 /, '')}
          rentRanges={rentRanges.data ?? null}
          types={types}
          noLocation={noLoc}
          eduFile={eduFile.data ?? null}
          eduChips={eduChips}
          fitCounts={fitCounts}
        />
      ),
      card: (p, opts) => {
        const cardProps = {
          p,
          row: join.rows.get(p.complexId),
          gosi: gosi.data ?? null,
          mode,
          band,
          edu: eduById.get(p.complexId),
          eduFile: eduFile.data ?? null,
          fit: fitAll?.value.byId[p.complexId],
          fitTrace: fitAll?.trace ?? null,
          building: cbById.get(p.complexId),
          age: ages?.byId[p.complexId],
          ages,
          units: unitsById.get(p.complexId),
        };
        if (dash)
          return (
            <DashAppCard
              {...cardProps}
              households={householdsById.get(p.complexId) ?? null}
              dongName={input.dongs.find((d) => d.bjd_code === p.bjd)?.dong_name ?? null}
              flow={opts?.flow}
              areaHead={areaHeadById.get(p.complexId) ?? null}
              estimateAsOf={estimates.data?.base_month ?? null}
            />
          );
        return <AppCard {...cardProps} />;
      },
      // P39 대시보드: 동 바꾸기 = 동 들어가기(history push). 옛 흐름은 store map.bjd
      setBjd: (code) => (dash ? enterDong(code) : set('map', { bjd: code })),
      favoriteIds: favorites.filter((f) => f.kind !== 'parcel').map((f) => f.id),
      favoritesPanel: (
        <FavoritesPanel
          favorites={favorites}
          bjd={bjd ?? ''}
          names={
            new Map([
              ...join.points.map((p) => [p.complexId, p.name] as const),
              ...join.noLocation.map((n) => [n.complexId, n.name] as const),
            ])
          }
          points={join.points}
          dongName={(code) => input.dongs.find((d) => d.bjd_code === code)?.dong_name ?? null}
          setBjd={(code) => set('map', { bjd: code })}
        />
      ),
    });
  }, [
    input,
    join,
    bjd,
    summaries,
    limitKnown,
    mode,
    rentRanges.data,
    types,
    gosi.data,
    set,
    favorites,
    band,
    eduById,
    eduFile.data,
    eduChips,
    limitRules,
    fitCounts,
    fitAll,
    cbById,
    unitsById,
    ages,
    dash,
    householdsById,
    areaHeadById,
    estimates.data,
  ]);

  // P32 C-3 범례: 예산 없음 안내·조건 요약 한 줄(칩 바와 같은 함수)
  const chips = buildChips(cc.profile, { dongName: cc.dongName, limitTarget: cc.limitTarget });
  const conditionLine = chipLine(chips);
  // P39 D-2 사람이 채운 조건이 있는가(첫 방문 카드·'내 조건 n'과 같은 셈, lib/dashCopy filledConditionCount)
  const conditionsFilled = filledConditionCount(chips) > 0;
  const noBudget = !!view.model && !(view.model.equityMan > 0);
  useEffect(() => {
    useAppLayer.setState({ conditionLine, noBudget, conditionsFilled });
  }, [conditionLine, noBudget, conditionsFilled]);
  // P39 동 범위에서 그 동 + 이웃 동 단지 핀(bjd-adjacency.json, 경계 5m 안으로 닿는 동)
  const adjFile = gangnamLoaders.bjdAdjacency.useData(dash);
  useEffect(() => {
    if (adjFile.data) useAppLayer.setState({ adjacency: adjFile.data.adjacency });
  }, [adjFile.data]);
  // P39 C-1 예외: 3D가 켜진 상태에서 다른 동의 단지를 고르면 그 동으로 범위를 바꾼다(3D는 동 범위에서만)
  useEffect(() => {
    if (dash && selPoint) followSelectionIn3d(selPoint.bjd);
  }, [dash, selPoint]);
  useEffect(() => () => useAppLayer.setState({ fitFilter: [], ageFilter: [], noBudget: false, conditionLine: '' }), []);

  // ?sel=cx:{id}로 들어왔는데 원본 단지와 이어진 단지면 원본 인스펙터(apt)로 바꾼다
  useEffect(() => {
    if (!join) return;
    const s = useMapStore.getState().selected;
    if (s?.kind !== 'cx') return;
    const p = join.points.find((x) => x.complexId === s.id);
    if (p?.originId) useMapStore.getState().select(selectionFor(p));
  }, [join]);

  const error =
    complexes.error ??
    estimates.error ??
    view.error ??
    origin.error ??
    (needOffi ? (oComplexes.error ?? oEstimates.error) : undefined);
  if (!input || !cur || !join || (!bjd && !dash)) {
    return (
      <div className="p-8">
        <h1 className="sr-only">{getScreen('S13').title}</h1>
        <LoadingNote error={error ?? null} />
        <Disclaimer className="mt-4" />
      </div>
    );
  }
  return (
    <div className="flex min-h-[480px] flex-1 flex-col" data-testid="s13-map-page">
      <h1 className="sr-only">{getScreen('S13').title}</h1>
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0">
          <Suspense fallback={<div className="h-full bg-surface" data-testid="map-loading" />}>
            <MapScreen initialSearch={mapSearch} />
          </Suspense>
        </div>
      </div>
      {/* P14 D-1: 고지 줄 위 고정 바 "다음 · 즐겨찾기 정리 (n개)" */}
      <S13NextBar />
      {/* 요약 패널이 없는 화면이라 고지를 지도 아래 한 줄로 */}
      <Disclaimer className="border-t border-border px-4 py-2" />
    </div>
  );
}
