/**
 * A04 리스트업 실행 한 번의 준비물(단지마다 다시 만들지 않음). 순수 — 파일·네트워크·시계 없음.
 * 기존 판정 함수(P47 judgeStation·judgeNewBuild, P30·P32 regulationOfFor, P55 judgeTypeLens)에 마스터 값을 넣는 어댑터를 여기서 만든다 —
 * 같은 단지를 /pro와 새 리스트가 다르게 판정하지 않게(tests/listup/fit-agreement).
 */
import type { ComplexStationFile } from '../../data/station';
import type { MasterRow } from '../../data/complexMaster';
import { regulationById } from '../../data/regulations';
import { regulationOfFor } from '../../domain/regulationOf';
import { emptySections } from '../../store/sections';
import type { PrefJudgeData } from '../preferenceJudge';
import type { FitData } from '../fit';
import type { AreaRange, AssetType, Commute, IntakeUse } from '../../domain/intakeStored';
import type { IgnoreReason, ListupCondId, ListupConditionDef, ListupData, ListupMoney, ListupOpts, ListupProfile } from './types';

/** /pro 선호·유형 칩 id → 리스트업 조건 id(같은 뜻인 것만). 나머지 칩은 필수 조건으로 쓰지 않고 ignoredProfile(no_condition) */
export const MUST_CHIP_TO_COND: Readonly<Record<string, ListupCondId>> = {
  station_near: 'station_near',
  large_complex: 'large_complex',
  semi_new_10y: 'newish',
  academy: 'academy',
  outside_land_permit: 'outside_land_permit',
  in_redevelopment: 'redevelopment',
};

export interface ListupContext {
  today: string;
  data: ListupData;
  defs: ReadonlyMap<ListupCondId, ListupConditionDef>;
  /** 이번에 판정할 조건(기본 판정 + 켠 조건 + 필수 조건, 통근은 프로필 값이 있을 때만) */
  active: ReadonlySet<ListupCondId>;
  money: ListupMoney | null;
  use: IntakeUse | null;
  types: readonly AssetType[] | null;
  area: AreaRange | null;
  commute: { hubId: string; minutes: number } | null;
  must: readonly ListupCondId[];
  station: ComplexStationFile;
  buildings: NonNullable<PrefJudgeData['buildings']>;
  /** 활용 방식 그대로의 규제 입력(토지거래허가 상태는 활용 방식과 무관) */
  regulationOf: FitData['regulationOf'];
  /** 나중 입주·임대(전세를 놓는 것으로 봄 — LISTING_USE_OF)일 때 규제 입력 */
  regulationRental: FitData['regulationOf'];
  landPermitVerified: boolean | null;
  /** 프로필 칸 처리 기록(run이 결과에 옮김) */
  used: { field: string; value: unknown }[];
  ignored: { field: string; reason: IgnoreReason }[];
}

export const assetTypeOf = (cx: Pick<MasterRow, 'type'>): AssetType => (cx.type === 'apt' ? 'apartment' : 'officetel');

/** 확인된 프로필 칸만 읽는다(D277). 비었거나 확인 안 된 칸은 기록만 남기고 쓰지 않는다 */
function readProfile(p: ListupProfile, used: ListupContext['used'], ignored: ListupContext['ignored']) {
  const f = p.fields;
  const take = <T>(key: keyof typeof f): T | null => {
    const x = f[key];
    if (!x) {
      ignored.push({ field: key, reason: 'empty' });
      return null;
    }
    if (!x.confirmed) {
      ignored.push({ field: key, reason: 'unconfirmed' });
      return null;
    }
    used.push({ field: key, value: x.value });
    return x.value as T;
  };
  const use = take<IntakeUse>('use');
  const typesRaw = take<AssetType[]>('property_types');
  const area = take<AreaRange>('area_m2');
  const commuteRaw = take<Commute>('commute');
  const mustRaw = take<string[]>('must') ?? [];
  // 돈 칸: 최대 매입가 구간을 만든 칸(확인된 것만 lib/listupMoney가 씀) — 기록만
  for (const k of ['cash_band', 'loan', 'income_band', 'homes', 'sell_band'] as const) {
    const x = f[k];
    if (!x) {
      if (k === 'cash_band') ignored.push({ field: k, reason: 'empty' });
      continue;
    }
    if (!x.confirmed) ignored.push({ field: k, reason: 'unconfirmed' });
    else used.push({ field: k, value: x.value });
  }
  const must: ListupCondId[] = [];
  for (const chip of mustRaw) {
    const c = MUST_CHIP_TO_COND[chip];
    if (c) must.push(c);
    else ignored.push({ field: `must.${chip}`, reason: 'no_condition' });
  }
  const types = typesRaw && typesRaw.length ? typesRaw : null;
  const commute = commuteRaw && 'hubId' in commuteRaw ? { hubId: commuteRaw.hubId, minutes: commuteRaw.minutes } : null;
  return { use, types, area, commute, must };
}

export function buildContext(profile: ListupProfile, data: ListupData, opts: ListupOpts = {}): ListupContext {
  const today = opts.today ?? data.master.built_at;
  const used: ListupContext['used'] = [];
  const ignored: ListupContext['ignored'] = [];
  const pv = readProfile(profile, used, ignored);
  const defs = new Map(data.conditions.conditions.map((c) => [c.id, c]));
  const active = new Set<ListupCondId>();
  for (const c of data.conditions.conditions) if (c.default_on) active.add(c.id);
  for (const id of opts.enable ?? []) active.add(id);
  for (const id of pv.must) active.add(id);
  if (!pv.commute) active.delete('commute');

  const live = data.master.complexes.filter((r) => !r.retired);
  const station = {
    basis: 'straight_line',
    point: 'station_center',
    source: { file: 'complex-master.json', title: '지하철역 직선거리(단지 마스터 — complex-transit.json)', dataset_id: null, as_of: data.master.data_as_of.transit ?? '', license: null },
    outside_gu_stations: true,
    station_count: 0,
    complexes: Object.fromEntries(
      live.filter((r) => r.summary.station).map((r) => [r.cx_id, { station_id: r.summary.station!.name, name: r.summary.station!.name, line: '', m: r.summary.station!.dist_m }]),
    ),
  } as ComplexStationFile;
  const buildings: ListupContext['buildings'] = {
    asOf: data.master.data_as_of.buildings ?? '',
    title: '건물 사용승인일(단지 마스터 — complex-buildings.json)',
    byId: new Map(live.map((r) => [r.cx_id, { approvedDate: r.approved_date, approvedYear: r.approved_year }])),
  };
  // 아파트 단지 목록(대표 PNU가 있는 단지) — countData와 같은 규칙(P30 landPermit ②)
  const aptPnu = new Set(live.filter((r) => r.type === 'apt' && r.jibun !== null).map((r) => r.cx_id));
  const sectionsFor = (use: 'live' | 'jeonse') => {
    const s = emptySections();
    return { ...s, listing: { ...s.listing, use } };
  };
  const liveUse = pv.use === 'live' || pv.use === null ? 'live' : 'jeonse';
  const reg = regulationById(data.regulations, 'land-permit-seoul-apt');
  return {
    today,
    data,
    defs,
    active,
    money: profile.money,
    use: pv.use,
    types: pv.types,
    area: pv.area,
    commute: pv.commute,
    must: pv.must,
    station,
    buildings,
    regulationOf: regulationOfFor({ sections: sectionsFor(liveUse), regulations: data.regulations, aptPnu, today }),
    regulationRental: regulationOfFor({ sections: sectionsFor('jeonse'), regulations: data.regulations, aptPnu, today }),
    landPermitVerified: reg ? reg.verified : null,
    used,
    ignored,
  };
}
