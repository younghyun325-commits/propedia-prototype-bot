/**
 * P53 4-4 관문 H-57(목적별 규칙 확인): release-gates.yaml에 open·preview_condition persona_rules_no_unverified_text.
 * my_case가 비면 미리보기를 막지 않고(지금 상태), 비어 있지 않은데 verified false면 막는다. 정식 공개는 confirmed 전까지 막음.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { gatePasses, previewConditions, readGates } from '../scripts/check-release';
import { needsReview } from '../scripts/personaRules/check';

const ROOT = path.resolve(__dirname, '..');
const tmp: string[] = [];
afterAll(() => {
  for (const d of tmp) fs.rmSync(d, { recursive: true, force: true });
});

/** 임시 폴더에 persona-rules.yaml 하나(미래 자료·조감도 폴더 없음 — H-57 조건만 본다) */
function rootWith(yaml: string): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p53-h57-'));
  tmp.push(d);
  fs.mkdirSync(path.join(d, 'data', 'rules'), { recursive: true });
  fs.writeFileSync(path.join(d, 'data', 'rules', 'persona-rules.yaml'), yaml);
  return d;
}
const YAML_OF = (myCase: string, verified: boolean) =>
  `version: 1\npurposes: [first_home, move_up, remote_investor]\nrules:\n  - id: price\n    order: {}\n    my_case: ${myCase}\n    sources: []\n    verified: ${verified}\n    checked_on: null\n`;

describe('P53 H-57', () => {
  const h57 = readGates().find((g) => g.id === 'H-57')!;
  // P63-2d D264: 영현 일괄 승인으로 confirmed. 막는 판정은 open인 같은 관문(사본)으로 본다
  const h57Open = { ...h57, status: 'open' as const, confirmed_on: null, confirmed_by: null };
  it('release-gates.yaml: confirmed(P63-2d 일괄 승인)·보류 가능·preview_condition', () => {
    expect(h57).toMatchObject({ status: 'confirmed', preview_waivable: true, preview_condition: 'persona_rules_no_unverified_text', confirmed_on: '2026-11-30' });
    expect(h57.note).toContain('P53부터 check:release가 실제로 검사');
    expect(h57.note).toContain('영현 일괄 승인(프로토타입)');
  });
  it('지금 저장소: 확인 전 문장 0개 → 조건 통과, 관문도 통과(P63-2d)', () => {
    const c = previewConditions(ROOT);
    expect(c.met.has('persona_rules_no_unverified_text')).toBe(true);
    expect(gatePasses(h57, 'preview', c.met)).toBe(true);
    expect(gatePasses(h57, 'release', c.met)).toBe(true);
  });
  it('문장이 비어 있으면 통과, 비어 있지 않고 확인 전이면 막힘, 확인 뒤에는 통과', () => {
    expect(previewConditions(rootWith(YAML_OF('{}', false))).met.has('persona_rules_no_unverified_text')).toBe(true);
    const blocked = previewConditions(rootWith(YAML_OF('{ first_home: "직접 살면 허가를 받아야 해요" }', false)));
    expect(blocked.met.has('persona_rules_no_unverified_text')).toBe(false);
    expect(blocked.notes.some((n) => n.includes('H-57') && n.includes('price'))).toBe(true);
    expect(gatePasses(h57Open, 'preview', blocked.met)).toBe(false);
    expect(previewConditions(rootWith(YAML_OF('{ first_home: "직접 살면 허가를 받아야 해요" }', true))).met.has('persona_rules_no_unverified_text')).toBe(true);
    expect(needsReview({ nope: 1 })).toEqual(['(형식 오류)']);
  });
  it('GATES.md H-57 설명에 "P53부터 check:release가 실제로 검사"', () => {
    expect(fs.readFileSync(path.join(ROOT, 'docs', 'review', 'GATES.md'), 'utf8')).toContain('P53부터 check:release가 실제로 검사');
  });
});
