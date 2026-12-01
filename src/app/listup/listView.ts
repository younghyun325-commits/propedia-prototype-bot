/**
 * A05 `/list` 화면 규칙(순수 — React·fetch 없음). 문구는 listCopy.ts, 금액은 lib/money(새 어림 표기)·lib/estimateView formatRange(/pro와 같은 함수).
 *  - 보기 설정 주소 쿼리(탭·보조 기준·켠 조건·펼친 묶음·더 보기 수·빠진 단지 보기). **개인 조건 값(돈 구간 등)은 넣지 않는다**(tests/privacy/no-raw-money).
 *  - 카드 줄 글(가격·조건별·주의 줄).
 */
import { formatEokApprox } from '../../lib/money';
import { formatBudgetEdge } from '../../lib/listupMoney';
import { bandName } from '../../engine/shared/bandNames';
import { PRICE_ORDER } from '../../engine/explain/order';
import type { ExplainSentence } from '../../engine/explain/guard';
import { formatRange } from '../../lib/estimateView';
import type { CondResult, ExcludeCode, ExcludeReason, ListupCondId, ListupConditionDef, ListupData, ListupItem, ListupMoney, PriceBasis, SecondaryKey } from '../../engine/listup/types';
import { priceBasis } from '../../engine/listup/priceBasis';
import type { MasterRow } from '../../data/complexMaster';
import type { AreaRange } from '../../domain/intakeStored';
import type { ListTab } from './defaultTab';
import { LIST_COPY as C } from './listCopy';
import { josa } from '../../lib/josa';

// ── 보기 설정 쿼리 ──
export const LIST_PAGE_FIRST = 10;
export const LIST_PAGE_STEP = 20;
export const TOGGLEABLE: readonly ListupCondId[] = ['redevelopment', 'outside_land_permit'];
const SECONDARY_KEYS: readonly SecondaryKey[] = ['commute', 'price_margin', 'households', 'newish'];
export const EXCLUDE_CODES: readonly ExcludeCode[] = ['PRICE', 'REG', 'NO_AREA', 'TYPE', 'MUST', 'COMMUTE'];

export interface ListQuery {
  type: ListTab | null;
  by: SecondaryKey | null;
  on: ListupCondId[];
  /** 묶음 2(가격 자료가 없는 단지) 펼침 */
  open: boolean;
  /** 묶음별 더 보기 횟수 */
  more1: number;
  more2: number;
  /** A05-2 빠진 단지 보기 */
  view: 'list' | 'excluded';
  reason: ExcludeCode | null;
  xmore: number;
}

/** 쿼리에 쓰는 이름(이 밖의 키는 읽지도 쓰지도 않음) */
export const LIST_QUERY_KEYS = ['type', 'by', 'on', 'open', 'more1', 'more2', 'view', 'reason', 'xmore'] as const;

const count = (v: string | null) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n <= 100 ? n : 0;
};

export function parseListQuery(sp: URLSearchParams): ListQuery {
  const type = sp.get('type');
  const by = sp.get('by');
  const reason = sp.get('reason');
  return {
    type: type === 'apt' || type === 'officetel' ? type : null,
    by: by && (SECONDARY_KEYS as readonly string[]).includes(by) ? (by as SecondaryKey) : null,
    on: (sp.get('on') ?? '').split(',').filter((x): x is ListupCondId => (TOGGLEABLE as readonly string[]).includes(x)),
    open: sp.get('open') === '1',
    more1: count(sp.get('more1')),
    more2: count(sp.get('more2')),
    view: sp.get('view') === 'excluded' ? 'excluded' : 'list',
    reason: reason && (EXCLUDE_CODES as readonly string[]).includes(reason) ? (reason as ExcludeCode) : null,
    xmore: count(sp.get('xmore')),
  };
}

/** 쿼리 글(기본값은 쓰지 않음, 키 순서 고정) */
export function listQueryString(q: ListQuery): string {
  const sp = new URLSearchParams();
  if (q.type) sp.set('type', q.type);
  if (q.by) sp.set('by', q.by);
  if (q.on.length) sp.set('on', [...new Set(q.on)].sort().join(','));
  if (q.open) sp.set('open', '1');
  if (q.more1) sp.set('more1', String(q.more1));
  if (q.more2) sp.set('more2', String(q.more2));
  if (q.view === 'excluded') sp.set('view', 'excluded');
  if (q.reason) sp.set('reason', q.reason);
  if (q.xmore) sp.set('xmore', String(q.xmore));
  const s = sp.toString();
  return s ? `?${s}` : '';
}

/** 처음 10개, 더 보기마다 20개 */
export const shownCount = (more: number) => LIST_PAGE_FIRST + more * LIST_PAGE_STEP;

// ── 평형대·금액 ── (평형대 이름은 A06-1부터 engine/shared/bandNames — 설명 문장·숫자 가드와 같은 이름)
export { bandName };
/** 리스트 평형대 코드 → /pro estimates.json area_band('40p' → '40+') */
export const proBand = (band: string) => band.replace(/p$/, '+');

/** A06-2 설명 문장 → 근거 조건 줄(가격 문장은 price_margin, 그 밖은 근거 사실 id가 겹치는 조건). 없으면 null(조건별 보기만 펼침) */
export function condOfSentence(item: ListupItem, s: ExplainSentence): ListupCondId | null {
  if (s.template_id && (PRICE_ORDER as readonly string[]).includes(s.template_id)) return item.conds.some((c) => c.id === 'price_margin') ? 'price_margin' : null;
  return item.conds.find((c) => c.state !== 'no_threshold' && c.fact_ids.some((id) => s.fact_ids.includes(id)))?.id ?? null;
}

/** F-1 가격 줄 */
export function priceLine(b: PriceBasis | null): string {
  if (!b) return `가격 ${C.unknownMark} · 평형 자료 없음`;
  if (b.kind === 'estimate') return `시세 추정(${bandName(b.area)}) ${formatEokApprox(b.p50)} (80% 범위 ${formatRange(b.low80, b.high80)})`;
  if (b.kind === 'trades') return `최근 실거래 중앙값(${bandName(b.area)}, ${b.count}건, ${b.from.slice(0, 7)}~${b.to.slice(0, 7)}) ${formatEokApprox(b.median)}`;
  return `가격 ${C.unknownMark} · 시세 추정·실거래 부족`;
}

/**
 * 예산과의 여유 문장(구간 **아래쪽** 끝 기준 — 엔진 price_margin과 같은 기준, A06-0 A-2). 가격 기준을 모르거나 돈 구간이 없으면 null.
 * 이 글은 화면에만 보인다(주소·로그·MCP로 나가지 않음 — tests/privacy/no-raw-money).
 */
export function marginLine(c: CondResult | undefined, money: ListupMoney | null): string | null {
  if (!c || !money || typeof c.value !== 'number') return null;
  const gap = money.lowMan - c.value;
  // 구간 끝 금액은 /profile 카드와 같은 표기(formatBudgetEdge — 내림), 차이는 어림(formatEokApprox)
  const edge = (man: number) => `약 ${formatBudgetEdge(man)}`;
  if (gap >= 0) return C.marginBelow(edge(money.lowMan), formatEokApprox(gap));
  return c.value <= money.highMan ? C.marginOver(formatEokApprox(-gap), edge(money.highMan)) : C.marginOverHigh(formatEokApprox(-gap), edge(money.highMan));
}

// ── F-2 조건별 줄 ──
const num = (v: unknown) => (typeof v === 'number' ? v.toLocaleString('ko-KR') : null);

/** 조건 값과 기준 글(기호·이름은 화면이 붙임) */
export function condDetail(c: CondResult, def: ListupConditionDef | undefined): string {
  const t = c.threshold;
  const unknown = C.unknownMark;
  switch (c.id) {
    case 'price_margin':
      if (c.note === 'no_money') return '현금·소득 구간을 확인하면 판정해요';
      if (c.note === 'known_areas_over_budget') return `아는 평형(${bandName(c.area ?? '')}) 가격 기준 ${formatEokApprox(c.value as number)}이 예산을 넘어요`;
      if (c.state === 'unknown') return `${unknown} — 시세 추정·실거래 부족`;
      return `${c.fact_ids[0]?.startsWith('trade.') ? '실거래 중앙값' : '추정 범위 위쪽'} ${formatEokApprox(c.value as number)}(${bandName(c.area ?? '')})${c.note === 'range_overlap' ? ' · 추정 범위가 예산 상한에 걸림' : ''} (기준: 예산 아래쪽의 ${Math.round((t ?? 0) * 100)}% 이하)`;
    case 'commute':
      return c.state === 'unknown' ? C.commuteNotReady : `대중교통 추정 ${num(c.value)}분 (기준 ${num(t)}분 이내)`;
    case 'station_near':
      if (c.note === 'beyond_2km') return `가장 가까운 역이 직선거리 2km 밖 (기준 ${num(t)}m 이내)`;
      return c.state === 'unknown' ? unknown : `직선거리 ${num(c.value)}m (기준 ${num(t)}m 이내)`;
    case 'large_complex':
      return c.state === 'unknown' ? unknown : `${num(c.value)}세대 (기준 ${num(t)}세대 이상)`;
    case 'newish':
      return c.state === 'unknown' ? unknown : `사용승인 ${String(c.value)} (기준 ${num(t)}년 이내)`;
    case 'school_near':
      return c.state === 'unknown' ? unknown : `직선거리 ${num(c.value)}m (기준 ${num(t)}m 이내)`;
    case 'academy':
      return c.state === 'unknown' ? unknown : `1km 안 학원 ${num(c.value)}곳 (기준 ${num(t)}곳 이상)`;
    case 'outside_land_permit':
      return c.value === 'applies' ? '토지거래허가구역 안이에요' : c.value === 'not-applies' ? '토지거래허가구역 밖이에요' : unknown;
    case 'redevelopment':
      return c.value === 'notice' ? '계획 사업 구역 안(고시 있음)' : c.value === 'none' ? '고시를 모은 동인데 해당 사업 없음' : C.gosiNotCovered;
    case 'fee_level':
      return `${def?.label ?? c.id}(기준 미정)`;
  }
}

/** 조건별 기준일(사실 묶음 자료 기준일 — 마스터 data_as_of). 리스트 카드·상세(A07)가 같이 쓴다 */
export function condAsOfOf(data: ListupData): Record<string, string> {
  const a = data.master.data_as_of;
  const pick = (k: string) => a[k] ?? undefined;
  const out: Record<string, string | undefined> = {
    price_margin: pick('estimates'),
    station_near: pick('transit'),
    large_complex: data.master.built_at,
    newish: pick('buildings'),
    school_near: pick('education'),
    academy: pick('education'),
    outside_land_permit: pick('regulations'),
    redevelopment: pick('gosi'),
  };
  return Object.fromEntries(Object.entries(out).filter((e): e is [string, string] => typeof e[1] === 'string'));
}

// ── H 빠진 단지 이유 문장 ──
/** 빠진 이유 칩 이름 */
export const EXCLUDE_NAME: Record<ExcludeCode, string> = {
  PRICE: '예산 초과',
  REG: '토지거래허가',
  NO_AREA: '평형 없음',
  TYPE: '매물 유형',
  MUST: '꼭 필요한 조건',
  COMMUTE: '통근 시간',
};

/**
 * 이유 한 줄. 가격은 엔진 가격 기준 함수(priceBasis — 같은 평형대 기준)를 다시 불러 값만 읽는다(새 계산 없음):
 * 추정이면 80% 하한, 실거래면 중앙값을 예산 상한과 견준다(엔진 PRICE 규칙 그대로).
 */
export function excludeSentence(
  r: ExcludeReason,
  ctx: { row: MasterRow | undefined; money: ListupMoney | null; area: AreaRange | null; today: string; mustLabel: (factId: string) => string | null },
): string {
  switch (r.code) {
    case 'PRICE': {
      const rows = r.fact_ids
        .map((id) => /^(?:price\.est|trade)\.([^.]+)\./.exec(id)?.[1])
        .filter((a): a is string => !!a)
        .map((a) => (ctx.row ? priceBasis(ctx.row, a, ctx.today) : null))
        .filter((b): b is Extract<PriceBasis, { kind: 'estimate' | 'trades' }> => !!b && b.kind !== 'unknown')
        .map((b) => ({ b, v: b.kind === 'estimate' ? b.low80 : b.median }))
        .sort((x, y) => x.v - y.v);
      const cheap = rows[0];
      const high = ctx.money ? formatEokApprox(ctx.money.highMan) : C.unknownMark;
      if (!cheap) return `가격 기준이 예산 상한 ${high}보다 커요`;
      return cheap.b.kind === 'estimate'
        ? `시세 추정 하한 ${formatEokApprox(cheap.v)}이 예산 상한 ${high}보다 커요`
        : `최근 실거래 중앙값 ${formatEokApprox(cheap.v)}이 예산 상한 ${high}보다 커요`;
    }
    case 'REG':
      return "토지거래허가구역이라 '나중 입주·임대' 목적으로는 살 수 없어요";
    case 'NO_AREA':
      return ctx.area ? `고른 평형(${ctx.area.min}~${ctx.area.max ?? ''}㎡)이 이 단지에 없어요` : '고른 평형이 이 단지에 없어요';
    case 'TYPE':
      return '고른 매물 유형이 아니에요';
    case 'MUST': {
      const label = /'([^']+)'/.exec(r.detail)?.[1] ?? ctx.mustLabel(r.fact_ids[0] ?? '') ?? '';
      const f = r.fact_ids[0];
      const v =
        f === 'complex.households' && ctx.row?.households != null
          ? `${ctx.row.households.toLocaleString('ko-KR')}세대`
          : f === 'transit.station.dist_m' && ctx.row?.summary.station
            ? `직선거리 ${ctx.row.summary.station.dist_m.toLocaleString('ko-KR')}m`
            : null;
      return `꼭 필요한 조건 '${label}'${josa(label, '을/를')} 못 맞춰요${v ? `(${v})` : ''}`;
    }
    case 'COMMUTE':
      return r.detail;
  }
}

/** 주의 줄(해당할 때만) */
export type Caution = { kind: 'over_budget' | 'range_overlap' | 'grade_cap' | 'land_permit_live'; text: string };
export function cautionsOf(item: ListupItem, use: string | null): Caution[] {
  const out: Caution[] = [];
  if (item.priceNote === 'known_areas_over_budget')
  {
    const names = (item.unknownAreas ?? []).map(bandName).join('·') || C.unknownMark;
    out.push({ kind: 'over_budget', text: C.overBudget(`${names}${josa(names, '은/는')}`) });
  }
  if (item.priceNote === 'range_overlap') out.push({ kind: 'range_overlap', text: C.rangeOverlap });
  if (item.gradeCap === 'B') out.push({ kind: 'grade_cap', text: C.gradeCap });
  if (item.ruleStatus && use === 'live') out.push({ kind: 'land_permit_live', text: C.landPermitLive });
  return out;
}
