/**
 * DS10 S4(D531) 조건 링크 항목(LinkEntry — MCP·붙여넣기·연결 코드가 쓰는 /pro 조건 칸) → 새 흐름 조건 칸(IntakeFields) 한 곳.
 * 사이트 가져오기(lib/intakeStore importIntoProfile)와 MCP(src/mcp/siteView)가 같은 표를 쓴다. 돈 칸은 링크에 없어 여기도 없다(원칙).
 */
import { areaOfBands, type IntakeKey } from './intakeProfile';
import type { IntakeFields } from './intakeStored';
import type { LinkEntry } from './conditionLink';

export interface LinkIntakePut {
  key: IntakeKey;
  value: unknown;
  source: 'llm' | 'said';
  why?: string;
}

/** 링크 항목에서 새 흐름 칸으로 옮길 값들(활용 방식·집 종류·평수·꼭 원한 조건) */
export function linkEntriesToIntakePuts(e: Readonly<Record<string, LinkEntry>>): LinkIntakePut[] {
  const put: LinkIntakePut[] = [];
  const src = (k: string): 'llm' | 'said' => (e[k]?.s === 'said' ? 'said' : 'llm');
  const use = e['listing.use']?.value;
  if (use === 'live' || use === 'jeonse' || use === 'wolse') put.push({ key: 'use', value: use === 'live' ? 'live' : 'rent', source: src('listing.use'), why: e['listing.use']?.why });
  const types = e['listing.assetTypes']?.value;
  if (Array.isArray(types) && types.length) put.push({ key: 'property_types', value: types, source: src('listing.assetTypes') });
  const bands = e['regions.band']?.value;
  const area = Array.isArray(bands) ? areaOfBands(bands as string[]) : null;
  if (area) put.push({ key: 'area_m2', value: area, source: src('regions.band') });
  const musts = Object.entries(e)
    .filter(([k, x]) => k.startsWith('pref.') && (x.value as { selected?: boolean; level?: string } | null)?.selected && (x.value as { level?: string }).level !== 'nice')
    .map(([k]) => k.slice(5))
    .sort();
  if (musts.length) put.push({ key: 'must', value: musts, source: 'llm' });
  return put;
}

/**
 * MCP용: 링크 항목을 "사용자가 확인한" 새 흐름 칸으로(사이트에서는 가져온 값을 사용자가 확인해야 목록에 쓰인다 — D278.
 * MCP는 사용자가 AI에게 직접 준 조건이라 확인한 값으로 보고 같은 엔진에 넣는다).
 */
export function linkEntriesToConfirmedIntake(e: Readonly<Record<string, LinkEntry>>, at: string): IntakeFields {
  const out: Record<string, unknown> = {};
  for (const p of linkEntriesToIntakePuts(e)) out[p.key] = { value: p.value, source: p.source, confirmed: true, at };
  return out as IntakeFields;
}
