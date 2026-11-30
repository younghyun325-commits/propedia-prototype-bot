/**
 * A03 B-3 단지 마스터 예외 합치기: data-src/complex-overrides.yaml(새) + data-src/complex-pnu-overrides.yaml(P14, 그대로 둠).
 * 같은 단지의 대표 PNU가 두 파일에서 다르면 conflicts에 남긴다(빌드 실패).
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { z } from 'zod';

export const MasterOverrideSchema = z.strictObject({
  cx_id: z.string().min(1),
  kapt_code: z.string().regex(/^A\d+$/).nullable().optional(),
  aliases: z.array(z.string().min(1)).optional(),
  pnu: z.string().regex(/^\d{19}$/).nullable().optional(),
  name_match: z.enum(['link', 'no_link']).nullable().optional(),
  note: z.string().optional(),
});
export type MasterOverride = z.infer<typeof MasterOverrideSchema>;
export const MasterOverridesFileSchema = z.strictObject({ overrides: z.array(MasterOverrideSchema).nullable() });

/** complex-pnu-overrides.yaml 한 줄(kind pnu·link). 결정 값만 쓴다 */
export interface PnuOverrideLite {
  kind: 'pnu' | 'link';
  complex_id: string;
  current_pnu?: string;
  origin_candidate_pnu?: string;
  decision: string | null;
}

/** P14 pnu 결정 → 실제 PNU(keep·null·link는 없음) */
export function pnuDecisionOf(o: PnuOverrideLite): string | null {
  if (o.kind !== 'pnu' || o.decision === null || o.decision === 'keep') return null;
  if (o.decision === 'use_origin') return o.origin_candidate_pnu ?? null;
  return /^\d{19}$/.test(o.decision) ? o.decision : null;
}

export interface MergedOverride extends MasterOverride {
  /** 어느 파일에서 왔는지(보고서) */
  from: ('complex-overrides' | 'complex-pnu-overrides')[];
}

export function mergeOverrides(
  master: readonly MasterOverride[],
  pnu: readonly PnuOverrideLite[],
): { byId: Map<string, MergedOverride>; conflicts: string[] } {
  const byId = new Map<string, MergedOverride>();
  const conflicts: string[] = [];
  for (const o of master) {
    if (byId.has(o.cx_id)) conflicts.push(`${o.cx_id}: complex-overrides.yaml에 두 번 적혀 있어요`);
    byId.set(o.cx_id, { ...o, from: ['complex-overrides'] });
  }
  for (const o of pnu) {
    const p = pnuDecisionOf(o);
    if (p === null) continue;
    const cur = byId.get(o.complex_id);
    if (!cur) {
      byId.set(o.complex_id, { cx_id: o.complex_id, pnu: p, from: ['complex-pnu-overrides'] });
      continue;
    }
    if (cur.pnu && cur.pnu !== p) conflicts.push(`${o.complex_id}: 대표 PNU가 complex-overrides.yaml(${cur.pnu})과 complex-pnu-overrides.yaml(${p})에서 달라요`);
    byId.set(o.complex_id, { ...cur, pnu: cur.pnu ?? p, from: [...cur.from, 'complex-pnu-overrides'] });
  }
  return { byId, conflicts };
}

export function readMasterOverrides(root: string): MasterOverride[] {
  const f = path.join(root, 'data-src', 'complex-overrides.yaml');
  if (!fs.existsSync(f)) return [];
  return MasterOverridesFileSchema.parse(YAML.parse(fs.readFileSync(f, 'utf8'))).overrides ?? [];
}

export function readPnuOverrides(root: string): PnuOverrideLite[] {
  const f = path.join(root, 'data-src', 'complex-pnu-overrides.yaml');
  if (!fs.existsSync(f)) return [];
  const doc = YAML.parse(fs.readFileSync(f, 'utf8')) as PnuOverrideLite[] | null;
  return (doc ?? []).map((o) => ({ ...o, decision: o.decision === null || o.decision === undefined ? null : String(o.decision) }));
}
