/**
 * A02 새 흐름 조건 프로필 — 저장 모양·돈 구간·형식 정리·이력만(store가 첫 화면 묶음에서 쓰는 부분, 작게 둔다).
 * 나머지(값 쓰기·확인·통근·목적·`/pro` 같은 칸 읽기)는 domain/intakeProfile(이 파일을 다시 내보냄). 순수, 엔진·zod 없음.
 */
import bandsData from '../data/intake/intakeBands.json';
import type { Source } from './conditionSources';

export type IntakeUse = 'live' | 'later' | 'rent';
export type IntakeHomes = 'none' | 'one_sell' | 'one_keep' | 'two_plus';
export type KidsAge = 'infant' | 'elementary' | 'middle_high' | 'adult';
export interface Household {
  kind: 'single' | 'couple' | 'couple_kids' | 'other';
  kids?: number;
  kidsAge?: KidsAge;
}
export type Commute = { hubId: string; minutes: number } | { any: true };
export interface AreaRange {
  min: number;
  max: number | null;
}
export type AssetType = 'apartment' | 'officetel';
export interface RegExclude {
  reason: 'REG';
  regulation: string;
}

export interface IntakeValues {
  use: IntakeUse;
  cash_band: string;
  loan: boolean;
  income_band: string;
  homes: IntakeHomes;
  sell_band: string;
  commute: Commute;
  household: Household;
  /** 'YYYY-MM' 또는 'any'(상관없어요) */
  move_in_by: string;
  property_types: AssetType[];
  area_m2: AreaRange;
  must: string[];
  /** INF-03 허용 + 10분(A04에서 COMMUTE 빠짐 사유) */
  commute_cutoff_min: number;
  /** INF-04 통화 질문 순서 앞쪽(A09) */
  call_question_order: string[];
  /** INF-05 REG 빠짐(A04) */
  reg_exclude: RegExclude;
}
export type IntakeKey = keyof IntakeValues;

/** 질문·가져오기로 받는 칸(화면 순서) */
export const INTAKE_KEYS: readonly IntakeKey[] = ['use', 'cash_band', 'loan', 'income_band', 'homes', 'sell_band', 'commute', 'household', 'move_in_by', 'property_types', 'area_m2', 'must'];
/** 추론만 만드는 칸 */
export const INFERRED_ONLY_KEYS: readonly IntakeKey[] = ['commute_cutoff_min', 'call_question_order', 'reg_exclude'];

export interface IntakeField<K extends IntakeKey = IntakeKey> {
  value: IntakeValues[K];
  source: Source;
  /** 사용자가 맞다고 했는지(내가 고름이면 늘 true). 확인 안 된 값은 새 흐름 하드 필터(A04)에 쓰지 않는다(D278) */
  confirmed: boolean;
  /** 추론 규칙 id(INF-01~05) */
  rule_id?: string;
  /** ISO 시각(바뀐 때) */
  at: string;
  /** 쉬운 근거 한 줄(추론 근거 등) */
  basis?: string;
  /** AI가 남긴 까닭(llm) */
  why?: string;
  /** 붙여넣기 값이 구간 밖·정확한 금액이라 가장 가까운 구간으로 넣음 — 확인 필요 */
  needsCheck?: boolean;
}

export type IntakeFields = { [K in IntakeKey]?: IntakeField<K> };

export interface IntakeProfile {
  fields: IntakeFields;
  updatedAt: string;
  /** 질문 7개 소요 시간(이 기기에만, 서버로 보내지 않음) */
  timing?: { startedAt?: string; finishedAt?: string };
  /** 질문 7개 이어하기(마지막으로 본 질문 번호 1~7) */
  questionStep?: number;
}

export const PROFILE_HISTORY_MAX = 20;

export interface MoneyBand {
  id: string;
  min: number;
  max: number | null;
}
export type BandGroup = 'cash' | 'income' | 'sell';
export const BANDS: Record<BandGroup, readonly MoneyBand[]> = { cash: bandsData.cash.bands, income: bandsData.income.bands, sell: bandsData.sell.bands };
export const BAND_LABEL: Record<BandGroup, string> = { cash: bandsData.cash.label, income: bandsData.income.label, sell: bandsData.sell.label };
/** 상한 없는 구간의 위쪽 끝 계산 폭(억) */
export const OPEN_TOP_WIDTH_EOK: number = bandsData.open_top_width;
const BAND_GROUP_OF: Record<string, BandGroup> = { cash_band: 'cash', income_band: 'income', sell_band: 'sell' };
export const bandGroupOf = (key: IntakeKey): BandGroup | null => BAND_GROUP_OF[key] ?? null;
export const bandById = (g: BandGroup, id: string): MoneyBand | null => BANDS[g].find((b) => b.id === id) ?? null;

const fmtEok = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10));
/** "4~5억" · "10억 이상" · "3천만 원 미만" */
export function bandLabel(b: MoneyBand): string {
  if (b.max === null) return `${fmtEok(b.min)}억 이상`;
  if (b.min === 0) return b.max < 1 ? `${Math.round(b.max * 10)}천만 원 미만` : `${fmtEok(b.max)}억 미만`;
  return `${fmtEok(b.min)}~${fmtEok(b.max)}억`;
}

/** 이력: 바뀔 때마다 이전 프로필을 앞에 넣고 최대 20개(오래된 것부터 버림) */
export function pushProfileHistory(hist: readonly IntakeProfile[], prev: IntakeProfile | null, max = PROFILE_HISTORY_MAX): IntakeProfile[] {
  if (!prev || !Object.keys(prev.fields).length) return [...hist].slice(0, max);
  if (hist[0] && hist[0].updatedAt === prev.updatedAt) return [...hist].slice(0, max);
  return [prev, ...hist].slice(0, max);
}

type Loose = Record<string, unknown>;
const isObj = (x: unknown): x is Loose => !!x && typeof x === 'object' && !Array.isArray(x);
const SOURCES: readonly string[] = ['user', 'said', 'llm', 'derived', 'default'];
const ALL_KEYS: readonly string[] = [...INTAKE_KEYS, ...INFERRED_ONLY_KEYS];

/** 형식이 맞는 칸만 남긴다(돈 칸은 구간 id만 — 숫자·원값은 버림). 틀리면 null */
export function sanitizeIntake(raw: unknown): IntakeProfile | null {
  if (!isObj(raw) || !isObj(raw.fields) || typeof raw.updatedAt !== 'string') return null;
  const fields: Loose = {};
  for (const [k, f] of Object.entries(raw.fields)) {
    if (!ALL_KEYS.includes(k) || !isObj(f) || !SOURCES.includes(f.source as string) || typeof f.at !== 'string' || f.value === undefined || f.value === null) continue;
    const g = bandGroupOf(k as IntakeKey);
    if (g && (typeof f.value !== 'string' || !bandById(g, f.value))) continue;
    fields[k] = { ...f, confirmed: f.confirmed === true };
  }
  const out: IntakeProfile = { fields: fields as IntakeFields, updatedAt: raw.updatedAt };
  if (isObj(raw.timing)) out.timing = { ...(typeof raw.timing.startedAt === 'string' ? { startedAt: raw.timing.startedAt } : {}), ...(typeof raw.timing.finishedAt === 'string' ? { finishedAt: raw.timing.finishedAt } : {}) };
  if (typeof raw.questionStep === 'number' && raw.questionStep >= 1 && raw.questionStep <= 7) out.questionStep = raw.questionStep;
  return out;
}
export function sanitizeProfileHistory(raw: unknown): IntakeProfile[] {
  return Array.isArray(raw) ? raw.map(sanitizeIntake).filter((p): p is IntakeProfile => !!p).slice(0, PROFILE_HISTORY_MAX) : [];
}
