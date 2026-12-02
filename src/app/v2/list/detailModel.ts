/**
 * DS6-1 새 단지 상세 순수 규칙 — 엔진 결과(ListupItem·ExcludedItem)와 단지 마스터 줄을 읽기만 한다(다시 판정·계산하지 않음).
 *  - 내 조건과 비교: 확인된 조건 칸(집 종류·평수·예산·자주 가는 곳·꼭 원한 조건) + 허가 조건(고른 경우)마다 한 줄.
 *    안 맞으면 이유 문장은 리스트 이유 표(plainList.reasons — reasonText) 그대로(같은 문구를 두 곳에 두지 않음).
 *  - 리스트에서 빠진 단지(excluded)는 엔진이 남긴 이유 코드만 '아니에요', 엔진이 가격·통근·필수 조건을 끝까지 보지 않은 칸은 '확인 불가 ?'.
 *  - 가격은 리스트 카드와 같은 글(cardPrice — 새 가격 값을 만들지 않음, 단위값 비공개 H-67). 없으면 '확인 불가 ?'.
 */
import type { MasterRow } from '../../../data/complexMaster';
import type { CondResult, ExcludeCode, ExcludedItem, ListupCondId, ListupItem } from '../../../engine/listup/types';
import { plainList as L } from '../../../copy/plainList';
import { MUST_CHIP_TO_COND } from '../../../engine/listup/context';
import type { IntakeFields } from '../../../domain/intakeStored';
import type { StatusKind } from '../../../ui/tokens';
import type { CmpKey } from '../../../copy/plainDetail';
import { reasonText } from './listV2Model';

export type DetailTarget =
  | { kind: 'item'; item: ListupItem; row: MasterRow | undefined }
  | { kind: 'excluded'; item: ExcludedItem; row: MasterRow | undefined }
  | { kind: 'master'; row: MasterRow };

export interface CmpRow {
  /** 조건 칸 6개 또는 그 밖에 판정한 조건 id(역 거리·지은 해 등 — 리스트 "n개 맞아요"와 같은 조건) */
  key: CmpKey | ListupCondId;
  state: StatusKind;
  /** 안 맞을 때 이유 한 줄(리스트 이유 표 · 그 밖 조건은 리스트 조건 문구) */
  why?: string;
  /** 그 밖 조건의 이름(리스트 조건 문구 plainList.cond.*.name) */
  label?: string;
}

/** 주소의 url_id → 상세 대상(리스트에 남은 단지 → 빠진 단지 → 마스터 줄). 못 찾으면 null */
export function resolveDetail(urlId: string | null, items: readonly ListupItem[], excluded: readonly ExcludedItem[], rows: ReadonlyMap<string, MasterRow>): DetailTarget | null {
  if (!urlId) return null;
  const it = items.find((x) => x.url_id === urlId);
  if (it) return { kind: 'item', item: it, row: rows.get(it.cx_id) };
  const ex = excluded.find((x) => x.url_id === urlId);
  if (ex) return { kind: 'excluded', item: ex, row: rows.get(ex.cx_id) };
  for (const r of rows.values()) if (r.url_id === urlId && !r.retired) return { kind: 'master', row: r };
  return null;
}

export const targetIds = (t: DetailTarget): { cx_id: string; url_id: string; name: string; type: MasterRow['type'] } =>
  t.kind === 'master' ? { cx_id: t.row.cx_id, url_id: t.row.url_id, name: t.row.name, type: t.row.type } : { cx_id: t.item.cx_id, url_id: t.item.url_id, name: t.item.name, type: t.item.type };

const confirmed = (fields: IntakeFields, k: keyof IntakeFields): boolean => {
  const f = fields[k];
  if (!f?.confirmed || f.value === null || f.value === undefined) return false;
  return !(Array.isArray(f.value) && f.value.length === 0);
};

const condState = (c: CondResult | undefined): StatusKind | null => (!c || c.state === 'no_threshold' ? null : c.state === 'met' ? 'ok' : c.state === 'unmet' ? 'no' : 'unknown');

/** 꼭 원한 조건 칩 → 엔진 조건 id(엔진과 같은 대응표) */
function mustConds(fields: IntakeFields): string[] {
  if (!confirmed(fields, 'must')) return [];
  const v = fields.must!.value;
  return Array.isArray(v) ? v.map((x) => MUST_CHIP_TO_COND[String(x)]).filter((x): x is NonNullable<typeof x> => !!x) : [];
}

/** 내 조건과 비교 줄(확인된 칸만 — 조건을 넣지 않은 칸은 줄이 없음) */
export function compareRows(t: DetailTarget, fields: IntakeFields): CmpRow[] {
  const out: CmpRow[] = [];
  const must = mustConds(fields);
  const permitCond = must.includes('outside_land_permit');
  if (t.kind === 'item') {
    const it = t.item;
    const find = (id: string) => it.conds.find((c) => c.id === id);
    if (confirmed(fields, 'property_types')) out.push({ key: 'type', state: 'ok' });
    if (confirmed(fields, 'area_m2')) out.push({ key: 'area', state: 'ok' });
    if (confirmed(fields, 'cash_band') && it.priceGroup !== 'no_budget') {
      const s = condState(find('price_margin')) ?? (it.priceGroup === 'known_fit' ? 'ok' : 'unknown');
      out.push(s === 'no' ? { key: 'budget', state: 'no', why: reasonText('PRICE') } : { key: 'budget', state: s });
    }
    if (permitCond) {
      const s = condState(find('outside_land_permit')) ?? 'unknown';
      out.push(s === 'no' ? { key: 'permit', state: 'no', why: reasonText('REG') } : { key: 'permit', state: s });
    }
    if (confirmed(fields, 'commute')) {
      const s = condState(find('commute')) ?? 'unknown';
      out.push(s === 'no' ? { key: 'commute', state: 'no', why: reasonText('COMMUTE') } : { key: 'commute', state: s });
    }
    const ms = must.filter((m) => m !== 'outside_land_permit').map((m) => condState(find(m)) ?? 'unknown');
    if (ms.length) {
      const s: StatusKind = ms.includes('no') ? 'no' : ms.includes('unknown') ? 'unknown' : 'ok';
      out.push(s === 'no' ? { key: 'must', state: 'no', why: reasonText('MUST') } : { key: 'must', state: s });
    }
    // 그 밖에 엔진이 판정한 조건(기본으로 켜진 역 거리·지은 해 등) — 리스트 카드 "n개 맞아요"·"왜 n개만 맞나요?"와 같은 조건이라 상세 요약과 어긋나지 않게
    const covered = new Set<string>(['price_margin', 'commute', ...must]);
    for (const c of it.conds) {
      if (covered.has(c.id)) continue;
      const s = condState(c);
      const t = L.cond[c.id];
      if (!s || !t) continue;
      out.push(s === 'no' ? { key: c.id, state: 'no', why: t.no, label: t.name } : { key: c.id, state: s, label: t.name });
    }
    return out;
  }
  if (t.kind === 'master') {
    // 조건을 넣기 전·엔진을 돌리기 전 — 확인된 칸이 있어도 판정을 모름
    const keys: [CmpKey, keyof IntakeFields][] = [['type', 'property_types'], ['area', 'area_m2'], ['budget', 'cash_band'], ['commute', 'commute'], ['must', 'must']];
    for (const [k, f] of keys) if (confirmed(fields, f)) out.push({ key: k, state: 'unknown' });
    return out;
  }
  const codes = new Set<ExcludeCode>(t.item.reasons.map((r) => r.code));
  const no = (key: CmpKey, code: ExcludeCode): CmpRow => ({ key, state: 'no', why: reasonText(code) });
  if (confirmed(fields, 'property_types')) out.push(codes.has('TYPE') ? no('type', 'TYPE') : { key: 'type', state: 'ok' });
  if (confirmed(fields, 'area_m2')) out.push(codes.has('NO_AREA') ? no('area', 'NO_AREA') : { key: 'area', state: 'ok' });
  if (confirmed(fields, 'cash_band')) out.push(codes.has('PRICE') ? no('budget', 'PRICE') : { key: 'budget', state: 'unknown' });
  if (codes.has('REG')) out.push(no('permit', 'REG'));
  if (confirmed(fields, 'commute')) out.push(codes.has('COMMUTE') ? no('commute', 'COMMUTE') : { key: 'commute', state: 'unknown' });
  if (must.length) out.push(codes.has('MUST') ? no('must', 'MUST') : { key: 'must', state: 'unknown' });
  return out;
}

/** 한 줄 요약 숫자(맞는 줄 수 / 줄 수) */
export const summaryCounts = (rows: readonly CmpRow[]): { total: number; ok: number } => ({ total: rows.length, ok: rows.filter((r) => r.state === 'ok').length });

/** 그 단지에 걸린 규칙 상태 — 허가 구역이면 엔진이 남긴 확인 상태(확인 전이면 배지) */
export function permitRuleUnverified(t: DetailTarget): boolean {
  if (t.kind === 'item') return t.item.ruleStatus === 'unverified';
  if (t.kind === 'excluded') return t.item.reasons.some((r) => r.code === 'REG' && r.rule_status === 'unverified');
  return false;
}
