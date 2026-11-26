/**
 * P54 D180 규제 규칙 쪼개기: 새 규칙 ID가 이미 있는 자료·판정 함수로 해당 여부를 정함(토지거래허가 = 신호등 규제 줄이 만든 알아 둘 규칙 줄,
 * 조정대상지역·투기과열지구 = regulations.json 강남구 대상, 정비사업 = 계획 사업 구역 안), 조합원 지위 양도 제한은 둘 다일 때만,
 * 대출·취득세는 늘. 기존 "규제" 판정(신호등 regulation 줄·prosConsOf rules)은 그대로 — 판정 결과 객체를 바꾸지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PERSONA_RULE_IDS, SPLIT_RULE_IDS, applicableRules, areaRegsOf, purposeViewOf, redevelopmentOf } from '../src/domain/purposeView';
import { PROS_CONS_RULE_IDS, prosConsOf, type ProsCons, type ProsConsLine } from '../src/domain/prosConsRules';
import type { FitItem, FitResult } from '../src/engine/fit';
import type { PlanOutlookItem } from '../src/domain/planOutlook';
import type { RegulationsFile } from '../src/data/regulations';

const regs = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'public', 'data', 'regulations.json'), 'utf8')) as RegulationsFile;
const line = (key: string, text = '사실'): ProsConsLine => ({ key, text, source: '출처', asOf: null });
const pc = (p: Partial<ProsCons> = {}): ProsCons => ({ good: [], short: [], rules: [], undetermined: [], noBudget: false, ...p });
const NONE = { areaRegs: { adjusted: false, speculation: false }, redevelopment: null };
const item = (key: FitItem['key'], verdict: FitItem['verdict'], fact: string): FitItem => ({ key, verdict, severity: 'none', fact });
const fit = (items: FitItem[]): FitResult => ({ status: 'yellow', band: '30', items, priceBasis: 'maxPrice', priceLimitMan: null, perBand: [], loan: null, loanNote: null });

describe('P54 규제 규칙 쪼개기', () => {
  it('규칙 ID = 기존 12개(판정용 regulation 포함, P55 유형 칩 3개가 더해져 15) + 새 7개', () => {
    expect(PROS_CONS_RULE_IDS).toHaveLength(15);
    expect(PROS_CONS_RULE_IDS).toContain('regulation');
    expect(PERSONA_RULE_IDS).toEqual([...PROS_CONS_RULE_IDS, ...SPLIT_RULE_IDS]);
    // P56 D192: 동 단위 고시(reg_dong_notice)가 규제 규칙 맨 뒤에 더해짐
    expect(SPLIT_RULE_IDS).toEqual(['reg_land_permit', 'reg_adjusted_area', 'reg_speculation_area', 'reg_redevelopment', 'reg_member_transfer', 'reg_dong_notice', 'loan_limit', 'tax_acquisition_count']);
  });
  it('토지거래허가 = 알아 둘 규칙 줄(신호등 규제 줄)이 있을 때, 같은 줄을 그대로', () => {
    const reg = line('regulation', '직접 살 집으로 산다면, 사기 전에 구청 허가를 받아야 해요.');
    expect(applicableRules(pc({ rules: [reg] }), NONE).get('reg_land_permit')?.line).toBe(reg);
    expect(applicableRules(pc(), NONE).has('reg_land_permit')).toBe(false);
  });
  it('조정대상지역·투기과열지구 = regulations.json에 있고 강남구가 대상(지금 자료 둘 다 참)', () => {
    expect(areaRegsOf(regs)).toEqual({ adjusted: true, speculation: true });
    expect(areaRegsOf(null)).toEqual({ adjusted: false, speculation: false });
    const off = { regulations: regs.regulations.map((r) => ({ ...r, scope: { ...r.scope, gangnamIncluded: false } })) };
    expect(areaRegsOf(off)).toEqual({ adjusted: false, speculation: false });
    const a = applicableRules(pc(), { areaRegs: { adjusted: true, speculation: false }, redevelopment: null });
    expect(a.has('reg_adjusted_area')).toBe(true);
    expect(a.has('reg_speculation_area')).toBe(false);
  });
  it('정비사업 = 계획 사업 구역 안(밖이면 아님)', () => {
    const inside: PlanOutlookItem = { kind: 'pending', id: 'x', name: '은마아파트 재건축', inside: true, distanceM: 0 };
    const outside: PlanOutlookItem = { kind: 'pending', id: 'y', name: '먼 사업', inside: false, distanceM: 500 };
    expect(redevelopmentOf([outside])).toBeNull();
    expect(redevelopmentOf([outside, inside])).toEqual({ name: '은마아파트 재건축', stage: null });
    expect(applicableRules(pc(), { ...NONE, redevelopment: { name: 'a', stage: null } }).get('reg_redevelopment')?.note).toContain('a');
  });
  it('조합원 지위 양도 제한은 투기과열지구와 정비사업이 둘 다일 때만', () => {
    const r = { name: 'a', stage: null };
    expect(applicableRules(pc(), { areaRegs: { adjusted: true, speculation: true }, redevelopment: r }).has('reg_member_transfer')).toBe(true);
    expect(applicableRules(pc(), { areaRegs: { adjusted: true, speculation: false }, redevelopment: r }).has('reg_member_transfer')).toBe(false);
    expect(applicableRules(pc(), { areaRegs: { adjusted: true, speculation: true }, redevelopment: null }).has('reg_member_transfer')).toBe(false);
  });
  it('대출 한도·취득세는 늘, 가격·평형·선호는 좋은 점·아쉬운 점 줄이 있을 때', () => {
    const a = applicableRules(pc({ good: [line('band')], short: [line('pref.station_near')] }), NONE);
    expect([...a.keys()].sort()).toEqual(['band', 'loan_limit', 'pref.station_near', 'tax_acquisition_count'].sort());
  });
  it('기존 "규제" 판정은 그대로: 판정 결과를 바꾸지 않고, 알아 둘 규칙 줄도 그대로 만든다', () => {
    const r = fit([item('regulation', 'fail', '토지거래허가구역 아파트는 사면 2년 동안 직접 살아야 해서, 바로 전세·월세를 줄 수 없어요(확인 전)')]);
    const snap = structuredClone(r);
    const p = prosConsOf(r, { assetType: 'apartment' });
    const v = purposeViewOf({ purpose: 'remote_investor', result: r, prosCons: p, facts: NONE, file: null, use: 'jeonse', prefLabel: (x) => x });
    expect(r).toEqual(snap);
    expect(p.rules.map((l) => l.key)).toEqual(['regulation']);
    expect(v.items).toEqual([]); // 자료(순서)가 없으면 목적 보기에 아무것도 없음 — 지어내지 않음
  });
});
