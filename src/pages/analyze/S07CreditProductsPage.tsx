import { useMemo } from 'react';
import {
  Card,
  InfoNote,
  PendingNote,
  RuleChip,
  Segmented,
  WarningBox,
  toChipRule,
} from '../../components/form';
import { IconBank, IconBookmark, IconScale } from '../../components/Icons';
import type { CreditProduct } from '../../data/types';
import { creditRateForScore, creditTypesShown, listProducts } from '../../engine/products';
import { getRule } from '../../engine/rules';
import { pct, term } from '../../engine/trace';
import { isPending, type Tier } from '../../engine/types';
import { pendingLabels } from '../../lib/fundingModel';
import { formatMan } from '../../lib/money';
import { useFundingView } from '../../lib/useFundingModel';
import { useAnalysisStore } from '../../store/analysis';
import ProductList, { Stat } from './ProductList';
import { creditRange, joinWayTags, latestDisclosed, rateRange } from './productUtils';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import { KV, KVBox, WarningsList } from './parts';

export default function S07CreditProductsPage() {
  const sp = useAnalysisStore((s) => s.selectedProducts);
  const band = useAnalysisStore((s) => s.loanCommon.creditScoreBand);
  const set = useAnalysisStore((s) => s.setSection);
  const view = useFundingView({ productKinds: ['credit'] });
  const m = view.model;
  const rules = view.rules ?? [];
  const tier: Tier = m?.creditTier ?? sp.creditTier ?? 1;

  const includeOverdraft = sp.includeOverdraft === true;
  const list = useMemo(
    () =>
      view.creditProducts
        ? (listProducts(view.creditProducts, {
            kind: 'credit',
            tier,
            creditTypes: creditTypesShown(includeOverdraft),
          }) as CreditProduct[])
        : [],
    [view.creditProducts, tier, includeOverdraft],
  );
  const selected = m?.creditProduct ?? null;

  const left = (
    <Card
      icon={<IconBank />}
      title="신용대출 상품"
      subtitle="공시된 상품을 금리 낮은 순으로 보여 줘요"
      right={
        <Segmented
          label="금융권"
          value={String(tier) as '1' | '2'}
          onChange={(v) => set('selectedProducts', { creditTier: Number(v) as Tier, credit: null })}
          options={[
            { value: '1', label: '1금융권' },
            { value: '2', label: '2금융권' },
          ]}
          testId="credit-tier"
        />
      }
    >
      {view.productsStatus === 'error' ? (
        <p className="text-sm text-warn-text">상품 공시 데이터를 불러오지 못했어요.</p>
      ) : view.productsStatus !== 'ready' ? (
        <p className="text-sm text-ink-muted">상품 공시 데이터를 불러오는 중이에요…</p>
      ) : (
        <>
          <label className="mb-3 flex w-fit cursor-pointer items-center gap-2 text-sm text-ink-sub">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={includeOverdraft}
              onChange={(e) => {
                const on = e.target.checked;
                const cur = view.creditProducts?.find((p) => p.product_id === sp.credit);
                // 끄면 목록에서 사라지는 상품(마이너스통장·기타)을 골라 둔 경우 선택을 푼다
                const drop = !on && cur !== undefined && cur.credit_type !== 'general';
                set('selectedProducts', {
                  includeOverdraft: on,
                  ...(drop ? { credit: null } : {}),
                });
              }}
              data-testid="include-overdraft"
            />
            마이너스통장 상품 포함
          </label>
          <ProductList
            label="신용대출 상품"
            products={list}
            selectedId={sp.credit}
            onSelect={(p) => set('selectedProducts', { credit: p.product_id, creditTier: p.tier })}
            renderSub={(p) => p.note}
            renderTags={(p) => [...joinWayTags(p.join_way), `${p.tier}금융권`]}
            renderBody={(p, on) => {
              const r = creditRange(p);
              const mine = band ? creditRateForScore(p, band) : null;
              return (
                <>
                  <Stat label="금리 범위" value={rateRange(r.min, r.max)} strong={on} />
                  <Stat
                    label={band ? '내 신용점수 구간 금리' : '평균 금리'}
                    value={
                      band
                        ? mine === null
                          ? '공시 없음'
                          : `연 ${mine}%`
                        : p.rate_avg === null
                          ? '공시 없음'
                          : `연 ${p.rate_avg}%`
                    }
                  />
                  <Stat
                    label="최대 한도"
                    value={
                      p.max_amount_man === null ? '상품 설명 참고' : formatMan(p.max_amount_man)
                    }
                  />
                </>
              );
            }}
            testId="credit-products"
          />
        </>
      )}
    </Card>
  );

  const dsrCalc = m?.creditDsrCalc;
  const alone = m?.creditAlone ?? null;
  const selectedCard = (
    <Card
      icon={<IconBookmark />}
      title="선택한 상품"
      subtitle={selected ? `${selected.bank} · ${selected.name}` : '상품을 고르면 여기에 정리돼요'}
      testId="credit-selected"
    >
      {!m ? (
        <LoadingNote error={view.error} />
      ) : (
        <>
          <KVBox>
            {selected && (
              <KV
                label="금리 범위"
                value={rateRange(creditRange(selected).min, creditRange(selected).max)}
              />
            )}
            {selected && (
              <KV
                label="상품 최대 한도"
                value={
                  selected.max_amount_man === null
                    ? '상품 설명 참고'
                    : formatMan(selected.max_amount_man)
                }
              />
            )}
            <KV
              label="DSR로 본 한도 (주담대 없이)"
              testId="credit-alone"
              tone="primary"
              value={
                !alone
                  ? '소득 입력 전'
                  : isPending(alone)
                    ? '확인 전 규칙'
                    : formatMan(alone.value.limitMan)
              }
            />
          </KVBox>
          {alone && isPending(alone) && <PendingNote labels={pendingLabels(alone, rules)} />}
          {dsrCalc && (
            <InfoNote className="mt-3">
              DSR로 본 한도는 만기 {term(dsrCalc.term_months)}·금리 {pct(dsrCalc.rate)} 가정으로
              계산했어요.
            </InfoNote>
          )}
          {alone && !isPending(alone) && <WarningsList warnings={alone.trace.warnings} />}
        </>
      )}
    </Card>
  );

  let combined: JSX.Element | null = null;
  if (m && m.include.mortgage) {
    const plan = m.plan;
    const capRule = getRule(rules, `dsr.cap.tier${m.creditTier}`, view.asOf);
    let body: JSX.Element;
    if (!plan) {
      body = (
        <p className="text-sm text-ink-muted">{m.planMissing.join(', ')}을(를) 넣으면 계산해요.</p>
      );
    } else if (isPending(plan)) {
      body = <PendingNote labels={pendingLabels(plan, rules)} />;
    } else if (plan.value.creditMan === 0) {
      const h = plan.value.headroom.value;
      body = (
        <WarningBox
          testId="credit-zero"
          title="신용대출 추가 한도가 0원이 돼요"
          source={capRule ? <RuleChip rule={toChipRule(capRule)} /> : undefined}
        >
          주택담보대출 {formatMan(plan.value.mortgageMan)}을 먼저 쓰면 연 원리금 여유{' '}
          {formatMan(h.headroomMan)}을 거의 다 쓰게 돼요. 이때 새 신용대출로 더 받을 수 있는 금액은
          없어요.
        </WarningBox>
      );
    } else {
      body = (
        <KVBox>
          <KV label="주택담보대출 (먼저 배정)" value={formatMan(plan.value.mortgageMan)} />
          <KV
            label="남은 여유로 받을 수 있는 신용대출"
            value={formatMan(plan.value.creditMan)}
            tone="primary"
            testId="credit-combined"
          />
        </KVBox>
      );
    }
    combined = (
      <Card
        icon={<IconScale />}
        title="주택담보대출과 함께 받으면"
        subtitle="DSR은 모든 대출을 합쳐서 봐요"
        testId="credit-combined-card"
      >
        {body}
      </Card>
    );
  }

  const disclosed = latestDisclosed(list);
  return (
    <ScreenLayout
      id="S07"
      left={left}
      right={
        <>
          {selectedCard}
          {combined}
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
