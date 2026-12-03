/**
 * 우측 요약 패널 항목(화면별). 순수 함수: 입력 + 계산 결과 → 라벨·값 목록.
 */
import {
  DEAL_FIXED_TEXT,
  HOMES_OPTIONS,
  JOBS,
  PROPERTY_TYPES,
  REGIONS,
  REGION_OPTIONS,
  ROOMS,
  SCORE_BAND_OPTIONS,
  SIZE_BANDS,
  TENURES,
  USE_OPTIONS,
  labelOf,
} from '../config/options';
import { isPending, type Result } from '../engine/types';
import type { ScreenId } from '../screens';
import { listingAssetTypes, listingUse, type AnalysisSections } from '../store/analysis';
import type { FundingModel } from './fundingModel';
import { formatMan } from './money';
import { equitySlotLabel } from '../config/glossary';
import { engineRateType } from './fundingModel';
import type { OpportunityModel } from './opportunityModel';

export type SummaryIcon =
  | 'key'
  | 'building'
  | 'size'
  | 'pin'
  | 'wallet'
  | 'bank'
  | 'layers'
  | 'cash'
  | 'shield'
  | 'percent'
  | 'home'
  | 'info'
  | 'trend'
  | 'briefcase'
  | 'calendar';

export interface SummaryItem {
  key: string;
  icon: SummaryIcon;
  label: string;
  value: string;
  tone?: 'primary' | 'muted';
  /** P20 A-2 이 값을 만든 규칙(요약 패널이 "확인 전" 표시를 붙인다). Pending이면 값이 '확인 전 규칙'이라 비움 */
  rules?: { rule_key: string; verified: boolean }[];
  /** P20 C-1 화면 간 숫자 일치 표식(components/NumMark) */
  num?: { kind: 'loan-limit'; k: string; lo: number };
}

type RuleRef = { rule_key: string; verified: boolean };
/** 계산 결과의 규칙 목록(Pending·없음이면 빈 배열) */
function rulesOf(...rs: (Result<unknown> | null | undefined)[]): RuleRef[] {
  const out: RuleRef[] = [];
  for (const r of rs) if (r && !isPending(r)) out.push(...r.trace.rules);
  return out;
}

const EMPTY = '입력 전';
const money = (v: number | null | undefined) =>
  v === undefined || v === null ? EMPTY : formatMan(v);
const or = (v: string | undefined) => v ?? EMPTY;

function resultText<T>(r: Result<T> | null, pick: (v: T) => string, empty = EMPTY): string {
  if (!r) return empty;
  if (isPending(r)) return '확인 전 규칙';
  return pick(r.value);
}

/** P12 고른 매물 유형 이름("아파트·오피스텔") */
export function assetTypesText(s: Pick<AnalysisSections, 'listing'>): string {
  return listingAssetTypes(s)
    .map((t) => labelOf(PROPERTY_TYPES, t) ?? t)
    .join('·');
}

export function conditionText(s: AnalysisSections): string {
  const c = s.conditions;
  const region = (c.regions ?? []).map((code) => labelOf(REGIONS, code) ?? code).join('·');
  const size =
    (c.sizeMode ?? 'size') === 'rooms' ? labelOf(ROOMS, c.rooms) : labelOf(SIZE_BANDS, c.sizeBand);
  const parts = [region, assetTypesText(s), size].filter((x) => x && x.length);
  return parts.length ? parts.join(' · ') : EMPTY;
}

export function summaryItems(
  id: ScreenId,
  s: AnalysisSections,
  m: FundingModel | null,
  opp: OpportunityModel | null = null,
): SummaryItem[] {
  const equity: SummaryItem = {
    key: 'equity',
    icon: 'wallet',
    // P25 B-2 계산 전에는 입력값 그대로 '현금', 자금 모델(equityMan)이 생기면 '자기자본'
    label: equitySlotLabel(!!m),
    value: m ? formatMan(m.equityMan) : money(s.funding.cashMan),
    tone: 'primary',
  };
  const income: SummaryItem = {
    key: 'income',
    icon: 'cash',
    label: '세전 연 소득',
    value: money(s.loanCommon.annualIncomeMan),
  };
  const headroom: SummaryItem = {
    key: 'headroom',
    icon: 'percent',
    label: 'DSR 여유',
    value: resultText(m?.headroomTier1 ?? null, (v) => `연 ${formatMan(v.headroomMan)}`),
    tone: 'primary',
    rules: rulesOf(m?.headroomTier1),
  };
  const condition: SummaryItem = {
    key: 'condition',
    icon: 'pin',
    label: '매물 조건',
    value: conditionText(s),
  };

  switch (id) {
    case 'S01': {
      const c = s.conditions;
      const rooms = (c.sizeMode ?? 'size') === 'rooms';
      return [
        { key: 'deal', icon: 'key', label: '거래 방식', value: DEAL_FIXED_TEXT },
        {
          key: 'ptype',
          icon: 'building',
          label: '매물 유형',
          value: (s.listing?.assetTypes ?? []).length ? assetTypesText(s) : EMPTY,
        },
        {
          key: 'use',
          icon: 'home',
          label: '활용 방식',
          value: or(labelOf(USE_OPTIONS, listingUse(s))),
        },
        rooms
          ? { key: 'size', icon: 'size', label: '방 수', value: or(labelOf(ROOMS, c.rooms)) }
          : {
              key: 'size',
              icon: 'size',
              label: '평형',
              value: or(labelOf(SIZE_BANDS, c.sizeBand)),
            },
        {
          key: 'region',
          icon: 'pin',
          label: '관심 지역',
          value: (c.regions ?? []).length
            ? (c.regions ?? []).map((x) => labelOf(REGIONS, x) ?? x).join(', ')
            : EMPTY,
        },
      ];
    }
    case 'S02': {
      const f = s.funding;
      const types = f.loanTypes ?? [];
      const typeText =
        types.length === 0 || types.includes('unknown')
          ? '주택담보·신용(아직 모름)'
          : types.map((t) => (t === 'mortgage' ? '주택담보' : '신용')).join('·');
      return [
        equity,
        {
          key: 'loan',
          icon: 'bank',
          label: '대출',
          value:
            f.loanChoice === 'use'
              ? '함께 보기'
              : f.loanChoice === 'none'
                ? '사용 안 함'
                : '선택 전',
        },
        ...(f.loanChoice === 'use'
          ? [{ key: 'types', icon: 'layers' as const, label: '대출 종류', value: typeText }]
          : []),
        condition,
      ];
    }
    case 'S03':
      return [
        equity,
        income,
        {
          key: 'existing',
          icon: 'layers',
          label: '기존 대출',
          value: m ? formatMan(m.existingTotalMan) : EMPTY,
        },
        {
          key: 'score',
          icon: 'shield',
          label: '신용점수',
          value: or(labelOf(SCORE_BAND_OPTIONS, s.loanCommon.creditScoreBand)),
        },
        {
          key: 'cap',
          icon: 'percent',
          label: '원리금 한도',
          value: resultText(m?.headroomTier1 ?? null, (v) => `연 ${formatMan(v.capAnnualRaw)}`),
          tone: 'primary',
          rules: rulesOf(m?.headroomTier1),
        },
      ];
    case 'S04':
      return [equity, { key: 'loan', icon: 'bank', label: '대출', value: '사용 안 함' }, condition];
    case 'S05':
      return [
        equity,
        income,
        { key: 'job', icon: 'briefcase', label: '직업', value: or(labelOf(JOBS, s.credit.job)) },
        {
          key: 'tenure',
          icon: 'calendar',
          label: '재직 기간',
          value: or(labelOf(TENURES, s.credit.tenure)),
        },
        headroom,
      ];
    case 'S06': {
      const mi = s.mortgage;
      return [
        { key: 'price', icon: 'home', label: '주택 시세', value: money(mi.priceMan) },
        { key: 'where', icon: 'pin', label: '위치', value: or(labelOf(REGION_OPTIONS, mi.region)) },
        {
          key: 'homes',
          icon: 'key',
          label: '주택 수',
          value: or(labelOf(HOMES_OPTIONS, mi.homes)),
        },
        {
          key: 'ltv',
          icon: 'percent',
          label: 'LTV 한도',
          value: resultText(m?.ltv ?? null, (v) =>
            v.blocked ? '대출 제한' : formatMan(v.amountRaw),
          ),
          tone: 'primary',
          rules: rulesOf(m?.ltv),
        },
      ];
    }
    case 'S07':
      return [
        equity,
        headroom,
        {
          key: 'product',
          icon: 'bank',
          label: '선택 상품',
          value: m?.creditProduct ? `${m.creditProduct.bank} ${m.creditProduct.name}` : '고르기 전',
        },
        {
          key: 'credit',
          icon: 'layers',
          label: '신용대출 한도',
          value: resultText(m?.creditAlone ?? null, (v) => `${formatMan(v.limitMan)} (단독)`),
          tone: 'primary',
          rules: rulesOf(m?.creditAlone),
        },
      ];
    case 'S08': {
      const r = m ? m.mortgageFor(engineRateType(m.mortgageProduct), m.mortgageTier) : null;
      return [
        equity,
        { key: 'price', icon: 'home', label: '주택 시세', value: money(s.mortgage.priceMan) },
        {
          key: 'product',
          icon: 'bank',
          label: '선택 상품',
          value: m?.mortgageProduct
            ? `${m.mortgageProduct.bank} ${m.mortgageProduct.name}`
            : '고르기 전',
        },
        {
          key: 'mortgage',
          icon: 'layers',
          label: '주담대 한도',
          value: resultText(r, (v) => formatMan(v.limitMan)),
          tone: 'primary',
          rules: rulesOf(r),
          ...(r && !isPending(r) && !r.value.blocked ? { num: { kind: 'loan-limit' as const, k: 'mortgage', lo: r.value.limitMan } } : {}),
        },
      ];
    }
    case 'S09': {
      if (!m) return [equity];
      const usesLoans = m.include.mortgage || m.include.credit;
      const total = usesLoans
        ? resultText(m.plan, (v) => formatMan(v.totalMan))
        : formatMan(m.equityMan);
      const short = usesLoans
        ? resultText(m.plan, (v) => formatMan(v.shortfallMan))
        : m.priceMan !== null
          ? formatMan(Math.max(0, m.priceMan - m.equityMan))
          : '-';
      const max = usesLoans
        ? resultText(m.maxPrice, (v) => formatMan(v.withSelectedLoans.value.priceMan))
        : formatMan(m.equityMan);
      const planRules = usesLoans ? rulesOf(m.plan) : [];
      const maxRules = usesLoans ? rulesOf(m.maxPrice && !isPending(m.maxPrice) ? m.maxPrice.value.withSelectedLoans : null) : [];
      return [
        { key: 'total', icon: 'wallet', label: '마련 가능 금액', value: total, tone: 'primary', rules: planRules },
        { key: 'price', icon: 'home', label: '입력한 시세', value: money(m.priceMan) },
        { key: 'short', icon: 'info', label: '부족한 금액', value: short, rules: planRules },
        { key: 'max', icon: 'trend', label: '최대 시세', value: max, tone: 'primary', rules: maxRules },
      ];
    }
    case 'S10':
    case 'S11': {
      if (!opp || !opp.ready)
        return [equity, { key: 'need', icon: 'info', label: '기회비용', value: 'S09 계산 후' }];
      const loan = opp.price.loans.reduce((a, l) => a + l.principalMan, 0);
      const r = opp.result;
      // 대출·자기자본은 S09 계산(대출 규칙), 필요 연 상승률은 기회비용 계산(세율 규칙)과 그 대출에서 온다
      const loanRules =
        loan > 0
          ? rulesOf(m?.plan, m?.maxPrice && !isPending(m.maxPrice) ? m.maxPrice.value.withSelectedLoans : null)
          : [];
      const items: SummaryItem[] = [
        { key: 'price', icon: 'home', label: '기준 시세', value: formatMan(opp.price.priceMan) },
        {
          key: 'equity',
          icon: 'wallet',
          label: '자기자본',
          value: formatMan(opp.price.priceMan - loan),
          rules: loanRules,
        },
        { key: 'loan', icon: 'bank', label: '대출', value: formatMan(loan), rules: loanRules },
        { key: 'years', icon: 'calendar', label: '보유기간', value: `${opp.years}년` },
        {
          key: 'rate',
          icon: 'percent',
          label: '예금 금리(세전)',
          value: opp.rate.ratePct === null ? EMPTY : `연 ${opp.rate.ratePct.toFixed(2)}%`,
        },
      ];
      items.push({
        key: 'g',
        icon: 'trend',
        label: '필요 연 상승률',
        value: resultText(r, (v) => (v.g === null ? '계산 안 함' : `${(v.g * 100).toFixed(2)}%`)),
        tone: 'primary',
        rules: [...rulesOf(r), ...loanRules],
      });
      return items;
    }
    default:
      return [equity];
  }
}
