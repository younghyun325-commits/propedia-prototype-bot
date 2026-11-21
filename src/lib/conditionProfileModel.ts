/**
 * P31 조건 프로필 계산 묶음: 파생 후보(가격 기준·보유 자산 합계)와 개수 세기 입력을 기존 엔진으로 만든다.
 * - 가격 기준: 아파트 실거주면 최대 매입가(regionsModel.computedMaxPurchase = maxPrice 엔진 withSelectedLoans),
 *   그 밖은 보유 자산(합계)(fundingModel equityMan). 근거 보기는 calcRef.
 * - 개수: engine/matchCount countMatchingComplexes(S12·S13과 같은 regionsModel 입력).
 * - 다시 계산: 값이 바뀌면 300ms 뒤 한 번(빠르게 여러 번 바꾸면 마지막만, createRecalcScheduler).
 */
import { useEffect, useState } from 'react';
import type { AnalysisSections } from '../store/analysis';
import type { FundingModel } from './fundingModel';
import { computedMaxPurchase, limitTargetOf } from './regionsModel';
import { assetDetailSum } from '../engine/conditions/fields';
import type { DerivedCandidate } from '../engine/conditions/derive';
import { formatMan } from './money';

export const RECALC_DELAY_MS = 300;

/** 파생 후보: 가격 기준(price.limit)·보유 자산 합계(세부의 합) */
export function deriveCandidates(s: AnalysisSections, m: FundingModel | null): Record<string, DerivedCandidate> {
  const out: Record<string, DerivedCandidate> = {};
  const target = limitTargetOf(s);
  if (target === 'max_purchase') {
    const v = computedMaxPurchase(s, m);
    out['price.limit'] = {
      value: v,
      basis:
        s.funding.loanChoice === undefined
          ? '대출을 함께 볼지 정하면 계산해요'
          : s.funding.loanChoice === 'use'
            ? '보유 자산과 고른 대출로 계산한 최대 매입가예요'
            : '대출 없이 보유 자산(합계)으로 계산한 최대 매입가예요',
      calcRef: 'maxPrice.withSelectedLoans',
      suggestMessage: v === null ? '' : `보유 자산 기준 최대 매입가는 ${formatMan(v)}이에요. 바꿀까요?`,
    };
  } else {
    const v = m && m.equityMan > 0 ? m.equityMan : null;
    out['price.limit'] = {
      value: v,
      basis: '필요한 내 돈을 보유 자산(합계)과 비교해요',
      calcRef: 'funding.equity',
      suggestMessage: v === null ? '' : `보유 자산(합계)은 ${formatMan(v)}이에요. 가격 기준을 바꿀까요?`,
    };
  }
  const sum = assetDetailSum(s);
  if (sum !== null)
    out['funding.totalAssetsMan'] = {
      value: sum,
      basis: '보유 현금·처분할 자산·돌려받을 보증금을 더한 값이에요',
      calcRef: 'assets.detail_sum',
      suggestMessage: `자세히 넣은 보유 자산을 더하면 ${formatMan(sum)}이에요. 바꿀까요?`,
    };
  return out;
}

// P41 B-3: 개수 세기 입력은 domain/countData.ts(브라우저 전용 코드 없음, 서버 함수 api/mcp도 씀)로 옮겼다. 기존 import는 그대로
export { matchCountDataOf, regulationOfFor, type CountFiles } from '../domain/countData';

/**
 * 다시 계산 예약: schedule()을 여러 번 불러도 마지막 호출에서 delay 뒤 run을 한 번만 부른다(가짜 타이머로 테스트).
 */
export function createRecalcScheduler(run: () => void, delay = RECALC_DELAY_MS) {
  let t: ReturnType<typeof setTimeout> | null = null;
  return {
    schedule() {
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        t = null;
        run();
      }, delay);
    },
    cancel() {
      if (t) clearTimeout(t);
      t = null;
    },
    get pending() {
      return t !== null;
    },
  };
}

/** 값이 바뀌면 delay 뒤의 값(첫 값은 바로). 빠르게 여러 번 바뀌면 마지막 값만 */
export function useDebounced<T>(value: T, delay = RECALC_DELAY_MS): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    if (Object.is(value, v)) return;
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, v, delay]);
  return v;
}
