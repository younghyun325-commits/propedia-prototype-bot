/**
 * A02 조건 프로필(새 흐름 — AI 집찾기 비서). 순수(엔진·zod 없음).
 *
 * 칸 대응(docs/pivot/PROFILE_MAP.md):
 *  - 지금 조건 프로필(engine/conditions, store `conditionProfile`)에 이미 있는 칸 = use(listing.use)·property_types(listing.assetTypes)·
 *    area_m2(regions.bands)·must(pref.* '꼭')은 이 파일의 `sharedFieldsFrom`이 그 값을 읽어 보여 준다(`/pro`에서 바꾼 값도 같이 보임).
 *  - 새로 더한 칸 = cash_band·loan·income_band·homes·sell_band·commute·household·move_in_by(+ 추론 값 INF-03~05)은 store `profile`.
 *    `/pro` 패널·링크·MCP(domain/conditionForm)에는 넣지 않았다 — `/pro` 화면·판정을 바꾸지 않으려고(D278).
 *  - 값마다 { value, source(출처 5가지), confirmed, rule_id?, at, basis?, why?, needsCheck? }. 돈은 구간 id만(원값 없음, D276).
 * 저장 모양·돈 구간·형식 정리·이력은 domain/intakeStored(store가 첫 화면 묶음에서 씀 — 작게)에 있고 여기서 다시 내보낸다.
 */
import data from '../data/intake/intakeData.json';
import { canOverwrite, type Source } from './conditionSources';
import type { Purpose } from './purpose';
import {
  BANDS,
  OPEN_TOP_WIDTH_EOK,
  type AreaRange,
  type AssetType,
  type BandGroup,
  type IntakeField,
  type IntakeFields,
  type IntakeHomes,
  type IntakeKey,
  type IntakeProfile,
  type IntakeUse,
  type IntakeValues,
  type MoneyBand,
} from './intakeStored';

export * from './intakeStored';

/** 지금 조건 프로필에 이미 있는 칸(값은 섹션·conditionProfile에서 읽음) */
export const SHARED_KEYS: readonly IntakeKey[] = ['use', 'property_types', 'area_m2', 'must'];
/** 돈 칸(구간 id만, 링크·연결 코드·MCP로 내보내거나 받지 않음 — D276) */
export const MONEY_KEYS: readonly IntakeKey[] = ['cash_band', 'income_band', 'sell_band'];

// ── 구간 ────────────────────────────────────────────────

/** 값(억) 하나가 든 구간(하한 포함·상한 미포함) */
export function bandOfValue(g: BandGroup, eok: number): MoneyBand {
  const list = BANDS[g];
  return list.find((b) => eok >= b.min && (b.max === null || eok < b.max)) ?? (eok < 0 ? list[0]! : list[list.length - 1]!);
}

/** 구간 양 끝(만 원). 상한이 없으면 하한 + OPEN_TOP_WIDTH_EOK */
export function bandEdgesMan(b: MoneyBand): [number, number] {
  const hi = b.max ?? b.min + OPEN_TOP_WIDTH_EOK;
  return [Math.round(b.min * 10_000), Math.round(hi * 10_000)];
}

export interface ParsedMoney {
  band: MoneyBand;
  /** 구간과 꼭 맞지 않아 가장 가까운 구간으로 넣음(정확한 금액·구간 밖·경계가 다름) */
  needsCheck: boolean;
}

/**
 * 붙여넣기 금액 글 → 구간. "4-5" · "4~5" · "4억~5억" · "1-1.2" · "4억 3천" · "4.3" · "4억" · "5천만". 원값은 돌려주지 않는다(구간만, D276).
 * 범위면 정의와 같으면 그 구간, 아니면 가운데 값이 든 구간 + needsCheck. 숫자 하나면 그 값이 든 구간 + needsCheck(정확한 금액).
 */
export function parseMoneyText(g: BandGroup, raw: string): ParsedMoney | null {
  const t = raw.replace(/\s+/g, '').replace(/원/g, '');
  if (!t) return null;
  const one = (s: string): number | null => {
    const m = /^(\d+(?:\.\d+)?)억(?:(\d+(?:\.\d+)?)천(?:만)?)?$/.exec(s) ?? null;
    if (m) return Number(m[1]) + (m[2] ? Number(m[2]) / 10 : 0);
    const k = /^(\d+(?:\.\d+)?)천만?$/.exec(s);
    if (k) return Number(k[1]) / 10;
    const n = /^(\d+(?:\.\d+)?)$/.exec(s);
    return n ? Number(n[1]) : null;
  };
  const parts = t.split(/[-~–〜]/);
  if (parts.length === 2) {
    const a = one(parts[0]!);
    const b = one(parts[1]!);
    if (a === null || b === null) return null;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const exact = BANDS[g].find((x) => x.min === lo && x.max === hi);
    if (exact) return { band: exact, needsCheck: false };
    return { band: bandOfValue(g, (lo + hi) / 2), needsCheck: true };
  }
  if (parts.length === 1) {
    const v = one(parts[0]!.replace(/이상$/, ''));
    if (v === null) return null;
    const top = BANDS[g][BANDS[g].length - 1]!;
    if (/이상$/.test(parts[0]!) && top.min === v) return { band: top, needsCheck: false };
    return { band: bandOfValue(g, v), needsCheck: true };
  }
  return null;
}

// ── 통근·입주 ──────────────────────────────────────────

export interface CommuteHub {
  id: string;
  name: string;
  station: string;
  area: 'in_gu' | 'out_gu';
  lon: number | null;
  lat: number | null;
}
export const COMMUTE_HUBS: readonly CommuteHub[] = data.hubs.list as CommuteHub[];
export const COMMUTE_MINUTES: readonly number[] = data.hubs.minutes;
export const COMMUTE_HUBS_STATUS: string = data.hubs.status;
export const hubById = (id: string) => COMMUTE_HUBS.find((h) => h.id === id) ?? null;
/** 붙여넣기 "강남역"·"강남"·"판교" → 목록 id(목록 밖이면 null — 자유 입력은 받지 않음) */
export function hubFromText(raw: string): CommuteHub | null {
  const t = raw.replace(/\s+/g, '');
  return COMMUTE_HUBS.find((h) => h.name.replace(/\s+/g, '') === t || h.station === t || `${h.station}역` === t || h.id === t) ?? null;
}

export type MoveInChoice = '3m' | '6m' | '1y' | '2y' | 'any';
export const MOVE_IN_CHOICES: readonly MoveInChoice[] = ['3m', '6m', '1y', '2y', 'any'];
const MOVE_IN_MONTHS: Record<Exclude<MoveInChoice, 'any'>, number> = { '3m': 3, '6m': 6, '1y': 12, '2y': 24 };
/** 고른 기간 → 들어가고 싶은 연-월(오늘 + n개월). 'any'면 'any' */
export function moveInFromChoice(c: MoveInChoice, today: string): string {
  if (c === 'any') return 'any';
  const [y, m] = today.split('-').map(Number) as [number, number];
  const idx = y * 12 + (m - 1) + MOVE_IN_MONTHS[c];
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}
/** 오늘부터 그 연-월까지 개월 수(지났으면 0 이하) */
export function monthsUntil(ym: string, today: string): number | null {
  const a = /^(\d{4})-(\d{2})/.exec(ym);
  const b = /^(\d{4})-(\d{2})/.exec(today);
  if (!a || !b) return null;
  return Number(a[1]) * 12 + Number(a[2]) - (Number(b[1]) * 12 + Number(b[2]));
}

// ── 목적 코드(질문 1·4 → P53 목적 4종) ─────────────────────

/**
 * 질문 1(활용)·4(지금 집) → 목적(docs/pivot/PROFILE_MAP.md 3절). 목적은 판정을 바꾸지 않는다(D171) — 활용 방식 기본값만.
 * 세를 줄 것(rent) → 원정 투자자. 집 없음 → 무주택 실수요자. 집이 있고 직접 살거나 나중에 들어감 → 갈아타기. 모르면 unset.
 */
export function purposeFromIntake(use: IntakeUse | null | undefined, homes: IntakeHomes | null | undefined): Purpose {
  if (use === 'rent') return 'remote_investor';
  if (!use || !homes) return 'unset';
  if (homes === 'none') return 'first_home';
  return 'move_up';
}

/** 새 흐름 활용(use) → 지금 활용 방식(listing.use). 나중 입주·임대는 전세를 놓는 것으로 본다(월세는 /pro에서 고름) */
export const LISTING_USE_OF: Record<IntakeUse, 'live' | 'jeonse'> = { live: 'live', later: 'jeonse', rent: 'jeonse' };

// ── 값 쓰기·확인 ─────────────────────────────────────

export const emptyIntake = (now: string): IntakeProfile => ({ fields: {}, updatedAt: now });

export interface SetOpts {
  at: string;
  rule_id?: string;
  basis?: string;
  why?: string;
  needsCheck?: boolean;
  /** 지정하지 않으면 내가 고름(user)만 확인된 것으로 */
  confirmed?: boolean;
}

/** 칸 하나 쓰기. 더 약한 출처는 더 강한 출처 값을 덮지 못한다(domain/conditionSources canOverwrite). 못 쓰면 같은 객체 */
export function setIntakeField<K extends IntakeKey>(p: IntakeProfile, key: K, value: IntakeValues[K] | null, source: Source, o: SetOpts): IntakeProfile {
  const cur = p.fields[key];
  if (cur && !canOverwrite(cur.source, source)) return p;
  const fields: IntakeFields = { ...p.fields };
  if (value === null) delete fields[key];
  else {
    const f: IntakeField<K> = { value, source, confirmed: o.confirmed ?? source === 'user', at: o.at };
    if (o.rule_id) f.rule_id = o.rule_id;
    if (o.basis) f.basis = o.basis;
    if (o.why) f.why = o.why;
    if (o.needsCheck) f.needsCheck = true;
    (fields as Record<string, IntakeField>)[key] = f as IntakeField;
  }
  return { ...p, fields, updatedAt: o.at };
}

/** [맞아요]: 출처는 그대로 두고 확인됨으로(확인 필요 표시도 지움) */
export function confirmIntakeField(p: IntakeProfile, key: IntakeKey, at: string): IntakeProfile {
  const f = p.fields[key];
  if (!f || f.confirmed) return p;
  const next = { ...f, confirmed: true, at } as IntakeField;
  delete next.needsCheck;
  return { ...p, fields: { ...p.fields, [key]: next }, updatedAt: at };
}

/** A02 A-4 확인된 값만(추론·AI 기억·기본값 중 확인 안 된 것은 뺌). 새 흐름 하드 필터(A04)는 이것만 쓴다 */
export function confirmedProfile(fields: IntakeFields): Partial<IntakeValues> {
  const out: Partial<Record<IntakeKey, unknown>> = {};
  for (const [k, f] of Object.entries(fields) as [IntakeKey, IntakeField | undefined][]) if (f && f.confirmed) out[k] = f.value;
  return out as Partial<IntakeValues>;
}

// ── 지금 조건 프로필의 같은 칸 읽기(`/pro`에서 바꾼 값) ───────────

/** conditionProfile 필드 모양(엔진 타입을 가져오지 않으려고 필요한 칸만) */
interface CondFieldLike {
  value: unknown;
  source: Source;
  updatedAt: string;
}

const AREA_OF_BAND: Record<string, AreaRange> = { '10': { min: 0, max: 49.5 }, '20': { min: 49.5, max: 82.5 }, '30': { min: 82.5, max: 115.5 }, '40': { min: 115.5, max: null } };
/** 평형대 목록 → 전용면적 범위(가장 작은 하한~가장 큰 상한) */
export function areaOfBands(bands: readonly string[]): AreaRange | null {
  const rs = bands.map((b) => AREA_OF_BAND[b]).filter((r): r is AreaRange => !!r);
  if (!rs.length) return null;
  return { min: Math.min(...rs.map((r) => r.min)), max: rs.some((r) => r.max === null) ? null : Math.max(...rs.map((r) => r.max!)) };
}
/** 전용면적 범위 → 평형대(범위와 겹치는 것) */
export function bandsOfArea(a: AreaRange): string[] {
  return Object.entries(AREA_OF_BAND)
    .filter(([, r]) => (r.max === null || a.min < r.max) && (a.max === null || a.max > r.min))
    .map(([b]) => b);
}

/**
 * 같은 칸 네 개(use·property_types·area_m2·must)를 지금 조건 프로필 필드에서 만든다.
 * 확인 여부는 출처가 내가 고름이면 true, 그 밖은 false(A02 F — 저장값은 바꾸지 않고 읽을 때만 정함).
 */
export function sharedFieldsFrom(cond: Readonly<Record<string, CondFieldLike | undefined>>): IntakeFields {
  const out: IntakeFields = {};
  const mk = <K extends IntakeKey>(f: CondFieldLike, value: IntakeValues[K]): IntakeField<K> => ({ value, source: f.source, confirmed: f.source === 'user', at: f.updatedAt });
  const use = cond['listing.use'];
  if (use && typeof use.value === 'string' && use.source !== 'default') out.use = mk<'use'>(use, use.value === 'live' ? 'live' : 'rent');
  const types = cond['listing.assetTypes'];
  if (types && Array.isArray(types.value) && types.source !== 'default') out.property_types = mk<'property_types'>(types, types.value.filter((x): x is AssetType => x === 'apartment' || x === 'officetel'));
  // DS5-0(D447, H-78 안 a): 새 흐름은 `regions.bands`만 읽는다 — 옛 `/pro` 표 기준 칸 `regions.band`(평형대 칩)는 읽지 않음
  const bands = cond['regions.bands'];
  const bandVal = bands ? (Array.isArray(bands.value) ? bands.value : typeof bands.value === 'string' ? [bands.value] : []) : [];
  const area = bands && bands.source !== 'default' ? areaOfBands(bandVal as string[]) : null;
  if (bands && area) out.area_m2 = mk<'area_m2'>(bands, area);
  const musts: string[] = [];
  let mustSrc: CondFieldLike | null = null;
  for (const [k, f] of Object.entries(cond)) {
    if (!k.startsWith('pref.') || !f || f.source === 'default') continue;
    const v = f.value as { selected?: boolean; level?: string } | null;
    if (v?.selected && v.level !== 'nice') {
      musts.push(k.slice(5));
      if (!mustSrc || f.updatedAt > mustSrc.updatedAt) mustSrc = f;
    }
  }
  if (mustSrc && musts.length) out.must = mk<'must'>(mustSrc, musts.sort());
  return out;
}

/**
 * 화면에 보일 프로필: 새 흐름 값 + 같은 칸은 지금 조건 프로필 값이 더 새롭거나(사용자가 `/pro`에서 바꿈) 새 흐름에 없을 때 그 값.
 */
export function mergeIntakeView(intake: IntakeProfile | null, shared: IntakeFields): IntakeFields {
  const out: IntakeFields = { ...(intake?.fields ?? {}) };
  for (const k of SHARED_KEYS) {
    const s = shared[k];
    const mine = out[k];
    if (!s) continue;
    // A02-2 새 흐름이 `/pro`에 같은 값을 써 둔 경우(나중 입주 ↔ 전세, 59㎡ ↔ 20평대 이상)는 새 흐름 값이 더 자세하다 — 그대로 둔다
    if (mine && sameSharedValue(k, mine.value, s.value)) {
      if (!mine.confirmed && s.confirmed) (out as Record<string, IntakeField>)[k] = { ...mine, confirmed: true } as IntakeField;
      continue;
    }
    if (!mine || (s.at > mine.at && canOverwrite(mine.source, s.source))) (out as Record<string, IntakeField>)[k] = s as IntakeField;
  }
  return out;
}

const sortedJson = (v: unknown) => JSON.stringify(Array.isArray(v) ? [...v].sort() : v);
/** 새 흐름 값과 `/pro` 값이 `/pro` 칸으로는 같은가(`/pro`에 쓸 때 같은 값이 되는가) */
export function sameSharedValue(k: IntakeKey, mine: unknown, shared: unknown): boolean {
  if (k === 'use') return LISTING_USE_OF[mine as IntakeUse] === LISTING_USE_OF[shared as IntakeUse];
  if (k === 'area_m2') return sortedJson(bandsOfArea(mine as AreaRange)) === sortedJson(bandsOfArea(shared as AreaRange));
  return sortedJson(mine) === sortedJson(shared);
}
