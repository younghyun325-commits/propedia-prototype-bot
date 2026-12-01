/**
 * A06-0 A-1 화면용 돈 구간 계산(`/profile` 최대 매입가 카드·`/list` 공용). 규칙·금리·상품(주담대·신용대출)을 **모두 받은 뒤**
 * lib/listupMoney `computeListupMoney` 하나를 부른다. 받는 동안은 undefined('예산 계산 중') — 상품 없이 계산한 값을 잠깐 보여 주지 않는다.
 * 금리·상품 파일을 못 받으면(오류) 없는 것으로 계산한다(금리 = 규칙 가정, 상품 = 고른 상품 없음 — review:listup도 같은 파일을 읽는다).
 * 상품 파일은 같은 출처 정적 자료(데이터)라 화면 묶음 크기에 들어가지 않는다.
 */
import { useMemo } from 'react';
import { useRules } from '../data/loadRules';
import { useRates } from '../data/loadRates';
import { useCreditProducts, useMortgageProducts } from '../data/loadProducts';
import { useSections } from '../store/analysis';
import type { IntakeFields } from '../domain/intakeProfile';
import { computeListupMoney, type ListupMoneyCalc } from './listupMoney';

/** 오늘(서울 날짜가 아니라 ISO 날짜 — 기존 화면과 같음) */
const today = () => new Date().toISOString().slice(0, 10);

/** undefined = 받는 중, null = 규칙을 못 받음 */
export function useListupMoneyCalc(fields: IntakeFields): ListupMoneyCalc | null | undefined {
  const sections = useSections();
  const rules = useRules();
  const rates = useRates();
  const mortgage = useMortgageProducts();
  const credit = useCreditProducts();
  return useMemo(() => {
    if ([rules, rates, mortgage, credit].some((s) => s.status === 'loading')) return undefined;
    if (rules.status !== 'ready') return null;
    const products = [...(mortgage.status === 'ready' ? mortgage.data.products : []), ...(credit.status === 'ready' ? credit.data.products : [])];
    return computeListupMoney(fields, sections, { rules: rules.data.rules, asOf: today(), rates: rates.status === 'ready' ? rates.data : null, products });
  }, [fields, sections, rules, rates, mortgage, credit]);
}
