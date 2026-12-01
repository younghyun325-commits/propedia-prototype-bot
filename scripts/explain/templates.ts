/**
 * A06-2 D-2 문장 틀 정의(data-src/explain-templates.yaml) 읽기·검사 — 순수 함수.
 * 검사: id 겹침 · 묶음 · 자리(slots)가 글 속 {자리}와 같음 · 자리 형식 · 계산 함수가 정해 둔 목록(COMPUTE_FNS) 안 · 근거 사실 id 틀이 fact-ids.yaml에 맞음.
 * `when`은 설명 글일 뿐 실행하지 않는다(조건은 src/engine/explain/templates.ts WHEN 표).
 */
import YAML from 'yaml';
import { COMPUTE_FN_NAMES, SLOT_FORMATS, TEMPLATE_GROUPS, type TemplateDef } from '../../src/engine/explain/spec';

/** 근거 id 틀의 자리 → 검사용 견본 값(사실 id 정규식에 맞는 값) */
const SAMPLE_VARS: Record<string, string> = { area: '30', uarea: '40p', project: 'daechi-eunma', hub: 'gangnam_station', cond_fact: 'complex.households' };
export const fillSample = (id: string) => id.replace(/\{(\w+)\}/g, (_, k: string) => SAMPLE_VARS[k] ?? `{${k}}`);

export function parseTemplates(text: string, factIdRes: readonly RegExp[]): { templates: TemplateDef[]; problems: string[] } {
  const problems: string[] = [];
  const raw = YAML.parse(text) as { version?: unknown; templates?: unknown };
  if (raw?.version !== 1) problems.push('explain-templates.yaml: version은 1');
  const list = Array.isArray(raw?.templates) ? (raw.templates as Record<string, unknown>[]) : [];
  const seen = new Set<string>();
  const out: TemplateDef[] = [];
  for (const t of list) {
    const id = String(t.id);
    if (seen.has(id)) problems.push(`${id}: id가 겹쳐요`);
    seen.add(id);
    if (!(TEMPLATE_GROUPS as readonly string[]).includes(String(t.group))) problems.push(`${id}: group 값이 틀려요`);
    if (typeof t.text !== 'string' || typeof t.when !== 'string') problems.push(`${id}: text·when은 글자`);
    const slots = (t.slots ?? {}) as TemplateDef['slots'];
    const compute = (t.compute ?? undefined) as TemplateDef['compute'];
    const inText = [...String(t.text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
    if (JSON.stringify(inText) !== JSON.stringify(Object.keys(slots).sort())) problems.push(`${id}: 글 속 자리(${inText.join(',')})와 slots(${Object.keys(slots).join(',')})가 달라요`);
    for (const [k, s] of Object.entries(slots)) {
      if (!SLOT_FORMATS.includes(s.format)) problems.push(`${id}.${k}: format이 틀려요`);
      const src = [s.fact, s.var, s.compute].filter((x) => x !== undefined).length;
      if (src !== 1) problems.push(`${id}.${k}: fact·var·compute 중 하나만`);
      if (s.compute && !compute?.[s.compute]) problems.push(`${id}.${k}: compute '${s.compute}'가 정의에 없어요`);
      if (s.fact && !factIdRes.some((re) => re.test(fillSample(s.fact!)))) problems.push(`${id}.${k}: 사실 id '${s.fact}'가 fact-ids.yaml에 없어요`);
    }
    for (const [k, c] of Object.entries(compute ?? {})) {
      if (!COMPUTE_FN_NAMES.includes(c.fn)) problems.push(`${id}.compute.${k}: 정해 둔 계산 함수가 아니에요(${c.fn})`);
      if (!['won_man', 'years', 'm'].includes(c.unit)) problems.push(`${id}.compute.${k}: unit이 틀려요`);
    }
    const factIds = Array.isArray(t.fact_ids) ? (t.fact_ids as string[]) : [];
    if (!factIds.length) problems.push(`${id}: fact_ids가 비었어요`);
    for (const f of factIds) if (!factIdRes.some((re) => re.test(fillSample(f)))) problems.push(`${id}: 근거 id '${f}'가 fact-ids.yaml에 없어요`);
    out.push({ id, group: t.group as TemplateDef['group'], when: String(t.when), text: String(t.text), slots, ...(compute ? { compute } : {}), fact_ids: factIds });
  }
  return { templates: out, problems };
}
