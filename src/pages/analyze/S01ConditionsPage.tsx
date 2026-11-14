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
  Toggle,
} from '../../components/form';
import {
  IconApartment,
  IconBuilding,
  IconEyeOff,
  IconFilter,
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
  DEAL_TYPES,
  PROPERTY_TYPES,
  REGIONS,
  ROOMS,
  SIZE_BANDS,
  type PropertyType,
} from '../../config/options';
import {
  EXCLUSIONS,
  PREFERENCES,
  PREFERENCE_CATEGORIES,
  type PreferenceCategoryId,
} from '../../config/preferences';
import { useAnalysisStore } from '../../store/analysis';
import ScreenLayout from './ScreenLayout';

const PROPERTY_ICON: Record<PropertyType, JSX.Element> = {
  apt: <IconApartment />,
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
};

export default function S01ConditionsPage() {
  const c = useAnalysisStore((s) => s.conditions);
  const set = useAnalysisStore((s) => s.setSection);
  const setC = (patch: Parameters<typeof set<'conditions'>>[1]) => set('conditions', patch);
  const sizeMode = c.sizeMode ?? 'size';
  const prefs = c.preferences ?? [];
  const excl = c.exclusions ?? [];
  const regions = c.regions ?? [];

  const basic = (
    <Card icon={<IconSliders />} title="기본 조건" subtitle="항목마다 하나씩 골라요">
      <div className="space-y-6">
        <div>
          <FieldLabel id="deal-label">거래 유형</FieldLabel>
          <OptionCardGroup
            label="거래 유형"
            labelledBy="deal-label"
            columns={2}
            value={c.dealType}
            onChange={(v) => setC({ dealType: v })}
            options={DEAL_TYPES.map((d) => ({
              value: d.value,
              label: d.label,
              description: d.description,
              icon: d.value === 'sale' ? <IconKey /> : <IconHome />,
              disabled: !d.ready,
            }))}
          />
        </div>
        <div>
          <FieldLabel id="ptype-label">매물 유형</FieldLabel>
          <TileGroup
            label="매물 유형"
            labelledBy="ptype-label"
            value={c.propertyType}
            onChange={(v) => setC({ propertyType: v })}
            options={PROPERTY_TYPES.map((p) => ({
              value: p.value,
              label: p.label,
              icon: PROPERTY_ICON[p.value],
              disabled: !p.ready,
              hint: p.ready ? undefined : p.notReadyHint,
            }))}
          />
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p id="size-label" className="text-[15px] font-medium text-ink">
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
      <InfoNote className="mt-4">
        지금은 강남구 공고·고시 데이터만 연결돼 있어요. 다른 구는 연결되면 고를 수 있어요.
      </InfoNote>
    </Card>
  );

  const preference = (
    <Card
      icon={<IconListCheck />}
      title="선호 조건"
      subtitle="여러 개 골라도 돼요"
      right={prefs.length > 0 ? <HeaderChip>{prefs.length}개 선택</HeaderChip> : undefined}
    >
      <div>
        {PREFERENCE_CATEGORIES.map((cat, i) => {
          const items = PREFERENCES.filter((p) => p.category === cat.id);
          const chosen = items.filter((p) => prefs.includes(p.id));
          return (
            <Accordion
              key={cat.id}
              title={cat.label}
              icon={CATEGORY_ICON[cat.id]}
              notReady={!cat.ready}
              count={chosen.length}
              summary={chosen.map((p) => p.label).join(', ')}
              defaultOpen={i === 0}
            >
              <ChipGroup
                mode="multi"
                label={cat.label}
                columns={3}
                options={items.map((p) => ({
                  value: p.id,
                  label: p.label,
                  note: p.judgeable ? undefined : '판정 준비 중',
                }))}
                value={prefs.filter((id) => items.some((p) => p.id === id))}
                onChange={(next) =>
                  setC({
                    preferences: [
                      ...prefs.filter((id) => !items.some((p) => p.id === id)),
                      ...next,
                    ],
                  })
                }
              />
            </Accordion>
          );
        })}
      </div>
      <InfoNote className="mt-4">
        ‘역세권(10분)’처럼 기준이 필요한 조건은 공공데이터로 판정하고, 판정 근거를 지도에서 함께
        보여줘요. ‘판정 준비 중’ 조건은 아직 지역 목록에 반영되지 않아요
      </InfoNote>
    </Card>
  );

  const exclusions = (
    <Card
      icon={<IconFilter />}
      title="빼고 볼 매물"
      subtitle="켜 둔 항목은 목록에서 걸러요"
      right={<HeaderChip testId="exclusions-count">{excl.length}개 켜짐</HeaderChip>}
    >
      <div className="grid gap-3 min-[1400px]:grid-cols-2">
        {EXCLUSIONS.map((e) => (
          <Toggle
            key={e.id}
            id={`excl-${e.id}`}
            icon={<IconEyeOff width={18} height={18} />}
            label={e.label}
            checked={excl.includes(e.id)}
            onChange={(on) =>
              setC({
                exclusions: on ? [...excl, e.id] : excl.filter((x) => x !== e.id),
              })
            }
          />
        ))}
      </div>
    </Card>
  );

  return (
    <ScreenLayout
      id="S01"
      left={
        <>
          {basic}
          {region}
        </>
      }
      right={
        <>
          {preference}
          {exclusions}
        </>
      }
    />
  );
}
