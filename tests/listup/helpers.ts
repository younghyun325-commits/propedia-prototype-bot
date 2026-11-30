/** A04 리스트업 테스트 도우미(가짜 마스터 줄·프로필·자료). */
import path from 'node:path';
import fs from 'node:fs';
import type { ComplexMasterFile, MasterRow, MasterSummary } from '../../src/data/complexMaster';
import type { RegulationsFile } from '../../src/data/regulations';
import type { HubFile } from '../../src/engine/facts/commute';
import type { IntakeField, IntakeFields, IntakeKey, IntakeValues } from '../../src/domain/intakeStored';
import { buildContext, type ListupContext } from '../../src/engine/listup/context';
import { hardFilter, mustUnknownOf, pricePlan } from '../../src/engine/listup/hardFilter';
import { softJudge } from '../../src/engine/listup/softJudge';
import type { ListupConditions, ListupData, ListupMoney, ListupOpts, ListupProfile } from '../../src/engine/listup/types';

export const ROOT = path.resolve(__dirname, '..', '..');
export const TODAY = '2026-12-01';
export const CONDITIONS = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'listup', 'listupConditions.json'), 'utf8')) as ListupConditions;
export const REGULATIONS = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'regulations.json'), 'utf8')) as RegulationsFile;

const summary = (s: Partial<MasterSummary> = {}): MasterSummary => ({
  est: null,
  station: null,
  academy_r1km: null,
  school: null,
  redevelopment: null,
  regulation_ids: [],
  pub_price: false,
  fee_per_m2: null,
  fee_ltrf_rate: null,
  fee_as_of: null,
  pubprice_year: null,
  pubprice_median_main: null,
  ...s,
});

export function row(id: string, extra: Partial<Omit<MasterRow, 'summary'>> & { summary?: Partial<MasterSummary> } = {}): MasterRow {
  const { summary: s, ...rest } = extra;
  return {
    cx_id: id,
    url_id: id.replace(':', '-'),
    type: 'apt',
    name: id,
    aliases: [],
    bjd_code: '1168010600',
    dong_name: '대치동',
    jibun: '1',
    pnu_list: [],
    kapt_code: null,
    households: null,
    approved_ym: null,
    approved_date: null,
    approved_year: null,
    dong_count: null,
    parking: null,
    center: null,
    area_types_m2: null,
    trade_keys: { apt_seqs: [], bjd_jibun: [] },
    area_source: null,
    ...rest,
    summary: summary(s),
  };
}

export function masterOf(rows: MasterRow[]): ComplexMasterFile {
  return {
    version: 1,
    note: '',
    built_at: TODAY,
    data_as_of: { buildings: '2026-11-09', estimates: '2026-10', transit: '2026-11-11' },
    counts: { apt: rows.length, officetel: 0, retired: 0 },
    est_grade_cap: { officetel: 'B' },
    complexes: rows,
  };
}

export const hub = (hubId: string, status: HubFile['status'], minutes: Record<string, number> = {}): HubFile => ({
  hub_id: hubId,
  hub_name: hubId,
  status,
  computed_on: status === 'ok' ? '2026-12-01' : null,
  source: 'test',
  basis: 'test',
  minutes,
  transfers: {},
});

export function dataOf(rows: MasterRow[], extra: Partial<ListupData> = {}): ListupData {
  return { master: masterOf(rows), conditions: CONDITIONS, commute: {}, regulations: REGULATIONS, ...extra };
}

/** 칸 하나(기본 확인됨 — 내가 고름) */
export const f = <K extends IntakeKey>(value: IntakeValues[K], confirmed = true): IntakeField<K> => ({ value, source: confirmed ? 'user' : 'derived', confirmed, at: '2026-12-01T00:00:00Z' });

export const money = (lowMan: number, highMan: number, extra: Partial<ListupMoney> = {}): ListupMoney => ({ lowMan, highMan, ownMoneyMan: lowMan, loan: false, unverified: true, ...extra });

export const profileOf = (fields: IntakeFields, m: ListupMoney | null = null): ListupProfile => ({ fields, money: m });

/** 단지 하나를 엔진 단계대로(가격 계획 → 소프트 → 하드) */
export function evalCx(cx: MasterRow, p: ListupProfile, data: ListupData = dataOf([cx]), opts: ListupOpts = {}) {
  const ctx: ListupContext = buildContext(p, data, { today: TODAY, ...opts });
  const plan = pricePlan(cx, ctx);
  const soft = softJudge(cx, ctx, plan);
  const reasons = hardFilter(cx, ctx, plan, soft.conds);
  return { ctx, plan, soft, reasons, codes: reasons.map((r) => r.code), mustUnknown: mustUnknownOf(ctx, soft.conds) };
}

export const est = (p50: number, low: number, high: number, grade: 'A' | 'B' | 'C' | null = 'A') => ({ p50, low, high, grade });
