/**
 * A03 E-3 사실 id 목록(data-src/fact-ids.yaml) 읽기·검사 — 순수 함수 + 읽기 하나.
 * 출력 사실 id가 목록 틀에 없거나, 한 단지 안에서 겹치거나, source·as_of·status가 빠졌거나, 값이 없는데 unknown이 아니면 문제로 돌려준다.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { z } from 'zod';
import type { ComplexFactsFile, Fact } from '../../src/engine/facts/types';
import { FACT_STATUSES } from '../../src/engine/facts/types';

export const FactIdDefSchema = z.strictObject({
  id: z.string().min(1),
  meaning: z.string().min(1),
  unit: z.string().min(1),
  source: z.string().min(1),
  money: z.boolean(),
});
export type FactIdDef = z.infer<typeof FactIdDefSchema>;

/** 자리 표시 → 허용 글자 */
export const PLACEHOLDERS: Record<string, string> = {
  band: '(?:10|20|30|40p|O1|O2|O3|O4)',
  n: '[1-3]',
  hub: '[a-z_]+',
  project: '[a-z0-9-]+',
  reg: '[a-z-]+',
  rule: '[a-z0-9_.]+',
};

export function patternOf(id: string): RegExp {
  const esc = id.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  return new RegExp(`^${esc.replace(/\{(\w+)\}/g, (_, k: string) => PLACEHOLDERS[k] ?? '(?!)')}$`);
}

export function readFactIdDefs(root: string): FactIdDef[] {
  const doc = YAML.parse(fs.readFileSync(path.join(root, 'data-src', 'fact-ids.yaml'), 'utf8')) as { ids: unknown[] };
  return z.array(FactIdDefSchema).parse(doc.ids);
}

/** 사실 id → 정의(첫 맞는 틀) */
export function defOf(id: string, defs: readonly FactIdDef[]): FactIdDef | null {
  return defs.find((d) => patternOf(d.id).test(id)) ?? null;
}

export function isMoneyFact(id: string, defs: readonly FactIdDef[]): boolean {
  return defOf(id, defs)?.money ?? true;
}

export function factProblems(f: ComplexFactsFile, defs: readonly FactIdDef[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const x of f.facts as Fact[]) {
    if (!defOf(x.id, defs)) out.push(`${f.cx_id}: 목록에 없는 사실 id ${x.id}`);
    if (seen.has(x.id)) out.push(`${f.cx_id}: 사실 id가 겹쳐요 ${x.id}`);
    seen.add(x.id);
    if (!x.source) out.push(`${f.cx_id}: ${x.id} source 없음`);
    if (!Object.prototype.hasOwnProperty.call(x, 'as_of')) out.push(`${f.cx_id}: ${x.id} as_of 없음`);
    if (x.as_of === null && x.status !== 'unknown') out.push(`${f.cx_id}: ${x.id} 기준일 없는데 unknown이 아님`);
    if (!FACT_STATUSES.includes(x.status)) out.push(`${f.cx_id}: ${x.id} status 모름 ${String(x.status)}`);
    // 규칙(rules.json) 값이 null인 규칙(원문 확인 전·반영 안 됨)은 value null + unverified — 규칙 사실은 모두 unverified(H-01 전)
    const nullOk = x.status === 'unknown' || (x.id.startsWith('rule.') && x.status === 'unverified');
    if (x.value === null && !nullOk) out.push(`${f.cx_id}: ${x.id} 값이 없는데 unknown이 아님`);
    if (x.value === '' || (typeof x.value === 'number' && !Number.isFinite(x.value))) out.push(`${f.cx_id}: ${x.id} 빈 값`);
  }
  return out;
}
