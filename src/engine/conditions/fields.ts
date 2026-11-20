/**
 * P31 조건 필드 정의. 키는 지금 store 키 그대로(새로 생긴 값만 새 키). 순수 함수 — 섹션 값을 읽고 쓰는 방법만 둔다.
 *
 * - raw(s): store에 실제로 저장된 값(없으면 undefined). v8 기본값과 비교해 옮길 때 출처를 정한다.
 * - effective(s): 계산이 실제로 쓰는 값(비어 있으면 자동값: 평형대는 S06 고른 단지 → 30평대, 보유 자산은 세부의 합 등).
 * - write(s, v): 값을 섹션에 쓴 새 섹션(바뀐 섹션만 새 객체). null이면 저장값을 지워 자동값으로 돌아간다.
 *
 * sensitive(돈) 필드는 AI·링크로 받지 않고 serializeForShare가 늘 뺀다.
 */
import { z } from 'zod';
import type { AnalysisSections } from '../../store/analysis';
import { AREA_BANDS, OFFICETEL_BANDS, type AreaBand, type OfficetelBand } from '../areaBand';
import { PREFERENCES } from '../../config/preferences';
import { EDU_ITEMS, isEduKey, type EduKey } from '../../config/education';
import type { FieldKind } from './types';

export type Sections = AnalysisSections;

export type PrefLevel = 'must' | 'nice';
export interface PrefValue {
  selected: boolean;
  level: PrefLevel;
}

/** 입주·매입 시기(참고). 계산에는 쓰지 않는다 */
export const MOVE_IN_OPTIONS = [
  { value: 'within_3m', label: '3개월 안' },
  { value: 'within_6m', label: '6개월 안' },
  { value: 'within_1y', label: '1년 안' },
  { value: 'after_1y', label: '1년 뒤' },
] as const;
export type MoveIn = (typeof MOVE_IN_OPTIONS)[number]['value'];

export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  allowAi: boolean;
  allowLink: boolean;
  sensitive: boolean;
  /** 값 형식(null 허용) */
  schema: z.ZodType;
  /** store 실제 저장값(없으면 undefined) */
  raw: (s: Sections) => unknown;
  /** v8 기본값(emptySections 값). raw가 이것과 같으면 'default'로 옮긴다 */
  v8Default: unknown;
  /** 계산이 쓰는 값(자동값 포함) */
  effective: (s: Sections) => unknown;
  write: (s: Sections, v: unknown) => Sections;
  /** 이 값이 바뀌면 다시 계산할 필드 */
  derivedFrom?: string[];
}

const man = z.number().finite().min(0).max(10_000_000).nullable();
const bjd = z.string().regex(/^\d{10}$/);

const patch = <K extends keyof Sections>(s: Sections, k: K, p: Partial<Sections[K]>): Sections => ({
  ...s,
  [k]: { ...(s[k] as object), ...p },
});
const drop = <K extends keyof Sections>(s: Sections, k: K, keys: string[]): Sections => {
  const o = { ...(s[k] as Record<string, unknown>) };
  for (const x of keys) delete o[x];
  return { ...s, [k]: o };
};
const uniqSorted = <T extends string>(v: readonly T[], order: readonly T[]): T[] =>
  order.filter((x) => v.includes(x));

/** 평형대 자동값: S06에서 고른 아파트 단지 평형대 → 30평대(lib/regionsModel regionBand와 같음) */
export const DEFAULT_APT_BAND: AreaBand = '30';
export const DEFAULT_OFFI_BAND: OfficetelBand = 'O2';
export function s06AptBand(s: Sections): AreaBand | null {
  const sel = s.mortgage?.selectedComplex;
  return sel && sel.assetType !== 'officetel' && (AREA_BANDS as readonly string[]).includes(sel.band)
    ? (sel.band as AreaBand)
    : null;
}
export function s06OffiBand(s: Sections): OfficetelBand | null {
  const sel = s.mortgage?.selectedComplex;
  return sel?.assetType === 'officetel' && (OFFICETEL_BANDS as readonly string[]).includes(sel.band)
    ? (sel.band as OfficetelBand)
    : null;
}

/** 지금 계산이 쓰는 아파트 평형대 목록(작은 것부터). S12 표 기준(하나)은 regions.band(lib/regionsModel regionBand) */
export function aptBandsOf(s: Sections): AreaBand[] {
  const r = s.regions ?? {};
  if (Array.isArray(r.bands) && r.bands.length) return uniqSorted(r.bands, AREA_BANDS);
  return [r.band ?? s06AptBand(s) ?? DEFAULT_APT_BAND];
}
export function offiBandsOf(s: Sections): OfficetelBand[] {
  const r = s.regions ?? {};
  if (Array.isArray(r.officetelBands) && r.officetelBands.length) return uniqSorted(r.officetelBands, OFFICETEL_BANDS);
  return [r.officetelBand ?? s06OffiBand(s) ?? DEFAULT_OFFI_BAND];
}

/** 보유 자산(합계): 세부(현금·처분 자산·돌려받을 보증금)가 하나라도 있으면 세부의 합, 없으면 합계 입력값 */
export function assetDetailSum(s: Sections): number | null {
  const f = s.funding ?? {};
  const parts = [f.cashMan, f.disposableAssetsMan, f.returningDepositMan];
  if (parts.every((x) => x === undefined || x === null)) return null;
  return parts.reduce<number>((a, x) => a + (x ?? 0), 0);
}
/** 계산에 쓰는 보유 자산(합계). 합계 입력값이 있으면 그 값이 먼저(질문 3개·칩), 없으면 세부의 합 */
export function assetsTotalOf(s: Pick<Sections, 'funding'>): number | null {
  const f = s.funding ?? {};
  if (f.totalAssetsMan !== undefined && f.totalAssetsMan !== null) return f.totalAssetsMan;
  return assetDetailSum(s as Sections);
}

const eduKeys = new Set<string>(EDU_ITEMS.map((i) => i.key));
function prefRead(s: Sections, id: string): PrefValue {
  const selected = eduKeys.has(id)
    ? (s.preferences?.education ?? []).some((e) => e.key === id)
    : (s.conditions?.preferences ?? []).includes(id);
  const level: PrefLevel = s.preferences?.levels?.[id] === 'nice' ? 'nice' : 'must';
  return { selected, level };
}
function prefWrite(s: Sections, id: string, v: PrefValue | null): Sections {
  const val: PrefValue = v ?? { selected: false, level: 'must' };
  let out = s;
  if (isEduKey(id)) {
    const cur = out.preferences?.education ?? [];
    const has = cur.some((e) => e.key === id);
    const def = EDU_ITEMS.find((i) => i.key === id)!;
    const next = val.selected
      ? has
        ? cur
        : [...cur, { key: id as EduKey, threshold: def.defaultThreshold }]
      : cur.filter((e) => e.key !== id);
    if (next !== cur) out = patch(out, 'preferences', { education: next });
  } else {
    const cur = out.conditions?.preferences ?? [];
    const has = cur.includes(id);
    if (val.selected && !has) out = patch(out, 'conditions', { preferences: [...cur, id] });
    if (!val.selected && has) out = patch(out, 'conditions', { preferences: cur.filter((x) => x !== id) });
  }
  const levels = { ...(out.preferences?.levels ?? {}) };
  if (val.level === 'nice' && val.selected) levels[id] = 'nice';
  else delete levels[id];
  const hadLevels = out.preferences?.levels !== undefined;
  if (Object.keys(levels).length) out = patch(out, 'preferences', { levels });
  else if (hadLevels) out = drop(out, 'preferences', ['levels']);
  return out;
}

const simple = <K extends keyof Sections>(
  sec: K,
  field: string,
  o: Omit<FieldDef, 'key' | 'raw' | 'effective' | 'write' | 'v8Default'> & { v8Default?: unknown },
): FieldDef => ({
  key: `${String(sec)}.${field}`,
  v8Default: o.v8Default,
  raw: (s) => (s[sec] as Record<string, unknown> | undefined)?.[field],
  effective: (s) => (s[sec] as Record<string, unknown> | undefined)?.[field] ?? null,
  write: (s, v) =>
    v === null || v === undefined ? drop(s, sec, [field]) : patch(s, sec, { [field]: v } as Partial<Sections[K]>),
  ...o,
});

const SCORE = z.enum(['900+', '800-899', '700-799', '<700']).nullable();

export const PREF_FIELD_PREFIX = 'pref.';
export const prefKey = (id: string) => `${PREF_FIELD_PREFIX}${id}`;
export const isPrefKey = (k: string) => k.startsWith(PREF_FIELD_PREFIX);

export const FIELD_DEFS: readonly FieldDef[] = [
  {
    key: 'listing.use',
    label: '활용 방식',
    kind: 'required',
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.enum(['live', 'jeonse', 'wolse']).nullable(),
    v8Default: 'live',
    raw: (s) => s.listing?.use,
    effective: (s) => s.listing?.use ?? 'live',
    write: (s, v) => patch(s, 'listing', { use: (v ?? 'live') as 'live' }),
  },
  {
    key: 'listing.assetTypes',
    label: '집 종류',
    kind: 'required',
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.array(z.enum(['apartment', 'officetel'])).min(1).nullable(),
    v8Default: ['apartment'],
    raw: (s) => s.listing?.assetTypes,
    effective: (s) => {
      const t = s.listing?.assetTypes ?? [];
      const out = (['apartment', 'officetel'] as const).filter((x) => t.includes(x));
      return out.length ? out : ['apartment'];
    },
    write: (s, v) =>
      patch(s, 'listing', {
        assetTypes: uniqSorted((v as ('apartment' | 'officetel')[] | null) ?? ['apartment'], [
          'apartment',
          'officetel',
        ]),
      }),
  },
  {
    key: 'regions.band',
    label: '평형대',
    kind: 'required',
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.array(z.enum(AREA_BANDS)).min(1).nullable(),
    v8Default: undefined,
    raw: (s) => (s.regions?.bands?.length ? s.regions.bands : s.regions?.band ? [s.regions.band] : undefined),
    effective: (s) => aptBandsOf(s),
    write: (s, v) => {
      const list = v ? uniqSorted(v as AreaBand[], AREA_BANDS) : [];
      if (!list.length) return drop(s, 'regions', ['band', 'bands']);
      const keep = s.regions?.band && list.includes(s.regions.band) ? s.regions.band : list[0]!;
      const out = patch(s, 'regions', { band: keep });
      return list.length > 1 ? patch(out, 'regions', { bands: list }) : drop(out, 'regions', ['bands']);
    },
  },
  {
    key: 'regions.officetelBand',
    label: '면적 구간(오피스텔)',
    kind: 'required',
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.array(z.enum(OFFICETEL_BANDS)).min(1).nullable(),
    v8Default: undefined,
    raw: (s) =>
      s.regions?.officetelBands?.length
        ? s.regions.officetelBands
        : s.regions?.officetelBand
          ? [s.regions.officetelBand]
          : undefined,
    effective: (s) => offiBandsOf(s),
    write: (s, v) => {
      const list = v ? uniqSorted(v as OfficetelBand[], OFFICETEL_BANDS) : [];
      if (!list.length) return drop(s, 'regions', ['officetelBand', 'officetelBands']);
      const keep =
        s.regions?.officetelBand && list.includes(s.regions.officetelBand) ? s.regions.officetelBand : list[0]!;
      const out = patch(s, 'regions', { officetelBand: keep });
      return list.length > 1
        ? patch(out, 'regions', { officetelBands: list })
        : drop(out, 'regions', ['officetelBands']);
    },
  },
  {
    key: 'conditions.dongs',
    label: '관심 동',
    kind: 'required',
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.array(bjd).nullable(),
    v8Default: undefined,
    raw: (s) => (s.conditions?.dongs?.length ? s.conditions.dongs : undefined),
    effective: (s) => (s.conditions?.dongs?.length ? [...s.conditions.dongs].sort() : null),
    write: (s, v) =>
      v && (v as string[]).length
        ? patch(s, 'conditions', { dongs: [...new Set(v as string[])].sort() })
        : drop(s, 'conditions', ['dongs']),
  },
  ...PREFERENCES.map(
    (p): FieldDef => ({
      key: prefKey(p.id),
      label: p.label,
      kind: 'preference',
      allowAi: true,
      allowLink: true,
      sensitive: false,
      schema: z.object({ selected: z.boolean(), level: z.enum(['must', 'nice']) }).nullable(),
      v8Default: { selected: false, level: 'must' },
      raw: (s) => prefRead(s, p.id),
      effective: (s) => prefRead(s, p.id),
      write: (s, v) => prefWrite(s, p.id, v as PrefValue | null),
    }),
  ),
  simple('conditions', 'moveIn', {
    label: '입주 시기',
    kind: 'reference',
    allowAi: true,
    allowLink: true,
    sensitive: false,
    schema: z.enum(MOVE_IN_OPTIONS.map((o) => o.value) as [MoveIn, ...MoveIn[]]).nullable(),
  }),
  {
    key: 'funding.totalAssetsMan',
    label: '보유 자산(합계)',
    kind: 'money',
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: man,
    v8Default: undefined,
    raw: (s) => s.funding?.totalAssetsMan ?? undefined,
    effective: (s) => assetsTotalOf(s),
    write: (s, v) =>
      v === null || v === undefined
        ? drop(s, 'funding', ['totalAssetsMan'])
        : patch(s, 'funding', { totalAssetsMan: v as number }),
    derivedFrom: ['funding.cashMan', 'funding.disposableAssetsMan', 'funding.returningDepositMan'],
  },
  ...(['cashMan', 'disposableAssetsMan', 'returningDepositMan'] as const).map((f) =>
    simple('funding', f, {
      label: { cashMan: '보유 현금·예금', disposableAssetsMan: '처분할 자산', returningDepositMan: '돌려받을 보증금' }[f],
      kind: 'money',
      allowAi: false,
      allowLink: false,
      sensitive: true,
      schema: man,
    }),
  ),
  simple('funding', 'loanChoice', {
    label: '대출',
    kind: 'money',
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: z.enum(['use', 'none']).nullable(),
  }),
  simple('funding', 'loanTypes', {
    label: '대출 종류',
    kind: 'money',
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: z.array(z.enum(['mortgage', 'credit', 'unknown'])).nullable(),
  }),
  ...(['annualIncomeMan', 'existingMortgageMan', 'existingCreditLimitMan', 'existingOtherMan'] as const).map((f) =>
    simple('loanCommon', f, {
      label: {
        annualIncomeMan: '연소득',
        existingMortgageMan: '기존 주택담보대출',
        existingCreditLimitMan: '기존 신용대출 한도',
        existingOtherMan: '기타 대출',
      }[f],
      kind: 'money',
      allowAi: false,
      allowLink: false,
      sensitive: true,
      schema: man,
    }),
  ),
  simple('loanCommon', 'creditScoreBand', {
    label: '신용점수 구간',
    kind: 'money',
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: SCORE,
  }),
  {
    key: 'price.limit',
    label: '가격 기준',
    kind: 'computed',
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: man,
    v8Default: undefined,
    raw: (s) => s.regions?.limitOverrideMan ?? undefined,
    // 자료로 계산한 값은 deriveProfile이 채운다. 섹션에는 고정했을 때만 남는다
    effective: (s) => s.regions?.limitOverrideMan ?? null,
    write: (s, v) =>
      v === null || v === undefined
        ? drop(s, 'regions', ['limitOverrideMan'])
        : patch(s, 'regions', { limitOverrideMan: v as number }),
    derivedFrom: ['funding.totalAssetsMan', 'listing.use', 'funding.loanChoice', 'loanCommon.annualIncomeMan'],
  },
  {
    key: 'funding.chosen',
    label: '검토 가격',
    kind: 'choice',
    allowAi: false,
    allowLink: false,
    sensitive: true,
    schema: man,
    v8Default: undefined,
    raw: (s) => s.funding?.chosen?.price ?? undefined,
    effective: (s) => s.funding?.chosen?.price ?? null,
    // 검토 가격은 S09 도우미 표에서만 고른다. 여기서는 지우기(자동값으로 되돌리기)만
    write: (s, v) => (v === null || v === undefined ? patch(s, 'funding', { chosen: null }) : s),
  },
];

const BY_KEY = new Map(FIELD_DEFS.map((d) => [d.key, d]));
export function fieldDef(key: string): FieldDef | undefined {
  return BY_KEY.get(key);
}
export const FIELD_KEYS: readonly string[] = FIELD_DEFS.map((d) => d.key);

/** key가 바뀌면 다시 계산할 필드(derivedFrom 역방향) */
export function dependentsOf(key: string): string[] {
  return FIELD_DEFS.filter((d) => d.derivedFrom?.includes(key)).map((d) => d.key);
}

/** 값 비교(배열·객체 포함, 순서 의존) */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined || a === null || b === null) return (a ?? null) === (b ?? null);
  return JSON.stringify(a) === JSON.stringify(b);
}
