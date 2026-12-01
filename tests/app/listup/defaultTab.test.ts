/** A05-0 A-2 유형 탭 기본값(D297) — 규칙 1·2·3, 둘 다 확인됨이면 아파트 */
import { describe, expect, it } from 'vitest';
import { defaultTab } from '../../../src/app/listup/defaultTab';
import { f } from '../../listup/helpers';

describe('A05-0 defaultTab', () => {
  it('규칙 1: 확인된 매물 유형이 하나면 그 탭, 다른 탭은 숨김', () => {
    expect(defaultTab({ property_types: f(['officetel']) })).toEqual({ tab: 'officetel', hidden: 'apt', reason: 'confirmed_type' });
    expect(defaultTab({ property_types: f(['apartment']), household: f({ kind: 'single' }) })).toEqual({ tab: 'apt', hidden: 'officetel', reason: 'confirmed_type' });
  });
  it('규칙 2: 매물 유형이 확인 안 됐고 1인 가구면 오피스텔 탭', () => {
    expect(defaultTab({ property_types: f(['apartment', 'officetel'], false), household: f({ kind: 'single' }) })).toEqual({ tab: 'officetel', hidden: null, reason: 'single_household' });
    expect(defaultTab({ household: f({ kind: 'single' }, false) }).tab).toBe('officetel');
  });
  it('규칙 3: 그 밖은 아파트', () => {
    expect(defaultTab({})).toEqual({ tab: 'apt', hidden: null, reason: 'default' });
    expect(defaultTab({ household: f({ kind: 'couple_kids', kids: 1, kidsAge: 'infant' }) }).tab).toBe('apt');
  });
  it('둘 다 확인됨이면 아파트(1인 가구여도 — 확인된 유형이 먼저)', () => {
    expect(defaultTab({ property_types: f(['apartment', 'officetel']), household: f({ kind: 'single' }) })).toEqual({ tab: 'apt', hidden: null, reason: 'default' });
  });
});
