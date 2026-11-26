/**
 * P54 3-2·D184 한 줄 요약 틀: 9줄 각각의 조건, 위쪽이 먼저, unset이면 상자 없음, '확인 전' 배지는 쓰인 규칙 중 확인 전이 있을 때, 문장 금지어·숫자 없음.
 */
import { describe, expect, it } from 'vitest';
import { summaryTemplateOf, type PurposeRuleItem } from '../src/domain/purposeView';
import { SUMMARY_TEMPLATE_TEXT } from '../src/lib/purposeViewCopy';
import { forbiddenInPurpose } from '../src/lib/wording';
import { numbersIn } from '../src/data/personaRules';
import type { FitItem, FitResult } from '../src/engine/fit';

const fit = (status: FitResult['status'], items: FitItem[] = []): FitResult => ({ status, band: '30', items, priceBasis: 'maxPrice', priceLimitMan: null, perBand: [], loan: null, loanNote: null });
const priceFail: FitItem = { key: 'price', verdict: 'fail', severity: 'red', fact: 'x' };
const it_ = (id: string, category: PurposeRuleItem['category'] = '규제', verified = false): PurposeRuleItem => ({
  id,
  name: id,
  category,
  glossaryId: null,
  line: null,
  note: null,
  myCase: null,
  variantApplied: false,
  verified,
  sources: [],
});
const base = [it_('loan_limit', '대출'), it_('tax_acquisition_count', '세금')];
const land = it_('reg_land_permit');
const id = (...a: Parameters<typeof summaryTemplateOf>) => summaryTemplateOf(...a)?.id ?? 9;

describe('P54 한 줄 요약 틀', () => {
  it('1: 빨강 + 가격 때문', () => {
    expect(id('first_home', fit('red', [priceFail]), base, 'live')).toBe(1);
    // 빨강이지만 가격 때문이 아니면 1이 아님(그 밖 → 상자 없음)
    expect(id('first_home', fit('red'), base, 'live')).toBe(9);
  });
  it('2: 원정 투자자 + 토지거래허가 해당 + 전세·월세', () => {
    expect(id('remote_investor', fit('yellow'), [land, ...base], 'jeonse')).toBe(2);
    expect(id('remote_investor', fit('yellow'), [land, ...base], 'wolse')).toBe(2);
    expect(id('remote_investor', fit('yellow'), [land, ...base], 'live')).toBe(7);
    expect(id('remote_investor', fit('yellow'), base, 'jeonse')).toBe(7);
    expect(id('first_home', fit('yellow'), [land, ...base], 'jeonse')).toBe(7);
  });
  it('3: 갈아타기 + 취득세가 1순위', () => {
    expect(id('move_up', fit('green'), [it_('tax_acquisition_count', '세금'), land], 'live')).toBe(3);
    expect(id('move_up', fit('green'), [land, it_('tax_acquisition_count', '세금')], 'live')).toBe(4);
  });
  it('4·5: 초록 + 규제 하나 이상 / 규제 없음', () => {
    expect(id('first_home', fit('green'), [it_('price', '조건'), land], 'live')).toBe(4);
    expect(id('first_home', fit('green'), [it_('price', '조건'), it_('reg_redevelopment', '정비')], 'live')).toBe(4);
    expect(id('first_home', fit('green'), [it_('price', '조건'), ...base], 'live')).toBe(5);
  });
  it('6·7·8: 파랑·노랑·회색', () => {
    expect(id('first_home', fit('blue'), base, 'live')).toBe(6);
    expect(id('first_home', fit('yellow'), base, 'live')).toBe(7);
    expect(id('first_home', fit('gray'), base, 'live')).toBe(8);
  });
  it('위쪽이 먼저: 빨강·가격이면 원정 투자자 조건이 맞아도 1', () => {
    expect(id('remote_investor', fit('red', [priceFail]), [land], 'jeonse')).toBe(1);
  });
  it('unset·판정 없음이면 상자 없음', () => {
    expect(summaryTemplateOf('unset', fit('green'), base, 'live')).toBeNull();
    expect(summaryTemplateOf('first_home', null, base, 'live')).toBeNull();
  });
  it("'확인 전' 배지: 쓰인 규칙에 확인 전이 있을 때만", () => {
    expect(summaryTemplateOf('remote_investor', fit('yellow'), [land], 'jeonse')!.unverified).toBe(true);
    expect(summaryTemplateOf('remote_investor', fit('yellow'), [it_('reg_land_permit', '규제', true)], 'jeonse')!.unverified).toBe(false);
    // P56 D191: 노랑은 2문장째 규칙(목적 1순위 해당 규칙)이 쓰여 그 규칙이 확인 전이면 배지, 회색은 쓰인 규칙이 없어 배지 없음
    expect(summaryTemplateOf('first_home', fit('yellow'), base, 'live')!.unverified).toBe(true);
    expect(summaryTemplateOf('first_home', fit('gray'), base, 'live')!.unverified).toBe(false);
    expect(summaryTemplateOf('first_home', fit('blue'), base, 'live')!.unverified).toBe(true);
  });
  it('문장: 지시 그대로, 금지어·숫자 없음', () => {
    expect(SUMMARY_TEMPLATE_TEXT[2]).toBe('지금 규칙으로는 세를 끼고 사기 어려워요. 예외가 있는지 원문을 확인하세요.');
    for (const t of Object.values(SUMMARY_TEMPLATE_TEXT)) {
      expect(forbiddenInPurpose(t)).toEqual([]);
      expect(numbersIn(t)).toEqual([]);
    }
  });
});
