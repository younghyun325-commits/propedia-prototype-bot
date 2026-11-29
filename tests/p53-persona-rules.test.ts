/**
 * P53 4-3 목적별 규칙 틀(data/rules/persona-rules.yaml)과 검사(check:persona-rules): 형식, id ↔ 코드 규칙 ID 1:1, order(목적 3종·1부터 정수·겹침 없음),
 * my_case 금지어, verified true면 checked_on 날짜·sources 1개 이상. P54부터 지금 파일은 순서·문장·출처가 채워져 있고(모두 확인 전) 통과한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import { PROS_CONS_RULE_IDS } from '../src/domain/prosConsRules';
import { PERSONA_RULE_IDS, SPLIT_RULE_IDS } from '../src/domain/purposeView';
import { checkPersonaRules, needsReview } from '../scripts/personaRules/check';
import { readPersonaRules } from '../scripts/check-persona-rules';
import { VERIFY_STEPS } from '../scripts/verify';

const ROOT = path.resolve(__dirname, '..');
const doc = () => structuredClone(readPersonaRules(ROOT)) as { version: number; purposes: string[]; rules: Record<string, unknown>[] };
const rule = (id: string, extra: Record<string, unknown> = {}) => ({ id, order: {}, my_case: {}, sources: [], verified: false, checked_on: null, ...extra });
const withRules = (rules: Record<string, unknown>[]) => ({ version: 1, purposes: ['first_home', 'move_up', 'remote_investor'], rules });
const ids = ['price', 'band'];

describe('P53 persona-rules 틀', () => {
  it('지금 파일: 통과, 규칙 ID 전부와 1:1(P54: 기존 12개 + 새 7개), 모두 확인 전', () => {
    const d = doc();
    // P54에서 순서·문장·출처를 채웠다(D181·D182) — 기존 12개 ID는 그대로, 새 규칙 7개가 뒤에 붙음
    expect(checkPersonaRules(d, PERSONA_RULE_IDS)).toEqual([]);
    expect(d.rules.map((r) => r.id)).toEqual([...PERSONA_RULE_IDS]);
    // P55: 유형 칩 3개(pref.*)가 판정 가능 선호 조건에 더해져 15개
    expect(PROS_CONS_RULE_IDS).toHaveLength(15);
    expect(PERSONA_RULE_IDS.slice(0, 15)).toEqual([...PROS_CONS_RULE_IDS]);
    // P63-2d H-57 영현 일괄 승인: 문장이 있는 규칙(SPLIT_RULE_IDS)만 verified, 문장·출처가 없는 규칙은 false 그대로
    for (const r of d.rules) expect(r.verified, String(r.id)).toBe((SPLIT_RULE_IDS as readonly string[]).includes(String(r.id)));
    expect(needsReview(d)).toEqual([]);
    const head = fs.readFileSync(path.join(ROOT, 'data', 'rules', 'persona-rules.yaml'), 'utf8');
    expect(head.startsWith('# 목적별 규칙 순서·설명. 확인 관문 H-57.')).toBe(true);
  });
  it('형식 오류(칸 이름·version)', () => {
    expect(checkPersonaRules({ version: 2, purposes: [], rules: [] }, ids).length).toBeGreaterThan(0);
    expect(checkPersonaRules(withRules([{ ...rule('price'), extra: 1 }, rule('band')]), ids).some((p) => p.startsWith('형식'))).toBe(true);
    expect(checkPersonaRules(YAML.parse('version: 1\npurposes: [first_home]\nrules: []'), []).some((p) => p.includes('purposes'))).toBe(true);
  });
  it('id 1:1: 빠짐·남음·겹침', () => {
    expect(checkPersonaRules(withRules([rule('price')]), ids)).toEqual(['빠진 규칙: band(코드에는 있음)']);
    expect(checkPersonaRules(withRules([rule('price'), rule('band'), rule('extra')]), ids)).toEqual(['남는 규칙: extra(코드에 없음)']);
    expect(checkPersonaRules(withRules([rule('price'), rule('price'), rule('band')]), ids)).toEqual(['id 겹침: price']);
  });
  it('order: 목적 3종만, 1부터 정수, 같은 목적 안 겹침 없음', () => {
    const ok = withRules([rule('price', { order: { first_home: 1, remote_investor: 2 } }), rule('band', { order: { first_home: 2, remote_investor: 1 } })]);
    expect(checkPersonaRules(ok, ids)).toEqual([]);
    expect(checkPersonaRules(withRules([rule('price', { order: { landlord: 1 } }), rule('band')]), ids)[0]).toContain('목적 3종이 아니에요');
    expect(checkPersonaRules(withRules([rule('price', { order: { first_home: 0 } }), rule('band')]), ids)[0]).toContain('1부터의 정수');
    expect(checkPersonaRules(withRules([rule('price', { order: { first_home: 1.5 } }), rule('band')]), ids)[0]).toContain('1부터의 정수');
    expect(checkPersonaRules(withRules([rule('price', { order: { move_up: 1 } }), rule('band', { order: { move_up: 1 } })]), ids)).toEqual(['order.move_up = 1가 겹쳐요(price, band)']);
  });
  it('my_case 금지어(추천·유리한·절세 등)', () => {
    const bad = (t: string) => checkPersonaRules(withRules([rule('price', { my_case: { first_home: t } }), rule('band')]), ids);
    expect(bad('이 단지는 실거주에 유리한 편이에요')[0]).toContain('유리');
    expect(bad('절세에 쓰기 좋아요')[0]).toContain('절세');
    expect(bad('추천해요')[0]).toContain('추천');
    expect(bad('직접 살면 허가를 받아야 해요')).toEqual([]);
    expect(bad('   ')[0]).toContain('비어 있지 않은 문장');
  });
  it('verified true면 checked_on 날짜·sources 1개 이상', () => {
    const v = (extra: Record<string, unknown>) => checkPersonaRules(withRules([rule('price', { verified: true, ...extra }), rule('band')]), ids);
    expect(v({ checked_on: null, sources: [] })).toEqual([
      'price: verified true면 checked_on이 날짜(YYYY-MM-DD)여야 해요',
      'price: verified true면 sources가 1개 이상이어야 해요',
    ]);
    // P54 3-3: 출처 칸은 { url, title, found_on }
    expect(v({ checked_on: '2026-12-01', sources: [{ url: 'https://www.law.go.kr/', title: '국가법령정보센터', found_on: null }] })).toEqual([]);
  });
  it('verify 단계에 check:persona-rules, package.json 명령', () => {
    expect(VERIFY_STEPS.map((s) => s.name)).toContain('check:persona-rules');
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['check:persona-rules']).toBe('tsx scripts/check-persona-rules.ts');
  });
});
