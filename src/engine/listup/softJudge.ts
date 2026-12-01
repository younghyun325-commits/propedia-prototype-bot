/**
 * A04 E 소프트 판정 — 조건마다 충족(met) · 미충족(unmet) · 확인 불가(unknown) · 기준 미정(no_threshold) + 근거 사실 id.
 *  - 마스터 요약 칸만 읽는다(단지별 사실 파일 900여 개를 열지 않음).
 *  - value는 사실 값 그대로(반올림·단위 변환은 화면 몫). 경계값은 이상/이하(같으면 충족).
 *  - 기존 판정 함수가 있는 조건은 그 함수를 부른다: 역 가까움 judgeStation · 새 아파트 judgeNewBuild(P47) · 토지거래허가구역 밖 judgeTypeLens(P55).
 *    대단지는 기존 judgeLargeComplex가 기준값을 받지 않아 같은 규칙(세대수 ≥ 기준)으로 셈 — 기준값이 칩 값과 같은지는 테스트가 본다.
 *  - 통근은 commuteFact(목적지별 파일)만. 자료가 없으면 확인 불가(D295) — 직선거리로 대신하지 않는다.
 */
import type { MasterRow } from '../../data/complexMaster';
import { judgeNewBuild, judgeStation, type PrefJudgeResult } from '../preferenceJudge';
import { judgeTypeLens } from '../typeLens';
import { commuteFact } from '../facts/commute';
import { TRANSIT_MAX_M } from '../../config/station';
import { assetTypeOf, type ListupContext } from './context';
import type { PricePlan } from './hardFilter';
import { priceValue } from './priceBasis';
import type { CondResult, ListupCondId, PriceBasis } from './types';

const ofJudge = (r: PrefJudgeResult): CondResult['state'] => (r === 'pass' ? 'met' : r === 'fail' ? 'unmet' : 'unknown');
const cmp = (v: number | null | undefined, t: number, test: 'lte' | 'gte'): CondResult['state'] =>
  typeof v !== 'number' ? 'unknown' : (test === 'lte' ? v <= t : v >= t) ? 'met' : 'unmet';

/** 가격 조건이 고른 평형대와 그 판정 재료(정렬 보조 기준 '가격 여유'도 씀) */
export interface PriceChoice {
  area: string | null;
  basis: PriceBasis | null;
  /** 최대 매입가 구간 하한 − 가격 기준 값(만 원). 모르면 null */
  margin: number | null;
  overlap: boolean;
}

/** fitAreas 중 가장 여유 있는 평형대(범위가 상한에 걸치지 않는 쪽 먼저, 그다음 여유 큰 쪽, 같으면 평형대 순) */
export function choosePrice(plan: PricePlan, ctx: ListupContext): PriceChoice {
  const m = ctx.money;
  const rows = plan.fitAreas.map((a) => {
    const b = plan.bases.get(a)!;
    const v = priceValue(b);
    const overlap = !!m && b.kind === 'estimate' && b.low80 <= m.highMan && m.highMan < b.high80;
    return { a, b, v, overlap, margin: m && v !== null ? m.lowMan - v : null };
  });
  const known = rows.filter((r) => r.margin !== null);
  if (!known.length) {
    const first = rows[0];
    return { area: first?.a ?? null, basis: first?.b ?? null, margin: null, overlap: false };
  }
  known.sort((x, y) => Number(x.overlap) - Number(y.overlap) || y.margin! - x.margin!);
  const best = known[0]!;
  return { area: best.a, basis: best.b, margin: best.margin, overlap: best.overlap };
}

export function softJudge(cx: MasterRow, ctx: ListupContext, plan: PricePlan): { conds: CondResult[]; price: PriceChoice } {
  const price = choosePrice(plan, ctx);
  const out: CondResult[] = [];
  const s = cx.summary;
  const at = assetTypeOf(cx);
  for (const def of ctx.data.conditions.conditions) {
    const id: ListupCondId = def.id;
    if (!ctx.active.has(id)) continue;
    const t = def.threshold;
    const base = { id, unit: def.unit };
    const needsThreshold = def.threshold_from === 'yaml';
    if (needsThreshold && t === null) {
      out.push({ ...base, state: 'no_threshold', threshold: null, fact_ids: [def.fact] });
      continue;
    }
    switch (id) {
      case 'price_margin': {
        const fid = price.basis ? (price.basis.kind === 'estimate' ? [`price.est.${price.area}.range80`] : price.basis.kind === 'trades' ? [`trade.${price.area}.sales_36m`] : []) : [];
        // A05-0: 아는 평형은 모두 구간 상한 초과 + 남은 평형은 가격 자료 없음 → 미충족(가장 싼 아는 평형 값)
        if (ctx.money && plan.group === 'unknown_only' && plan.knownOver.length) {
          const known = plan.knownOver.map((a) => ({ a, b: plan.bases.get(a)!, v: priceValue(plan.bases.get(a)!) })).sort((x, y) => (x.v ?? 0) - (y.v ?? 0))[0]!;
          out.push({
            ...base,
            state: 'unmet',
            value: known.v,
            threshold: t,
            fact_ids: [known.b.kind === 'estimate' ? `price.est.${known.a}.range80` : `trade.${known.a}.sales_36m`],
            area: known.a,
            note: 'known_areas_over_budget',
          });
          break;
        }
        if (!ctx.money || price.margin === null) {
          out.push({ ...base, state: 'unknown', value: null, threshold: t, fact_ids: fid, ...(price.area ? { area: price.area } : {}), note: !ctx.money ? 'no_money' : 'no_price' });
          break;
        }
        const v = priceValue(price.basis);
        const limit = ctx.money.lowMan * t!;
        out.push({
          ...base,
          state: price.overlap ? 'unmet' : v! <= limit ? 'met' : 'unmet',
          value: v,
          threshold: t,
          fact_ids: fid,
          area: price.area!,
          ...(price.overlap ? { note: 'range_overlap' } : {}),
        });
        break;
      }
      case 'commute': {
        const c = ctx.commute!;
        const f = commuteFact(cx.cx_id, c.hubId, ctx.data.commute[c.hubId] ?? null);
        const v = f.status === 'ok' ? (f.value as { minutes: number }).minutes : null;
        out.push({ ...base, state: v === null ? 'unknown' : v <= c.minutes ? 'met' : 'unmet', value: v, threshold: c.minutes, fact_ids: [f.id], ...(f.reason ? { note: f.reason } : {}) });
        break;
      }
      case 'station_near': {
        // 가장 가까운 역이 2 km 밖이면 거리 값 없이 미충족(기준이 2 km 이하일 때 — 거리를 지어내지 않음)
        if (!s.station && s.station_beyond_2km && t! < TRANSIT_MAX_M) {
          out.push({ ...base, state: 'unmet', value: null, threshold: t, fact_ids: ['transit.station.beyond_2km'], note: 'beyond_2km' });
          break;
        }
        const j = judgeStation(cx.cx_id, t!, ctx.station);
        out.push({ ...base, state: ofJudge(j.result), value: (j.fact.value as number | null) ?? null, threshold: t, fact_ids: ['transit.station.dist_m'] });
        break;
      }
      case 'large_complex':
        out.push({ ...base, state: cmp(cx.households, t!, 'gte'), value: cx.households, threshold: t, fact_ids: ['complex.households'] });
        break;
      case 'newish': {
        const j = judgeNewBuild(cx.cx_id, t!, ctx.buildings);
        out.push({ ...base, state: ofJudge(j.result), value: (j.fact.value as string | number | null) ?? null, threshold: t, fact_ids: ['complex.approved_date'] });
        break;
      }
      case 'school_near':
        out.push({ ...base, state: cmp(s.school?.dist_m, t!, 'lte'), value: s.school?.dist_m ?? null, threshold: t, fact_ids: ['edu.school.dist_m'] });
        break;
      case 'academy':
        out.push({ ...base, state: cmp(s.academy_r1km, t!, 'gte'), value: s.academy_r1km, threshold: t, fact_ids: ['edu.academy.r1km'] });
        break;
      case 'outside_land_permit': {
        const reg = ctx.regulationOf?.(cx.cx_id, at) ?? null;
        const r = judgeTypeLens('outside_land_permit', cx.cx_id, { assetType: at, landPermit: reg?.landPermit ?? null }, null);
        out.push({ ...base, state: ofJudge(r), value: reg?.landPermit ?? null, threshold: null, fact_ids: ['reg.land-permit-seoul-apt'] });
        break;
      }
      case 'redevelopment': {
        const r = s.redevelopment;
        out.push({ ...base, state: r === 'notice' ? 'met' : r === 'none' ? 'unmet' : 'unknown', value: r, threshold: null, fact_ids: ['gosi.{project}.stage', 'gosi.coverage'] });
        break;
      }
      case 'fee_level':
        out.push({ ...base, state: cmp(s.fee_per_m2, t!, 'lte'), value: s.fee_per_m2, threshold: t, fact_ids: ['fee.per_m2'] });
        break;
    }
  }
  return { conds: out, price };
}
