import {
  Card,
  ChipGroup,
  FieldLabel,
  FormulaRow,
  InfoNote,
  LimitTable,
  MoneyInput,
  OptionCardGroup,
  PendingNote,
  RuleChip,
  Toggle,
  WarningBox,
  toChipRule,
  type LimitRow,
} from '../../components/form';
import {
  IconHome,
  IconInfo,
  IconKey,
  IconLayers,
  IconMap,
  IconMapPin,
  IconPercent,
} from '../../components/Icons';
import { HOMES_OPTIONS, REGION_OPTIONS, labelOf } from '../../config/options';
import { getRule, priceBandCap } from '../../engine/rules';
import { pct } from '../../engine/trace';
import { isPending, type Homes } from '../../engine/types';
import { pendingLabels } from '../../lib/fundingModel';
import { formatMan } from '../../lib/money';
import { useFundingView } from '../../lib/useFundingModel';
import { useAnalysisStore, type MortgageInfoInput } from '../../store/analysis';
import ScreenLayout from './ScreenLayout';
import ComplexPricePanel from './ComplexPricePanel';
import { useSearchDialog } from '../../store/searchDialog';

const LTV_ROWS: { homes: Homes; key: string; label: string }[] = [
  { homes: 'first_buyer', key: 'ltv.regulated.first_buyer', label: '생애 최초 무주택' },
  { homes: 'none_or_disposal', key: 'ltv.regulated.no_home', label: '무주택 · 처분조건부 1주택' },
  { homes: 'keep_one_or_more', key: 'ltv.regulated.multi_home', label: '그 밖의 주택 보유자' },
];

export default function S06MortgagePage() {
  const mi = useAnalysisStore((s) => s.mortgage);
  const set = useAnalysisStore((s) => s.setSection);
  const setM = (patch: Partial<MortgageInfoInput>) => set('mortgage', patch);
  const openSearch = useSearchDialog((s) => s.openDialog);
  const view = useFundingView();
  const m = view.model;
  const rules = view.rules ?? [];
  const asOf = view.asOf;

  const regionRule = getRule(rules, 'region.regulated', asOf);
  const [regionNote, ...regionRest] = (regionRule?.note ?? '').split(/\.\s+/);
  const bandRule = getRule(rules, 'cap.price_band', asOf);

  const house = (
    <Card icon={<IconHome />} title="살 집" subtitle="시세와 위치">
      <div className="space-y-5">
        <MoneyInput
          id="price"
          label="주택 시세 (매매가)"
          value={mi.priceMan}
          onChange={(v) =>
            setM({
              priceMan: v,
              ...(mi.priceSource ? { priceSource: { kind: 'manual' as const } } : {}),
            })
          }
          hint={
            <button
              type="button"
              onClick={() => openSearch('s06')}
              className="text-primary-ink underline decoration-dotted hover:decoration-solid"
            >
              관심 단지의 최근 실거래가 불러오기
            </button>
          }
        />
        <ComplexPricePanel />
        <div>
          <FieldLabel id="region-label">집이 있는 곳</FieldLabel>
          <OptionCardGroup
            label="집이 있는 곳"
            labelledBy="region-label"
            value={mi.region}
            onChange={(v) => setM({ region: v })}
            options={REGION_OPTIONS.map((r) => ({
              value: r.value,
              label: r.label,
              description:
                r.value === 'regulated' ? (
                  <>
                    {regionNote || '규칙 문구 확인 필요'}
                    {regionRest.length > 0 && (
                      <span className="block text-xs text-warn-text">{regionRest.join('. ')}</span>
                    )}
                  </>
                ) : (
                  r.description
                ),
              icon: r.value === 'regulated' ? <IconMapPin /> : <IconMap />,
            }))}
          />
        </div>
      </div>
    </Card>
  );

  const owned = (
    <Card icon={<IconKey />} title="지금 가진 집" subtitle="하나만 골라요">
      <ChipGroup
        mode="single"
        label="지금 가진 집"
        columns={3}
        options={HOMES_OPTIONS}
        value={mi.homes}
        onChange={(v) => setM({ homes: v })}
      />
      <div className="mt-4">
        <Toggle
          id="youth"
          icon={<IconInfo width={18} height={18} />}
          label="만 34세 이하예요"
          checked={!!mi.youthUnder34}
          onChange={(on) => setM({ youthUnder34: on })}
        />
      </div>
      <InfoNote className="mt-3">청년 장래소득 반영 기준은 원문을 확인한 뒤 계산에 넣어요</InfoNote>
    </Card>
  );

  // ── LTV 미리보기 ─────────────────────────────────────────
  const ltv = m?.ltv ?? null;
  const regulated = mi.region === 'regulated';
  // 출처 칩: 계산에 쓴 규칙(확인 전이면 그 규칙), 입력 전이면 규제지역 무주택 기준
  const ltvRuleForChip = getRule(
    rules,
    !ltv ? 'ltv.regulated.no_home' : isPending(ltv) ? ltv.rule_key : ltv.value.ruleKey,
    asOf,
  );
  let ltvBody: JSX.Element;
  if (!ltv) {
    ltvBody = (
      <p className="rounded-card bg-surface px-5 py-4 text-sm text-ink-muted">
        시세·집이 있는 곳·지금 가진 집을 고르면 바로 계산해요.
      </p>
    );
  } else if (isPending(ltv)) {
    ltvBody = (
      <div className="space-y-3" data-testid="ltv-pending">
        <p className="text-[15px] font-medium text-warn-text">
          이 지역의 LTV 규칙은 아직 확인 전이라 계산하지 않았어요
        </p>
        <PendingNote labels={pendingLabels(ltv, rules)} />
      </div>
    );
  } else if (ltv.value.blocked) {
    ltvBody = (
      <WarningBox title={ltv.value.blockedMessage ?? '대출 제한'}>
        {labelOf(HOMES_OPTIONS, mi.homes)}이면 이 지역에서 집을 사기 위한 주택담보대출을 받을 수
        없어요.
      </WarningBox>
    );
  } else {
    ltvBody = (
      <FormulaRow
        testId="ltv-formula"
        formula={`시세 ${formatMan(mi.priceMan ?? 0)} × LTV ${pct(ltv.value.ratio)}`}
        result={formatMan(ltv.value.amountRaw)}
      />
    );
  }

  const ltvRows: LimitRow[] = LTV_ROWS.map((r) => {
    const rule = getRule(rules, r.key, asOf);
    const value =
      !rule || rule.value === null
        ? '원문 확인 필요'
        : rule.unit === 'ratio'
          ? pct(rule.value.ratio)
          : rule.unit === 'blocked'
            ? rule.value.message
            : '-';
    return { key: r.key, label: r.label, value, mine: regulated && mi.homes === r.homes };
  });

  const ltvCard = (
    <Card
      icon={<IconPercent />}
      title="LTV 미리보기"
      subtitle={
        mi.region && mi.homes
          ? `${labelOf(REGION_OPTIONS, mi.region)} · ${labelOf(HOMES_OPTIONS, mi.homes)} 기준`
          : '주택 가격 대비 대출 비율'
      }
      source={ltvRuleForChip ? <RuleChip rule={toChipRule(ltvRuleForChip)} /> : undefined}
      testId="ltv-card"
    >
      {ltvBody}
      {!(ltv && isPending(ltv)) && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-ink-muted">규제지역 주택 수별 LTV</p>
          <LimitTable rows={ltvRows} caption="규제지역 주택 수별 LTV" testId="ltv-table" />
        </div>
      )}
    </Card>
  );

  // ── 가격 구간별 최대 한도 ─────────────────────────────────
  let bandBody: JSX.Element;
  if (!bandRule || bandRule.unit !== 'man_won') {
    bandBody = <p className="text-sm text-ink-muted">
          {/* P20 C-5 실패면 계속 "불러오는 중"으로 두지 않는다(위 안내에서 다시 시도) */}
          {view.status === 'error' ? '규칙을 불러오지 못했어요. 위 안내에서 다시 시도해 주세요' : '규칙을 불러오는 중이에요…'}
        </p>;
  } else if (bandRule.value === null) {
    bandBody = <PendingNote labels={[bandRule.label]} />;
  } else {
    const bands = bandRule.value.bands;
    const applies = mi.region === 'regulated' || mi.region === 'capital_nonregulated';
    const price = mi.priceMan ?? null;
    const myCap = applies && price !== null ? priceBandCap(bands, price) : null;
    let myIdx = -1;
    if (myCap !== null && price !== null) {
      myIdx = bands.findIndex((b) => b.max_price_man === null || price <= b.max_price_man);
    }
    const rows: LimitRow[] = bands.map((b, i) => {
      const prev = i > 0 ? bands[i - 1]!.max_price_man : null;
      const label =
        b.max_price_man === null
          ? `${formatMan(prev ?? 0)} 초과`
          : prev === null
            ? `시가 ${formatMan(b.max_price_man)} 이하`
            : `${formatMan(prev)} 초과 ~ ${formatMan(b.max_price_man)} 이하`;
      return { key: `band-${i}`, label, value: formatMan(b.cap_man), mine: i === myIdx };
    });
    bandBody = (
      <>
        <LimitTable rows={rows} caption={bandRule.label} testId="band-table" />
        {mi.region === 'non_capital' && (
          <InfoNote className="mt-3">비수도권은 이 가격 구간 한도를 적용하지 않아요.</InfoNote>
        )}
      </>
    );
  }

  const bandCard = (
    <Card
      icon={<IconLayers />}
      title="가격 구간별 최대 한도"
      subtitle={bandRule?.label}
      source={bandRule ? <RuleChip rule={toChipRule(bandRule)} /> : undefined}
    >
      {bandBody}
      <InfoNote className="mt-4">
        LTV 한도, 가격 구간 한도, DSR 한도 중 가장 작은 금액이 실제 한도가 돼요. DSR은 조달 가능
        금액 화면에서 함께 계산해요
      </InfoNote>
    </Card>
  );

  return (
    <ScreenLayout
      id="S06"
      left={
        <>
          {house}
          {owned}
        </>
      }
      right={
        <>
          {ltvCard}
          {bandCard}
        </>
      }
    />
  );
}
