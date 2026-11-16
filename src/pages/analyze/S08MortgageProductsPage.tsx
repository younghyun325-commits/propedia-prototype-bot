import { useMemo } from 'react';
import {
  Card,
  InfoNote,
  LimitTable,
  PendingNote,
  RuleChips,
  toChipRule,
  Segmented,
  type LimitRow,
} from '../../components/form';
import { IconBookmark, IconHome, IconLayers } from '../../components/Icons';
import type { MortgageProduct } from '../../data/types';
import { HOMES_OPTIONS, REGION_OPTIONS, labelOf } from '../../config/options';
import { roundRatePct } from '../../engine/finance';
import { listProducts } from '../../engine/products';
import { getRule } from '../../engine/rules';
import { pct, term } from '../../engine/trace';
import { isPending, type Tier } from '../../engine/types';
import { engineRateType, pendingLabels } from '../../lib/fundingModel';
import { formatMan } from '../../lib/money';
import { useFundingView } from '../../lib/useFundingModel';
import { useAnalysisStore } from '../../store/analysis';
import ProductList, { Stat } from './ProductList';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import { KV, KVBox, RateSourceChip, WarningsList } from './parts';
import { latestDisclosed, rateRange, rateTypeLabel } from './productUtils';

export default function S08MortgageProductsPage() {
  const sp = useAnalysisStore((s) => s.selectedProducts);
  const mi = useAnalysisStore((s) => s.mortgage);
  const set = useAnalysisStore((s) => s.setSection);
  const view = useFundingView({ productKinds: ['mortgage'] });
  const m = view.model;
  const rules = view.rules ?? [];
  const tier: Tier = m?.mortgageTier ?? sp.mortgageTier ?? 1;

  const list = useMemo(
    () =>
      view.mortgageProducts
        ? (listProducts(view.mortgageProducts, {
            kind: 'mortgage',
            tier,
            collateral: '아파트',
          }) as MortgageProduct[])
        : [],
    [view.mortgageProducts, tier],
  );
  const selected = m?.mortgageProduct ?? null;

  const limitText = (p: MortgageProduct): string => {
    const r = m?.mortgageFor(engineRateType(p), p.tier) ?? null;
    if (!r) return '입력 전';
    if (isPending(r)) return '확인 전 규칙';
    if (r.value.blocked) return '대출 제한';
    return formatMan(r.value.limitMan);
  };

  const condition =
    mi.priceMan !== undefined && mi.priceMan !== null && mi.region && mi.homes
      ? `시세 ${formatMan(mi.priceMan)} · ${labelOf(REGION_OPTIONS, mi.region)} · ${labelOf(HOMES_OPTIONS, mi.homes)} 기준`
      : '내 조건을 넣으면 한도를 함께 보여 줘요';

  const left = (
    <Card
      icon={<IconHome />}
      title="주택담보대출 상품"
      subtitle={condition}
      right={
        <Segmented
          label="금융권"
          value={String(tier) as '1' | '2'}
          onChange={(v) =>
            set('selectedProducts', { mortgageTier: Number(v) as Tier, mortgage: null })
          }
          options={[
            { value: '1', label: '1금융권' },
            { value: '2', label: '2금융권' },
          ]}
          testId="mortgage-tier"
        />
      }
    >
      {view.productsStatus === 'error' ? (
        <p className="text-sm text-warn-text">상품 공시 데이터를 불러오지 못했어요.</p>
      ) : view.productsStatus !== 'ready' ? (
        <p className="text-sm text-ink-muted">상품 공시 데이터를 불러오는 중이에요…</p>
      ) : (
        <ProductList
          label="주택담보대출 상품"
          products={list}
          selectedId={sp.mortgage}
          onSelect={(p) =>
            set('selectedProducts', { mortgage: p.product_id, mortgageTier: p.tier })
          }
          renderSub={(p) => p.collateral}
          renderTags={(p) =>
            [rateTypeLabel(p.rate_type), p.repay_type, `${p.tier}금융권`].filter(Boolean)
          }
          renderBody={(p, on) => (
            <>
              <Stat label="금리 범위" value={rateRange(p.rate_min, p.rate_max)} strong={on} />
              <Stat label="내 조건 한도" value={limitText(p)} strong={on} />
            </>
          )}
          testId="mortgage-products"
        />
      )}
    </Card>
  );

  // ── 한도가 정해진 과정(고른 상품, 없으면 같은 금융권·변동금리 기준) ──
  const rt = engineRateType(selected);
  const r = m ? m.mortgageFor(rt, tier) : null;
  let processBody: JSX.Element;
  if (!m) processBody = <LoadingNote error={view.error} />;
  else if (!r)
    processBody = (
      <p className="text-sm text-ink-muted">
        소득과 살 집 정보(시세·지역·주택 수)를 넣으면 계산해요.
      </p>
    );
  else if (isPending(r)) processBody = <PendingNote labels={pendingLabels(r, rules)} />;
  else {
    const v = r.value;
    const stressKey =
      mi.region === 'non_capital' ? 'dsr.stress.non_capital' : 'dsr.stress.capital_variable';
    const stressRule = getRule(rules, stressKey, view.asOf);
    const pp =
      stressRule && stressRule.unit === 'pp' && stressRule.value ? stressRule.value.pp : null;
    const rows: LimitRow[] = [
      {
        key: 'ltv',
        label: `LTV 한도 (${formatMan(mi.priceMan ?? 0)} × ${pct(v.ltvRatio)})`,
        value: formatMan(v.candidates.ltv),
        applied: v.binding === 'ltv',
      },
      ...(v.candidates.priceBand !== null
        ? [
            {
              key: 'price_band',
              label: '가격 구간 한도',
              value: formatMan(v.candidates.priceBand),
              applied: v.binding === 'price_band',
            },
          ]
        : []),
      {
        key: 'dsr',
        label: `DSR 한도 (스트레스 금리 +${pp === null ? '?' : pp.toFixed(1)}%p)`,
        value: formatMan(v.candidates.dsr),
        applied: v.binding === 'dsr',
      },
    ];
    processBody = (
      <>
        {v.blocked ? (
          <p className="text-sm text-warn-text">이 조건에서는 구입 목적 주택담보대출이 제한돼요.</p>
        ) : (
          <LimitTable rows={rows} caption="주택담보대출 한도 후보" testId="mortgage-process" />
        )}
        <p className="mt-2 text-xs text-ink-muted">{r.trace.formula}</p>
        {r.trace.warnings.some((w) => w.code === 'stress_factor_unverified') && (
          <InfoNote className="mt-3" testId="stress-factor-note">
            {r.trace.warnings.find((w) => w.code === 'stress_factor_unverified')!.message}
          </InfoNote>
        )}
        <WarningsList
          warnings={r.trace.warnings.filter((w) => w.code !== 'stress_factor_unverified')}
        />
      </>
    );
  }

  const dsrCapRule = getRule(rules, `dsr.cap.tier${tier}`, view.asOf);
  const process = (
    <Card
      icon={<IconLayers />}
      title="한도가 정해진 과정"
      subtitle="가장 작은 금액이 적용돼요"
      chips={
        r && !isPending(r) ? (
          <RuleChips
            rules={[
              ...r.trace.rules.filter((x) => !x.rule_key.startsWith('assumption')),
              // P20 A-1 한도의 DSR 여유는 따로 계산해 넘기므로 그 금융권 DSR 한도 규칙을 함께 보인다
              ...(dsrCapRule ? [toChipRule(dsrCapRule)] : []),
            ]}
          />
        ) : undefined
      }
    >
      {processBody}
    </Card>
  );

  const md = m?.mortgageDefault;
  const selectedCard = (
    <Card
      icon={<IconBookmark />}
      title="선택한 상품"
      subtitle={selected ? `${selected.bank} · ${selected.name}` : '상품을 고르면 여기에 정리돼요'}
      testId="mortgage-selected"
    >
      {m && (
        <KVBox>
          {selected && (
            <KV label="금리 범위" value={rateRange(selected.rate_min, selected.rate_max)} />
          )}
          <KV
            label="내 조건 한도"
            value={r ? (isPending(r) ? '확인 전 규칙' : formatMan(r.value.limitMan)) : '입력 전'}
            tone="primary"
            testId="mortgage-limit"
          />
          <KV
            label="만기 · 상환 방식"
            value={`${term(m.termMonths)} · 원리금균등`}
            sub={
              m.termSource === 'assumption' && md
                ? '계산 가정(assumption.mortgage.default)'
                : '직접 입력'
            }
          />
          <KV
            label={`월 상환액 (금리 ${roundRatePct(m.baseRate.rate)}% 가정)`}
            sub={<RateSourceChip source={m.baseRate.source} month={m.baseRate.latest?.month} />}
            value={r && !isPending(r) ? `약 ${formatMan(r.value.monthlyPaymentMan)}` : '-'}
            testId="mortgage-monthly"
          />
        </KVBox>
      )}
    </Card>
  );

  const disclosed = latestDisclosed(list);
  return (
    <ScreenLayout
      id="S08"
      left={left}
      right={
        <>
          {process}
          {selectedCard}
        </>
      }
    >
      <InfoNote className="mt-6" testId="products-source">
        상품 정보는 금융감독원 금융상품통합비교공시(공시월 {disclosed ?? '-'}) 기준이에요. 실제
        금리·한도는 금융회사 조회 결과로 정해져요
      </InfoNote>
    </ScreenLayout>
  );
}
