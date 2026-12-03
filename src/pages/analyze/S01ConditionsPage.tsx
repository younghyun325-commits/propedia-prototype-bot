import { lazy, Suspense, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Accordion,
  Card,
  ChipGroup,
  FieldLabel,
  HeaderChip,
  InfoNote,
  OptionCardGroup,
  Segmented,
  TileGroup,
} from '../../components/form';
import {
  IconApartment,
  IconBuilding,
  IconHammer,
  IconHome,
  IconKey,
  IconLayers,
  IconListCheck,
  IconMapPin,
  IconSchool,
  IconSliders,
  IconTrain,
} from '../../components/Icons';
import {
  DEAL_FIXED_TEXT,
  PROPERTY_TYPES,
  REGIONS,
  ROOMS,
  SIZE_BANDS,
  USE_OPTIONS,
  type PropertyType,
} from '../../config/options';
import {
  PREFERENCES,
  PREFERENCE_CATEGORIES,
  type PreferenceCategoryId,
} from '../../config/preferences';
import { gangnamLoaders } from '../../data/loadGangnam';
import {
  AREA_BANDS,
  OFFICETEL_BANDS,
  anyBandLabel,
  type AreaBand,
  type AssetType,
  type OfficetelBand,
} from '../../engine/areaBand';
import {
  BASELINE_DEFAULT_BAND,
  RANGE_ALL_TRADES_NOTE,
  RANGE_BASIS_TEXT,
  RANGE_MIDDLE_NOTE,
  baselineLines,
} from '../../lib/rentRangeView';
import { getScreen } from '../../screens';
import { listingAssetTypes, listingUse, useAnalysisStore } from '../../store/analysis';
import ScreenLayout from './ScreenLayout';
import type { Quick3Step } from './Quick3Flow';
import { IconChat, IconListCheck as IconDetail, IconArrowRight } from '../../components/Icons';
import { openAiSheet, useConditionUi } from '../../lib/conditionUiStore';
import { AI_FILL_COPY } from '../../lib/conditionCopy';

/** P31 F 질문 3개로 시작(지연 로드) */
const Quick3Flow = lazy(() => import('./Quick3Flow'));
const QUICK_STEPS: readonly Quick3Step[] = ['1', '2', '3', 'confirm'];
/** P41 E-1 '내 AI로 채우기' 시트·미리보기·빈 칸 팝업(옛 흐름 S01에는 상단 바 묶음이 없어 여기서 그린다, 지연 로드) */
const ConditionOverlays = lazy(() => import('../../components/conditions/ConditionOverlays'));

/** P31 F-1 "어떻게 시작할까요?" 카드 3개 */
function StartCards({ onQuick, onDetail }: { onQuick: () => void; onDetail: () => void }) {
  const box = 'flex h-full w-full flex-col items-start gap-1 rounded-card border px-5 py-4 text-left';
  return (
    <section aria-labelledby="start-title" className="mb-6" data-testid="start-cards">
      <h2 id="start-title" className="mb-3 text-lg font-semibold text-ink">
        어떻게 시작할까요?
      </h2>
      <div className="grid gap-3 md:grid-cols-3">
        <button type="button" className={`${box} border-primary-border bg-primary-soft-gradient hover:ring-1 hover:ring-primary-border`} onClick={onQuick} data-testid="start-quick3">
          <span className="flex items-center gap-2 text-base font-semibold text-primary-ink">
            질문 3개로 빠르게 <IconArrowRight width={16} height={16} />
          </span>
          <span className="text-sm text-ink-sub">활용 방식·집 종류·쓸 수 있는 돈만 답하고 지도부터 봐요</span>
        </button>
        <button type="button" className={`${box} border-border bg-white hover:border-ink-muted/40`} onClick={(e) => openAiSheet(e.currentTarget)} data-testid="start-ai">
          <span className="flex items-center gap-2 text-base font-semibold text-ink">
            <IconChat width={16} height={16} />
            {AI_FILL_COPY.entry}
          </span>
          <span className="text-sm text-ink-sub">쓰던 AI 대화에서 조건을 찾아 붙여 넣어요</span>
        </button>
        <button type="button" className={`${box} border-border bg-white hover:border-ink-muted/40`} onClick={onDetail} data-testid="start-detail">
          <span className="flex items-center gap-2 text-base font-semibold text-ink">
            <IconDetail width={16} height={16} />
            하나씩 자세히
          </span>
          <span className="text-sm text-ink-sub">아래 화면에서 조건을 하나씩 골라요</span>
        </button>
      </div>
    </section>
  );
}
import EducationPrefs from './EducationPrefs';
import { eduItem, normalizeEduPrefs } from '../../config/education';

/** P13 E: 강남구 밖 자치구 칩 옆 안내 */
export const REGION_ONLY_GANGNAM = '지금은 강남구만 자료가 있어요';

const PROPERTY_ICON: Record<PropertyType, JSX.Element> = {
  apartment: <IconApartment />,
  officetel: <IconBuilding />,
  villa: <IconLayers />,
  house: <IconHome />,
  redevelopment: <IconHammer />,
};

const CATEGORY_ICON: Record<PreferenceCategoryId, JSX.Element> = {
  location: <IconTrain />,
  education: <IconSchool />,
  complex: <IconBuilding />,
  household: <IconHome />,
  price: <IconListCheck />,
  // P55 유형 칩(옛 흐름 S01에도 같은 목록이 보인다)
  type: <IconLayers />,
};

/**
 * P12 B-2 전월세 기준치 상자(활용 방식이 전세·월세일 때). 희망 자치구마다 한 줄씩, 고른 유형마다.
 * 상자 안 평형대 칩은 보기만 바꾸고 입력값(conditions.sizeBand)에는 저장하지 않는다.
 */
export function RentBaselineBox({
  use,
  regions,
  assetTypes,
  sizeBand,
}: {
  use: 'jeonse' | 'wolse';
  regions: readonly string[];
  assetTypes: readonly AssetType[];
  sizeBand: AreaBand | undefined;
}) {
  const file = gangnamLoaders.rentRanges.useData();
  const [aptBand, setAptBand] = useState<AreaBand | null>(null);
  const [offiBand, setOffiBand] = useState<OfficetelBand | null>(null);
  const bands = {
    apartment: aptBand ?? sizeBand ?? BASELINE_DEFAULT_BAND.apartment,
    officetel: offiBand ?? BASELINE_DEFAULT_BAND.officetel,
  };
  const lines =
    file.status === 'ready'
      ? baselineLines({ file: file.data ?? null, regions, assetTypes, use, bands })
      : [];
  return (
    <div
      className="mt-4 rounded-control border border-border bg-surface px-4 py-3"
      data-testid="rent-baseline"
    >
      <p className="text-sm font-medium text-ink">
        {use === 'jeonse' ? '전세 기준치' : '월세 기준치'}
      </p>
      {regions.length === 0 ? (
        <p className="mt-1 text-sm text-ink-muted">관심 지역을 고르면 그 지역 기준치를 보여 줘요</p>
      ) : file.status === 'loading' ? (
        <p className="mt-1 text-sm text-ink-muted">불러오는 중…</p>
      ) : (
        <ul className="mt-1 space-y-1 text-sm text-ink" data-testid="rent-baseline-lines">
          {file.status === 'error' && (
            <li className="text-ink-muted">전월세 기준치 자료를 불러오지 못했어요</li>
          )}
          {lines.map((l, i) => (
            <li
              key={i}
              data-kind={l.kind}
              className={l.kind === 'no_data' ? 'text-ink-muted' : undefined}
            >
              {l.text}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 space-y-2">
        {assetTypes.includes('apartment') && (
          <ChipGroup
            mode="single"
            label="기준치 평형대(보기만 바꿔요)"
            columns={4}
            options={AREA_BANDS.map((b) => ({ value: b, label: anyBandLabel(b) }))}
            value={bands.apartment}
            onChange={setAptBand}
            testId="baseline-band-chips"
          />
        )}
        {assetTypes.includes('officetel') && (
          <ChipGroup
            mode="single"
            label="기준치 오피스텔 면적 구간(보기만 바꿔요)"
            columns={2}
            options={OFFICETEL_BANDS.map((b) => ({ value: b, label: anyBandLabel(b) }))}
            value={bands.officetel}
            onChange={setOffiBand}
            testId="baseline-officetel-chips"
          />
        )}
      </div>
      <p className="mt-2 text-xs text-ink-muted">{RANGE_MIDDLE_NOTE}</p>
      <p className="text-xs text-ink-muted" data-testid="rent-baseline-basis">
        {RANGE_BASIS_TEXT} {RANGE_ALL_TRADES_NOTE}
      </p>
    </div>
  );
}

/** P12 A-3 다른 화면에서 "매물 조건에서 바꾸기"로 왔으면 그 화면으로 돌아가는 줄 */
function ReturnBanner() {
  const returnTo = useAnalysisStore((s) => s.nav.returnTo);
  const setReturnTo = useAnalysisStore((s) => s.setReturnTo);
  const navigate = useNavigate();
  if (!returnTo) return null;
  const target = getScreen(returnTo);
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-primary/40 bg-primary-soft px-4 py-3 text-sm"
      data-testid="return-banner"
    >
      <span className="text-ink">조건을 바꾼 뒤 ‘{target.navLabel}’ 화면으로 돌아갈 수 있어요</span>
      <button
        type="button"
        onClick={() => {
          setReturnTo(undefined);
          navigate(target.path);
        }}
        className="rounded-control bg-white px-3 py-1.5 font-medium text-primary-ink"
        data-testid="return-button"
      >
        {target.navLabel}(으)로 돌아가기
      </button>
    </div>
  );
}

export default function S01ConditionsPage() {
  const [search, setSearch] = useSearchParams();
  const q = search.get('quick');
  const quickStep = (QUICK_STEPS as readonly string[]).includes(q ?? '') ? (q as Quick3Step) : null;
  const goQuick = (st: Quick3Step | null) => {
    const next = new URLSearchParams(search);
    if (st) next.set('quick', st);
    else next.delete('quick');
    setSearch(next);
  };
  if (quickStep)
    return (
      <ScreenLayout id="S01">
        <Suspense fallback={<p className="text-sm text-ink-muted">불러오는 중…</p>}>
          <Quick3Flow step={quickStep} go={goQuick} />
        </Suspense>
      </ScreenLayout>
    );
  return <S01Detail onQuick={() => goQuick('1')} />;
}

function S01Detail({ onQuick }: { onQuick: () => void }) {
  // P41 E-1 시트를 처음 연 뒤부터 그리는 자리(닫아도 남겨 적용 뒤 빈 칸 팝업·되돌리기 안내가 보이게)
  const aiSheetOpen = useConditionUi((s) => !!s.aiSheet);
  const [aiOpen, setAiOpen] = useState(false);
  if (aiSheetOpen && !aiOpen) setAiOpen(true);
  const c = useAnalysisStore((s) => s.conditions);
  const listing = useAnalysisStore((s) => s.listing);
  const prefSection = useAnalysisStore((s) => s.preferences);
  const set = useAnalysisStore((s) => s.setSection);
  const setC = (patch: Parameters<typeof set<'conditions'>>[1]) => set('conditions', patch);
  const sizeMode = c.sizeMode ?? 'size';
  const prefs = c.preferences ?? [];
  const edu = normalizeEduPrefs(prefSection.education ?? []);
  const regions = c.regions ?? [];
  const chosenTypes = (listing.assetTypes ?? []).filter(
    (t): t is AssetType => t === 'apartment' || t === 'officetel',
  );
  const use = listingUse({ listing });
  const sizeBand =
    sizeMode === 'size' && c.sizeBand && (AREA_BANDS as readonly string[]).includes(c.sizeBand)
      ? (c.sizeBand as AreaBand)
      : undefined;

  const basic = (
    <Card icon={<IconSliders />} title="기본 조건" subtitle="매물 유형은 여러 개 고를 수 있어요">
      <div className="space-y-6">
        <div>
          <FieldLabel id="deal-label">거래 방식</FieldLabel>
          <p
            className="flex items-center gap-2 rounded-control border border-border bg-surface px-4 py-3 text-sm text-ink"
            data-testid="deal-fixed"
          >
            <IconKey width={18} height={18} /> {DEAL_FIXED_TEXT}
          </p>
        </div>
        <div>
          <FieldLabel id="ptype-label">매물 유형</FieldLabel>
          <TileGroup
            multi
            label="매물 유형"
            labelledBy="ptype-label"
            value={chosenTypes}
            onChange={(v) =>
              set('listing', {
                assetTypes: (['apartment', 'officetel'] as const).filter((t) => v.includes(t)),
              })
            }
            options={PROPERTY_TYPES.map((p) => ({
              value: p.value,
              label: p.label,
              icon: PROPERTY_ICON[p.value],
              disabled: !p.ready,
              hint: p.ready ? undefined : p.notReadyHint,
            }))}
            testId="asset-types"
          />
          {chosenTypes.length === 0 && (
            <p className="mt-2 text-xs text-warn-text" data-testid="asset-types-required">
              매물 유형을 하나 이상 골라 주세요
            </p>
          )}
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p id="size-label" className="text-sm font-medium text-ink">
              평형 · 방 수
            </p>
            <Segmented
              label="평형 또는 방 수로 고르기"
              value={sizeMode}
              onChange={(v) => setC({ sizeMode: v })}
              options={[
                { value: 'size', label: '평형' },
                { value: 'rooms', label: '방 수' },
              ]}
            />
          </div>
          {sizeMode === 'size' ? (
            <ChipGroup
              mode="single"
              label="평형"
              labelledBy="size-label"
              options={SIZE_BANDS}
              value={c.sizeBand}
              onChange={(v) => setC({ sizeBand: v })}
            />
          ) : (
            <ChipGroup
              mode="single"
              label="방 수"
              labelledBy="size-label"
              options={ROOMS}
              value={c.rooms}
              onChange={(v) => setC({ rooms: v })}
            />
          )}
        </div>
      </div>
    </Card>
  );

  const useCard = (
    <Card
      icon={<IconHome />}
      title="활용 방식"
      subtitle="집을 사서 어떻게 쓸지 하나만 골라요"
      testId="use-card"
    >
      <OptionCardGroup
        label="활용 방식"
        columns={1}
        value={use}
        onChange={(v) => set('listing', { use: v })}
        options={USE_OPTIONS.map((o) => ({
          value: o.value,
          label: o.label,
          description: o.description,
        }))}
      />
      {use !== 'live' && (
        <RentBaselineBox
          use={use}
          regions={regions}
          assetTypes={chosenTypes.length ? chosenTypes : listingAssetTypes({ listing })}
          sizeBand={sizeBand}
        />
      )}
    </Card>
  );

  const region = (
    <Card
      icon={<IconMapPin />}
      title="관심 지역"
      subtitle="여러 곳 고를 수 있어요"
      right={<HeaderChip>연결된 데이터: 강남구</HeaderChip>}
    >
      <ChipGroup
        mode="multi"
        label="관심 지역"
        columns={5}
        options={REGIONS.map((r) => ({ value: r.value, label: r.label, disabled: !r.ready }))}
        value={regions}
        onChange={(v) => setC({ regions: v })}
      />
      {/* P13 E: 강남구 밖 칩은 비활성 유지(HUMAN_TODO 결정) */}
      <p className="mt-2 text-xs text-ink-muted" data-testid="region-only-gangnam">
        {REGION_ONLY_GANGNAM}
      </p>
      <InfoNote className="mt-4">
        지금은 강남구 공고·고시 데이터만 연결돼 있어요. 다른 구는 연결되면 고를 수 있어요.
      </InfoNote>
    </Card>
  );

  const totalPrefs = prefs.length + edu.length;
  const preference = (
    <Card
      icon={<IconListCheck />}
      title="선호 조건"
      subtitle="여러 개 골라도 돼요"
      right={totalPrefs > 0 ? <HeaderChip>{totalPrefs}개 선택</HeaderChip> : undefined}
    >
      <div>
        {PREFERENCE_CATEGORIES.map((cat, i) => {
          const items = PREFERENCES.filter((p) => p.category === cat.id);
          const isEdu = cat.id === 'education';
          const selected = isEdu ? [] : prefs;
          const chosen = isEdu
            ? items.filter((p) => edu.some((e) => e.key === p.id))
            : items.filter((p) => selected.includes(p.id));
          return (
            <Accordion
              key={cat.id}
              title={cat.label}
              icon={CATEGORY_ICON[cat.id]}
              notReady={!cat.ready}
              count={chosen.length}
              summary={
                isEdu
                  ? edu
                      .map(
                        (e) =>
                          `${eduItem(e.key).label} ${e.threshold.toLocaleString('ko-KR')}${eduItem(e.key).unit === 'm' ? 'm' : '곳'}`,
                      )
                      .join(', ')
                  : chosen.map((p) => p.label).join(', ')
              }
              defaultOpen={i === 0}
            >
              {isEdu ? (
                <EducationPrefs />
              ) : (
                <ChipGroup
                  mode="multi"
                  label={cat.label}
                  columns={3}
                  testId={`pref-${cat.id}`}
                  options={items.map((p) => ({
                    value: p.id,
                    label: p.label,
                    note: p.judgeable ? undefined : '판정 준비 중',
                  }))}
                  value={selected.filter((id) => items.some((p) => p.id === id))}
                  onChange={(next) =>
                    setC({
                      preferences: [
                        ...prefs.filter((id) => !items.some((p) => p.id === id)),
                        ...next,
                      ],
                    })
                  }
                />
              )}
            </Accordion>
          );
        })}
      </div>
      <InfoNote className="mt-4">
        ‘역 가까움’처럼 기준이 필요한 조건은 공공데이터로 판정하고, 판정 근거를 지도에서 함께
        보여줘요. 교육 항목은 고른 기준으로 지역 목록·지도에 반영해요. ‘판정 준비 중’ 조건은 아직
        지역 목록에 반영되지 않아요
      </InfoNote>
    </Card>
  );

  return (
    <ScreenLayout
      id="S01"
      top={
        <>
          <StartCards
            onQuick={onQuick}
            onDetail={() => document.querySelector<HTMLElement>('[data-testid="s01-detail-start"]')?.focus()}
          />
          {aiOpen && (
            <Suspense fallback={null}>
              <ConditionOverlays />
            </Suspense>
          )}
        </>
      }
      left={
        <>
          <span tabIndex={-1} data-testid="s01-detail-start" className="sr-only">
            하나씩 자세히 고르기
          </span>
          <ReturnBanner />
          {basic}
          {useCard}
          {region}
        </>
      }
      right={<>{preference}</>}
    />
  );
}
