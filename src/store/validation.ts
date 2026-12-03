/**
 * 단계별 필수값 확인. 순수 함수.
 * "다음" 버튼은 빠진 항목이 있으면 비활성이고, 툴팁에 빠진 항목 이름을 보여 준다.
 * 대출 여부(loanChoice)는 화면 흐름(engine/flow.ts isNextBlocked)이 따로 막는다.
 */
import type { ScreenId } from '../screens';
import type { AnalysisSections, SectionKey } from './analysis';

const isBlank = (v: number | null | undefined) => v === undefined || v === null;

/** 섹션별 빠진 필수 항목(화면에 보이는 이름) */
export function missingFields(section: SectionKey, s: AnalysisSections): string[] {
  const out: string[] = [];
  switch (section) {
    case 'conditions': {
      const c = s.conditions;
      // P12 A-5 매물 유형 1개 이상, 활용 방식(listing 섹션)
      if (!(s.listing?.assetTypes ?? []).some((t) => t === 'apartment' || t === 'officetel'))
        out.push('매물 유형');
      if (!s.listing?.use) out.push('활용 방식');
      const sized = (c.sizeMode ?? 'size') === 'rooms' ? !!c.rooms : !!c.sizeBand;
      if (!sized) out.push('평형 또는 방 수');
      if (!c.regions || c.regions.length === 0) out.push('관심 지역');
      break;
    }
    case 'funding':
      if (isBlank(s.funding.cashMan)) out.push('보유 현금·예금');
      break;
    case 'loanCommon': {
      const l = s.loanCommon;
      if (isBlank(l.annualIncomeMan)) out.push('세전 연 소득');
      if (!l.creditScoreBand) out.push('신용점수 구간');
      if (l.monthlyOverrideOn && isBlank(l.monthlyPaymentMan)) out.push('월 상환액 합계');
      break;
    }
    case 'mortgage': {
      const m = s.mortgage;
      if (isBlank(m.priceMan)) out.push('주택 시세');
      if (!m.region) out.push('집이 있는 곳');
      if (!m.homes) out.push('지금 가진 집');
      break;
    }
    case 'opportunity': {
      // S10 기회비용 조건(S04 비교 기준은 필수값 없음)
      const o = s.opportunity;
      const y = o.holdYears;
      if (y !== undefined && y !== null && !(Number.isInteger(y) && y >= 1 && y <= 30))
        out.push('보유기간(1~30년)');
      if (
        o.benchmark?.kind === 'deposit' &&
        o.benchmark.source === 'manual' &&
        isBlank(o.manualRatePct)
      )
        out.push('비교할 예금 금리');
      // 활용 방식은 S01(listing.use)에서만 고른다
      const use = s.listing?.use ?? 'live';
      if (use === 'jeonse' && isBlank(o.jeonseDepositMan)) out.push('받을 전세 보증금');
      if (use === 'wolse' && isBlank(o.wolseDepositMan)) out.push('월세 보증금');
      break;
    }
    // 신용대출 정보(S05), 상품 선택(S07·S08), 가정(S09)은 필수값이 없다
    default:
      break;
  }
  return out;
}

export function isComplete(section: SectionKey, s: AnalysisSections): boolean {
  return missingFields(section, s).length === 0;
}

/** 화면 → 그 화면이 입력받는 섹션 */
export const SCREEN_SECTION: Partial<Record<ScreenId, SectionKey>> = {
  S01: 'conditions',
  S02: 'funding',
  S03: 'loanCommon',
  S05: 'credit',
  S06: 'mortgage',
  S07: 'selectedProducts',
  S08: 'selectedProducts',
  S09: 'assumptions',
  S10: 'opportunity',
};

export function missingForScreen(id: ScreenId, s: AnalysisSections): string[] {
  const section = SCREEN_SECTION[id];
  return section ? missingFields(section, s) : [];
}
