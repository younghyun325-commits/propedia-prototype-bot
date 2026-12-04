/**
 * DS4 새 리스트 화면(`/list`) 순수 규칙 — 엔진 결과(listupRun)를 읽기만 한다(다시 판정·계산하지 않음).
 *  - 맞춤 나눔: 모두 맞음 = 판정한 조건 중 안 맞음·모름이 0 · 일부 맞음 = 그 밖(엔진 items). 안 맞는 단지 = 엔진 excluded(핀 기본 숨김).
 *  - 핀 글 = 리스트와 같은 가격 근거(priceBasis)의 대표 금액 하나(추정 중앙 · 거래 중앙값), 없으면 '가격 ?'.
 *  - 유형 렌즈("누구 기준?") = 카드 장단점 한 줄의 순서만 바꾼다(목록 순서·맞춤 판정은 그대로, D418) — 순서는 persona-rules.json order.
 * 개인 금액·조건 값을 주소에 넣지 않는다(선택 단지 `?c=<url_id>`만).
 */
import type { MasterRow } from '../../../data/complexMaster';
import type { CondResult, ExcludeCode, ExcludedItem, ListupCondId, ListupItem, ListupMoney, PriceBasis } from '../../../engine/listup/types';
import { bandName } from '../../../engine/shared/bandNames';
import type { IntakeFields } from '../../../domain/intakeStored';
import { purposeFromIntake } from '../../../domain/intakeProfile';
import { plainList as L, type LensPurpose } from '../../../copy/plainList';
import type { StatusKind } from '../../../ui/tokens';
import { pinPriceOf } from './priceView';

export const LAND_PERMIT_ID = 'land-permit-seoul-apt';

// ── 맞춤 나눔 ──
export type MatchKind = 'all' | 'some';
/**
 * 모두 맞음(D417) = 안 맞는 조건 0 + 가격을 알고 예산 안(가격 조건이 '모름'이 아니고 가격 묶음이 known_fit·no_budget).
 * 통근(H-66)·세대 수처럼 자료가 없어 '모름'인 다른 조건은 막지 않는다 — 대신 카드에 "확인 못 한 조건 n개"로 그대로 보인다.
 * (모름까지 0을 요구하면 통근 자료가 없는 지금은 어떤 단지도 '모두 맞음'이 되지 않는다 — 프리셋 8개 모두 0곳)
 */
export const matchKindOf = (it: ListupItem): MatchKind =>
  it.unmetCount === 0 && it.priceGroup !== 'unknown_only' && !it.conds.some((c) => c.id === 'price_margin' && c.state === 'unknown') ? 'all' : 'some';

/** 모두 맞음 → 일부 맞음(각각 엔진 순서 그대로) */
export function splitByMatch(items: readonly ListupItem[]): { all: ListupItem[]; some: ListupItem[] } {
  return { all: items.filter((x) => matchKindOf(x) === 'all'), some: items.filter((x) => matchKindOf(x) === 'some') };
}

export function matchBadge(it: ListupItem): { kind: StatusKind; label: string } {
  return matchKindOf(it) === 'all' ? { kind: 'ok', label: L.allMatch } : { kind: 'unknown', label: L.someMatch(it.metCount) };
}

// ── DS5-1 B 몇 개 중 몇 개 맞는지(D449 · H-79: 백분율·점수 표기는 결정 전 — 표기는 formatMatch 한 곳) ──
export type MatchTone = 'all' | 'half' | 'low';
export interface MatchView {
  met: number;
  total: number;
  /** "7개 중 4개 맞아요" */
  text: string;
  /** "4/7"(판정한 조건이 없으면 null) */
  badge: string | null;
  /** 전부 맞음 = 브랜드 파랑 · 절반 이상 = 초록 · 그 아래 = 회색 */
  tone: MatchTone;
  /** 칸마다 맞았는지(맞은 칸만 채움) */
  cells: boolean[];
}
export function formatMatch(met: number, total: number): MatchView {
  const m = Math.max(0, Math.min(met, total));
  const tone: MatchTone = total > 0 && m === total ? 'all' : total > 0 && m * 2 >= total ? 'half' : 'low';
  return { met: m, total, text: total > 0 ? L.matchOf(total, m) : L.matchNone, badge: total > 0 ? `${m}/${total}` : null, tone, cells: Array.from({ length: total }, (_, i) => i < m) };
}
/** 엔진이 판정한 조건(맞음·안 맞음·모름 — 기준 없는 조건은 세지 않음) 중 맞은 수 */
export const matchOf = (it: ListupItem): MatchView => formatMatch(it.metCount, it.metCount + it.unmetCount + it.unknownCount);

// ── DS5-1 C 맞는 단지 / 덜 맞는 단지(D450: 맞는 조건 ≥ 판정한 조건의 절반) ──
export const isGood = (it: ListupItem): boolean => {
  const m = matchOf(it);
  return m.total > 0 && m.met * 2 >= m.total;
};
export function splitGood<T extends ListupItem>(items: readonly T[]): { good: T[]; less: T[] } {
  return { good: items.filter(isGood), less: items.filter((x) => !isGood(x)) };
}

// ── DS5-1 B 정렬(순위 말 없이 "정렬"만) ──
export type SortKey = 'match' | 'price_asc' | 'price_desc' | 'name';
export const SORT_KEYS: readonly SortKey[] = ['match', 'price_asc', 'price_desc', 'name'];
export const sortKeyOf = (v: string | null): SortKey => (SORT_KEYS as readonly string[]).includes(v ?? '') ? (v as SortKey) : 'match';
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'ko');
/** 맞은 개수순 = 맞은 수 많은 순 → 가격 낮은 순(가격 모름은 뒤 — DS10 S2) → 이름순 · 가격순 = 최근 실거래가(없으면 맨 뒤) → 이름순 */
export function sortItems<T extends ListupItem>(items: readonly T[], key: SortKey, priceOf: (it: T) => number | null): T[] {
  const arr = [...items];
  if (key === 'name') return arr.sort(byName);
  if (key === 'match')
    return arr.sort((a, b) => {
      if (b.metCount !== a.metCount) return b.metCount - a.metCount;
      const pa = priceOf(a);
      const pb = priceOf(b);
      if (pa === null || pb === null) return pa === pb ? byName(a, b) : pa === null ? 1 : -1;
      return pa - pb || byName(a, b);
    });
  const dir = key === 'price_asc' ? 1 : -1;
  return arr.sort((a, b) => {
    const pa = priceOf(a);
    const pb = priceOf(b);
    if (pa === null || pb === null) return pa === pb ? byName(a, b) : pa === null ? 1 : -1;
    return (pa - pb) * dir || byName(a, b);
  });
}

// ── DS10 S2(= DS9 R2) 예산 묶음: 예산에 맞는 단지 → 예산을 넘는 단지(접힘) → 가격을 모르는 단지(접힘) ──
export interface BudgetGroups<T> {
  /** 예산이 없으면 false — 묶지 않고 한 목록(all) */
  grouped: boolean;
  fit: T[];
  over: T[];
  unknown: T[];
  all: T[];
}
/**
 * 엔진 가격 묶음 그대로(다시 판정하지 않음): fit = priceGroup known_fit, unknown = unknown_only.
 * over = 가격 때문에만 빠진 단지(부르는 쪽이 예산 없이 한 번 더 돌린 엔진 결과에서 꺼내 넘김 — n/m도 같은 엔진).
 * 묶음 안 순서는 sortItems(기본 = 맞은 수 많은 순 → 가격 낮은 순).
 */
export function budgetGroups<T extends ListupItem>(items: readonly T[], over: readonly T[], key: SortKey, priceOf: (it: T) => number | null): BudgetGroups<T> {
  const grouped = over.length > 0 || items.some((x) => x.priceGroup !== 'no_budget');
  const all = sortItems(items, key, priceOf);
  if (!grouped) return { grouped, fit: [], over: [], unknown: [], all };
  return {
    grouped,
    fit: all.filter((x) => x.priceGroup === 'known_fit'),
    over: sortItems(over, key, priceOf),
    unknown: all.filter((x) => x.priceGroup !== 'known_fit'),
    all,
  };
}
/** 가격 때문에만 빠진 단지 id(이유가 PRICE 하나) */
export const priceOnlyExcluded = (excluded: readonly ExcludedItem[]): Set<string> =>
  new Set(excluded.filter((x) => x.reasons.length > 0 && x.reasons.every((r) => r.code === 'PRICE')).map((x) => x.cx_id));

// ── DS5-1 D 동별 보기 ──
export interface DongGroup<T> {
  dong: string;
  bjd: string;
  items: T[];
  good: number;
}
/** 동마다 묶음 — 맞는 단지가 많은 동부터(같으면 전체 많은 순 → 동 이름순), 동 안 순서는 들어온 순서 그대로 */
export function groupByDong<T extends ListupItem>(items: readonly T[]): DongGroup<T>[] {
  const m = new Map<string, DongGroup<T>>();
  for (const it of items) {
    const g = m.get(it.bjd) ?? { dong: it.dong_name, bjd: it.bjd, items: [], good: 0 };
    g.items.push(it);
    if (isGood(it)) g.good += 1;
    m.set(it.bjd, g);
  }
  return [...m.values()].sort((a, b) => b.good - a.good || b.items.length - a.items.length || a.dong.localeCompare(b.dong, 'ko'));
}
/** 동 범위(그 동 단지 점들의 상자) — 점이 없으면 null */
export function dongBounds(items: readonly ListupItem[], rows: ReadonlyMap<string, MasterRow>): [[number, number], [number, number]] | null {
  const pts = items.map((x) => rows.get(x.cx_id)?.center).filter((c): c is NonNullable<typeof c> => !!c);
  if (!pts.length) return null;
  return initialBounds(pts.map((c) => ({ type: 'Feature', properties: { cx: '', url: '', label: '', all: 1, noPrice: 0, reg: 0 }, geometry: { type: 'Point', coordinates: [c.lng, c.lat] } })));
}

// ── DS5-1 D 단지 검색(D451: 초성 검색 코드가 저장소에 없어 이름·별칭 포함 검색만) ──
export const SEARCH_MAX = 8;
const normName = (s: string) => s.replace(/\s+/g, '').toLowerCase();
/** 이름(또는 별칭)에 검색어가 든 단지 — 조건에 안 맞는 단지도 포함, 앞에서 맞는 이름 먼저 → 이름순, 최대 8개. 검색어는 어디에도 남기지 않는다 */
export function searchRows(q: string, rows: Iterable<MasterRow>, max = SEARCH_MAX): MasterRow[] {
  const k = normName(q);
  if (!k) return [];
  const hits: { r: MasterRow; at: number }[] = [];
  for (const r of rows) {
    if (r.retired) continue;
    const at = Math.min(...[r.name, ...r.aliases].map((n) => normName(n).indexOf(k)).filter((i) => i >= 0));
    if (Number.isFinite(at)) hits.push({ r, at });
  }
  return hits.sort((a, b) => a.at - b.at || byName(a.r, b.r)).slice(0, max).map((h) => h.r);
}

// ── 금액 ──
/** 만 원 → "17억"·"17.5억"·"9,500만"(지도 핀·카드 — 짧게) */
export function eokShort(man: number): string {
  if (!Number.isFinite(man) || man <= 0) return '';
  if (man < 10000) return `${Math.round(man).toLocaleString('ko-KR')}만`;
  const t = Math.round(man / 1000) / 10;
  return `${Number.isInteger(t) ? t.toLocaleString('ko-KR') : t.toFixed(1)}억`;
}

/** 핀 대표 금액(추정 중앙 · 거래 중앙값) — 없으면 null('가격 ?') */
export function pinPrice(b: PriceBasis | null | undefined): string | null {
  if (!b) return null;
  if (b.kind === 'estimate') return eokShort(b.p50) || null;
  if (b.kind === 'trades') return eokShort(b.median) || null;
  return null;
}
export const pinLabel = (b: PriceBasis | null | undefined): string => pinPrice(b) ?? L.pinNoPrice;

/** 카드 가격 줄(추정 범위 · 거래 중앙값) — 없으면 null(카드가 "가격 확인 불가 ?") */
export function cardPrice(b: PriceBasis | null | undefined): string | null {
  if (!b) return null;
  if (b.kind === 'estimate') {
    const lo = eokShort(b.low80);
    const hi = eokShort(b.high80);
    return lo && hi ? (lo === hi ? L.priceAbout(lo) : L.priceRange(lo, hi)) : null;
  }
  if (b.kind === 'trades') {
    const m = eokShort(b.median);
    return m ? L.priceAbout(m) : null;
  }
  return null;
}

// ── 카드 줄 ──
/** 지은 지 n년(마스터 built_at 해 − 사용승인 해) */
export function builtYears(row: MasterRow | undefined, today: string): number | null {
  const y = row?.approved_year;
  const t = Number(today.slice(0, 4));
  if (!y || !Number.isFinite(t)) return null;
  return Math.max(0, t - y);
}
/** 카드 이름 뒤 덧붙임 "n년 됐어요"(모르면 null — D456) */
export function builtSub(row: MasterRow | undefined, today: string): string | null {
  const n = builtYears(row, today);
  return n === null ? null : L.builtAgo(n);
}
/** 태그 2개까지: 가까운 역(직선) · 평형대 */
export function cardTags(it: ListupItem, row: MasterRow | undefined): string[] {
  const out: string[] = [];
  const st = row?.summary.station;
  if (st) out.push(L.stationTag(st.name, st.dist_m));
  const area = it.priceBasis?.area ?? it.fitAreas[0];
  if (area) out.push(bandName(area));
  return out.slice(0, 2);
}

export const hasPermit = (row: MasterRow | undefined): boolean => !!row?.summary.regulation_ids.includes(LAND_PERMIT_ID);
export const hasLocation = (row: MasterRow | undefined): boolean => !!row?.center;
/** DS5-4 C 카드 배지 글(마스터 summary.redev_badge 읽기만 — 이 단지의 사업만, 근처 사업은 넣지 않음) */
export const redevBadgeText = (row: MasterRow | undefined): string | null => {
  const b = row?.summary.redev_badge;
  return b ? L.redevBadge(b.kind, b.stage) : null;
};

export const reasonText = (code: ExcludeCode): string => L.reasons[code] ?? code;

// ── 지도 ──
export interface PinProps {
  cx: string;
  url: string;
  label: string;
  /** 1 내 조건에 맞는 단지(절반 이상, D450) · 0 덜 맞는 단지 */
  all: 0 | 1;
  noPrice: 0 | 1;
  reg: 0 | 1;
  /** DS5-1 E 맞는 단지 색(전부 맞음 파랑 · 절반 이상 초록 · 그 밖 회색) */
  tone?: MatchTone;
}
export interface PinFeature {
  type: 'Feature';
  properties: PinProps;
  geometry: { type: 'Point'; coordinates: [number, number] };
}

/**
 * 핀 대상: 내 조건에 맞는 단지(진하고 크게, 어떤 줌에서도 묶지 않음 — DS5-1 E) + 덜 맞는 단지(작고 흐리게, 줌 13 미만은 묶음).
 * 핀 글 = 최근 실거래가 짧게(priceView 한 곳 — 카드 첫 줄과 같은 값). 위치 없는 단지는 핀 없이 목록에만.
 * `all` 칸 이름은 그대로 두고 뜻만 "맞는 단지(절반 이상)"(D450).
 */
export function pinFeatures(items: readonly ListupItem[], rows: ReadonlyMap<string, MasterRow>): { type: 'FeatureCollection'; features: PinFeature[] } {
  const features: PinFeature[] = [];
  for (const it of items) {
    const row = rows.get(it.cx_id);
    if (!row?.center) continue;
    const p = pinPriceOf(row, it.fitAreas);
    features.push({
      type: 'Feature',
      properties: { cx: it.cx_id, url: it.url_id, label: p ?? L.pinNoPrice, all: isGood(it) ? 1 : 0, noPrice: p ? 0 : 1, reg: hasPermit(row) ? 1 : 0, tone: matchOf(it).tone },
      geometry: { type: 'Point', coordinates: [row.center.lng, row.center.lat] },
    });
  }
  return { type: 'FeatureCollection', features };
}

/** 강남구 전체(맞는 단지가 없을 때 처음 범위) — 서·남·동·북 */
export const GANGNAM_BOUNDS: [[number, number], [number, number]] = [
  [127.01, 37.455],
  [127.13, 37.535],
];

/** 처음 범위: 모두 맞음 핀 → 없으면 모든 핀 → 없으면 강남구 */
export function initialBounds(pins: readonly PinFeature[]): [[number, number], [number, number]] {
  const pick = pins.some((p) => p.properties.all) ? pins.filter((p) => p.properties.all) : pins;
  if (!pick.length) return GANGNAM_BOUNDS;
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  for (const p of pick) {
    const [x, y] = p.geometry.coordinates;
    w = Math.min(w, x);
    e = Math.max(e, x);
    s = Math.min(s, y);
    n = Math.max(n, y);
  }
  // 한 점이면 조금 넓혀 확대가 너무 크지 않게
  const pad = 0.004;
  if (e - w < pad) {
    w -= pad;
    e += pad;
  }
  if (n - s < pad) {
    s -= pad;
    n += pad;
  }
  return [
    [w, s],
    [e, n],
  ];
}

/** 단지를 고르면: 줌 16, 0.6초(움직임 줄이기면 즉시) */
export const FOCUS_ZOOM = 16;
export function focusCamera(center: { lng: number; lat: number }, reduceMotion: boolean): { center: [number, number]; zoom: number; duration: number } {
  return { center: [center.lng, center.lat], zoom: FOCUS_ZOOM, duration: reduceMotion ? 0 : 600 };
}
/** 묶음 원은 이 줌 미만에서만(13 미만 = 개수만) — DS5-1 E: 덜 맞는 단지만 묶는다 */
export const CLUSTER_MAX_ZOOM = 12;
/** DS5-1 E(D453): 맞는 단지는 묶지 않고 이 줌 미만은 작은 점, 이상은 가격 핀 */
export const GOOD_DOT_MAX_ZOOM = 13;
/** 맞는/덜 맞는 핀 나눔(맞는 단지 = 묶지 않는 소스, 덜 맞는 단지 = 묶는 소스) */
export function splitPins(fc: { type: 'FeatureCollection'; features: PinFeature[] }): { good: { type: 'FeatureCollection'; features: PinFeature[] }; less: { type: 'FeatureCollection'; features: PinFeature[] } } {
  return {
    good: { type: 'FeatureCollection', features: fc.features.filter((f) => f.properties.all === 1) },
    less: { type: 'FeatureCollection', features: fc.features.filter((f) => f.properties.all !== 1) },
  };
}
/** 단지 경계 채움·선 색(맞는 단지만 — 전부 맞음 파랑 · 절반 이상 초록) */
export const AREA_COLORS: Readonly<Record<'all' | 'half', string>> = { all: '#0057db', half: '#0f7a3d' };
/** 경계 선 굵기(줌이 낮아도 최소 1.5px) */
export const AREA_LINE_WIDTH = ['interpolate', ['linear'], ['zoom'], 10, 1.5, 14, 2, 17, 3] as const;
// ── 레이어 ──
// DS5-0(D445): 역 반경 원 레이어('station')를 뺐다 — 원 도형 함수도 다른 곳에서 안 써서 지움. 역 직선거리 판정은 엔진 그대로.
// DS5-1 F-4(D458): 단지 경계·지하철역(점만, 원 없음)·학교를 더함. 관심 동은 자료가 없어 만들지 않음.
// DS5-4 C: 개발 계획(정비사업 구역 — 경계가 있으면 옅은 주황 채움 + 점선, 없으면 대표 점, 기본 꺼짐)
// DS9 R1(v5.2 D168): 멀리(줌 15 미만) 빨강·회색은 안 그림 — 범례 스위치 두 개(기본 끔)로 켬. 같은 레이어 상태(이 기기에만)에 둔다
export type LayerId =
  | 'complex'
  | 'reg'
  | 'area'
  | 'subway'
  | 'school'
  | 'bus'
  | 'mart'
  | 'hospital'
  | 'park'
  | 'redev'
  | 'farRed'
  | 'farGray'
  | 'zoning'
  | 'district'
  | 'cadastral'
  // DS10 S12(D553) 통학구역 외곽선 · 중개사무소 점 · 고시 필지(포함·포함될 수 있음·참고)
  | 'schoolZone'
  | 'brokers'
  | 'gosiParcel';
/** DS10 S12(D553) 늦게 받는 지도 묶음(mapExtras)이 그리는 레이어 */
export const EXTRA_LAYER_IDS = ['schoolZone', 'brokers', 'gosiParcel'] as const satisfies readonly LayerId[];
/** DS10 S5 공식 지도 3종(/pro 공식 참고 WMS — 같은 출처 /api/wms, 기본 꺼짐, 시험 그림이 통과해야 켜짐) */
export const WMS_LAYER_IDS = ['zoning', 'district', 'cadastral'] as const satisfies readonly LayerId[];
/** DS10 S5 레이어 패널 묶음(D532) — /pro 레이어 탭의 묶음을 새 이름으로. 버튼 순서 = 이 표 순서 */
export const LAYER_GROUPS: readonly { id: 'complex' | 'reg' | 'move' | 'life' | 'plan' | 'official'; layers: readonly LayerId[] }[] = [
  { id: 'complex', layers: ['complex', 'area'] },
  { id: 'reg', layers: ['reg'] },
  { id: 'move', layers: ['subway', 'school', 'schoolZone'] },
  { id: 'life', layers: ['bus', 'mart', 'hospital', 'park', 'brokers'] },
  { id: 'plan', layers: ['redev', 'gosiParcel'] },
  { id: 'official', layers: ['zoning', 'district', 'cadastral'] },
];
/** 레이어 정의 하나(지도 위 레이어 버튼·상세 "지도에 같이 보기"가 같은 목록·같은 상태) */
export const LIST_LAYERS: readonly { id: LayerId; icon: string }[] = [
  { id: 'complex', icon: '🏢' },
  { id: 'reg', icon: '🚫' },
  { id: 'area', icon: '▢' },
  { id: 'subway', icon: '🚇' },
  { id: 'school', icon: '🏫' },
  // DS5-3 C 생활 점(점만 — 기본 꺼짐, 지도를 15 이상 확대해야 보임: ListMap LIFE_POINT_MINZOOM)
  { id: 'bus', icon: '🚌' },
  { id: 'mart', icon: '🛒' },
  { id: 'hospital', icon: '🏥' },
  { id: 'park', icon: '🌳' },
  { id: 'redev', icon: '🏗️' },
  // 버튼 글 10자 한도 안(한 글자 기호)
  { id: 'zoning', icon: '▤' },
  { id: 'district', icon: '📐' },
  { id: 'cadastral', icon: '▦' },
  { id: 'schoolZone', icon: '◌' },
  { id: 'brokers', icon: '🏠' },
  { id: 'gosiParcel', icon: '⬚' },
];
/** DS9 R1 멀리 보기 스위치 두 개 — 같은 저장값(LayerState)을 쓰지만 레이어 버튼이 아니라 지도 색 범례 안 스위치(D527) */
export const FAR_SWITCH_IDS = ['farRed', 'farGray'] as const satisfies readonly LayerId[];
/** DS5-3 생활 점 레이어(기본 꺼짐 · 줌 15 이상) */
export const LIFE_LAYER_IDS: readonly LayerId[] = ['bus', 'mart', 'hospital', 'park'];
export const LAYERS_KEY = 'propedia-v2-list-layers';
export type LayerState = Record<LayerId, boolean>;
export const DEFAULT_LAYERS: LayerState = { complex: true, reg: true, area: true, subway: false, school: false, bus: false, mart: false, hospital: false, park: false, redev: false, farRed: false, farGray: false, zoning: false, district: false, cadastral: false, schoolZone: false, brokers: false, gosiParcel: false };

// ── DS10 S5 지도 설정(D532) — 레이어와 따로 이 기기에만(분석 store 밖, 링크·서버에 안 감) ──
export type MapColorMode = 'fit' | 'age';
export type MapBasemap = 'base' | 'gray' | 'satellite' | 'hybrid';
export const MAP_BASEMAPS: readonly MapBasemap[] = ['base', 'gray', 'satellite', 'hybrid'];
export interface MapPrefs {
  /** 지도 색 기준: 조건 비교(5색) | 건물 나이 */
  color: MapColorMode;
  /** 가격 글씨 옆 준공 연차("30년+") 보기 */
  ageBadge: boolean;
  basemap: MapBasemap;
  /** 대출 더해 보기(대출을 넣은 사람만 보임). 끄면 대출 없이 쓸 수 있는 돈으로만 본다 */
  loan: boolean;
  /** DS10 S8(D536) 보기 시점: 지금(false) | 미래 모습(true) — 상세 개발 계획 "미래 모습 보기"도 이 칸을 켬 */
  future: boolean;
  /** DS10 S12(D554) 단지를 고르면 내 조건에 맞는 레이어를 잠깐 켜기(고르기를 풀면 되돌림, 기본 켬) */
  autoLayers: boolean;
  /** DS10 S12(D555) 찜한 단지만 지도에 보기(기본 끔) */
  watchOnly: boolean;
}
export const MAP_PREFS_KEY = 'propedia-v2-map-prefs';
export const DEFAULT_MAP_PREFS: MapPrefs = { color: 'fit', ageBadge: false, basemap: 'base', loan: true, future: false, autoLayers: true, watchOnly: false };
export function parseMapPrefs(raw: string | null): MapPrefs {
  if (!raw) return { ...DEFAULT_MAP_PREFS };
  try {
    const j = JSON.parse(raw) as Partial<Record<keyof MapPrefs, unknown>>;
    return {
      color: j.color === 'age' ? 'age' : 'fit',
      ageBadge: j.ageBadge === true,
      basemap: MAP_BASEMAPS.includes(j.basemap as MapBasemap) ? (j.basemap as MapBasemap) : 'base',
      loan: j.loan !== false,
      future: j.future === true,
      autoLayers: j.autoLayers !== false,
      watchOnly: j.watchOnly === true,
    };
  } catch {
    return { ...DEFAULT_MAP_PREFS };
  }
}
/** 대출 더해 보기를 끄면: 돈 구간 = 대출 없이 쓸 수 있는 돈(아래·위 끝 같음), 파랑 없음. 대출을 안 넣었으면 그대로 */
export function moneyForLoanSwitch(money: ListupMoney | null, loanOn: boolean): ListupMoney | null {
  if (!money || !money.loan || loanOn) return money;
  return { ...money, lowMan: money.ownMoneyMan, highMan: money.ownMoneyMan, loan: false };
}

const fieldOn = (fields: IntakeFields, k: keyof IntakeFields): boolean => {
  const f = fields[k];
  return !!f?.confirmed && f.value !== null && f.value !== undefined && !(Array.isArray(f.value) && f.value.length === 0);
};
const mustHas = (fields: IntakeFields, chip: string): boolean => fieldOn(fields, 'must') && Array.isArray(fields.must!.value) && (fields.must!.value as unknown[]).includes(chip);

/**
 * D458 기본 켜짐 표 한 곳(사용자 조건 → 켤 레이어). 저장값이 있으면 저장값이 이긴다(이 기기에만, 분석 store v19 밖).
 */
export const LAYER_DEFAULT_RULES: readonly { id: LayerId; when: string; on: (f: IntakeFields) => boolean }[] = [
  { id: 'subway', when: '자주 가는 곳을 넣었거나 꼭 원한 조건에 역 가까움', on: (f) => fieldOn(f, 'commute') || mustHas(f, 'station_near') },
  {
    id: 'school',
    when: '첫 집(집 없음)·신혼·아이 있는 집이거나 꼭 원한 조건에 학원가',
    on: (f) =>
      (fieldOn(f, 'homes') && f.homes!.value === 'none') ||
      (fieldOn(f, 'household') && ['couple', 'couple_kids'].includes((f.household!.value as { kind?: string }).kind ?? '')) ||
      mustHas(f, 'academy'),
  },
  { id: 'reg', when: '꼭 원한 조건에 허가 구역 밖·정비사업(늘 켬과 같음)', on: (f) => mustHas(f, 'outside_land_permit') || mustHas(f, 'in_redevelopment') },
  // DS5-4 C(D496): 보는 기준이 투자(세를 줄 집 — intakeProfile 원정 투자자) 이거나 꼭 원한 조건에 정비사업이면 개발 계획을 켬
  { id: 'redev', when: '세를 줄 집(투자 기준)이거나 꼭 원한 조건에 정비사업', on: (f) => (fieldOn(f, 'use') && f.use!.value === 'rent') || mustHas(f, 'in_redevelopment') },
];

export function layerDefaults(fields: IntakeFields = {}): LayerState {
  const out = { ...DEFAULT_LAYERS };
  for (const r of LAYER_DEFAULT_RULES) if (r.on(fields)) out[r.id] = true;
  return out;
}

/** 저장값(이 기기에만) 읽기 — 깨졌거나 못 읽으면 기본값. 목록 밖 칸(옛 'station' 등)은 버린다 */
export function parseLayers(raw: string | null, defaults: LayerState = DEFAULT_LAYERS): LayerState {
  if (!raw) return { ...defaults };
  try {
    const j = JSON.parse(raw) as Partial<Record<string, unknown>>;
    const out = { ...defaults };
    for (const id of Object.keys(defaults) as LayerId[]) if (typeof j[id] === 'boolean') out[id] = j[id] as boolean;
    return out;
  } catch {
    return { ...defaults };
  }
}

// ── 왜 n개만 맞나요? ──
const STATE_SYM: Record<CondResult['state'], string> = { met: '✓', unknown: '?', unmet: '✕', no_threshold: '' };
const condText = (c: CondResult): string => {
  const t = L.cond[c.id];
  if (!t) return c.id;
  return c.state === 'met' ? t.ok : c.state === 'unmet' ? t.no : L.unknownOf(t.name);
};
/** DS5-1 B 막대 설명: 판정한 조건 전부 한 줄씩(맞음 먼저 → 안 맞음 → 모름) */
export function condLines(it: ListupItem): string[] {
  const order: CondResult['state'][] = ['met', 'unmet', 'unknown'];
  return it.conds
    .filter((c) => c.state !== 'no_threshold')
    .sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state))
    .map((c) => `${STATE_SYM[c.state]} ${condText(c)}`);
}

/** 판정한 조건(맞음·모름·안 맞음)을 기호와 함께 3줄까지 — 넘으면 마지막 줄 "나머지는 자세히 보기에서" */
export function whyBullets(it: ListupItem): string[] {
  const order: CondResult['state'][] = ['unmet', 'unknown', 'met'];
  const judged = it.conds.filter((c) => c.state !== 'no_threshold').sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
  const lines = judged.map((c) => `${STATE_SYM[c.state]} ${condText(c)}`);
  return lines.length <= 3 ? lines : [...lines.slice(0, 2), L.whyRest];
}

// ── 누구 기준?(유형 렌즈) ──
export const LENSES: readonly LensPurpose[] = ['first_home', 'move_up', 'remote_investor'];
/** 기본값: 질문 1번(집 쓰임)·지금 집 답(purposeFromIntake) — 정하지 못하면 첫 집(가장 가까운 '실거주') */
export function defaultLens(fields: IntakeFields): LensPurpose {
  const p = purposeFromIntake(fields.use?.value as never, fields.homes?.value as never);
  if (p === 'unset') return fields.use?.value === 'rent' ? 'remote_investor' : 'first_home';
  return p;
}

/** 리스트업 조건 → 목적별 규칙 id(persona-rules.json) */
export const COND_RULE: Partial<Record<ListupCondId, string>> = {
  price_margin: 'price',
  station_near: 'pref.station_near',
  school_near: 'pref.elementary_walk',
  academy: 'pref.academy',
  newish: 'pref.semi_new_10y',
  large_complex: 'pref.large_complex',
  outside_land_permit: 'reg_land_permit',
  redevelopment: 'reg_redevelopment',
};
export type LensOrder = ReadonlyMap<string, Readonly<Partial<Record<LensPurpose, number>>>>;
const orderOf = (order: LensOrder, rule: string | undefined, lens: LensPurpose) => (rule ? order.get(rule)?.[lens] : undefined) ?? 99;

/** 카드 장단점 한 줄(👍 하나 · ⚠️ 하나) — 이 렌즈에서 먼저 보는 규칙부터. 목록 순서·판정은 바꾸지 않는다 */
export function lensLines(it: ListupItem, row: MasterRow | undefined, lens: LensPurpose, order: LensOrder): { good: string | null; bad: string | null } {
  const conds = it.conds.filter((c) => c.state === 'met' || c.state === 'unmet');
  const seq = (c: CondResult) => orderOf(order, COND_RULE[c.id], lens);
  const good = conds.filter((c) => c.state === 'met').sort((a, b) => seq(a) - seq(b))[0];
  const bads: { text: string; r: number }[] = conds.filter((c) => c.state === 'unmet').map((c) => ({ text: condText(c), r: seq(c) }));
  if (hasPermit(row) && !conds.some((c) => c.id === 'outside_land_permit')) bads.push({ text: L.permitCaution, r: orderOf(order, 'reg_land_permit', lens) });
  bads.sort((a, b) => a.r - b.r);
  return { good: good ? condText(good) : null, bad: bads[0]?.text ?? null };
}

// ── 유형 탭 기본값 ──
export type ListTab = 'apt' | 'officetel';
/**
 * 옛 리스트 defaultTab(src/app/listup/defaultTab, D297)과 같은 규칙 — 그 파일을 가져오면 옛 리스트 묶음과 나눠 쓰는 조각이 새로 생겨
 * `/` 입구 묶음의 미리 받기 목록이 늘어나서(D419) 같은 규칙을 여기 둔다. 두 함수가 같은지는 tests/ds4가 본다.
 */
export function tabRule(fields: IntakeFields): { tab: ListTab; hidden: ListTab | null } {
  const t = fields.property_types;
  if (t?.confirmed && Array.isArray(t.value) && t.value.length === 1) {
    const tab: ListTab = t.value[0] === 'officetel' ? 'officetel' : 'apt';
    return { tab, hidden: tab === 'apt' ? 'officetel' : 'apt' };
  }
  const typesConfirmed = !!t?.confirmed && Array.isArray(t.value) && t.value.length > 0;
  if (!typesConfirmed && fields.household?.value?.kind === 'single') return { tab: 'officetel', hidden: null };
  return { tab: 'apt', hidden: null };
}

/** 페르소나 규칙 파일(persona-rules.json)에서 목적별 순서만 꺼냄 — 모양이 틀리면 빈 표(장단점 줄이 순서 없이) */
export function lensOrderOf(json: unknown): LensOrder {
  const rules = (json as { rules?: unknown } | null)?.rules;
  if (!Array.isArray(rules)) return new Map();
  return new Map(
    rules
      .filter((r): r is { id: string; order: Record<string, number> } => !!r && typeof r.id === 'string' && !!r.order && typeof r.order === 'object')
      .map((r) => [r.id, r.order as Partial<Record<LensPurpose, number>>]),
  );
}

// ── 주소 ──
/** 선택 단지 `?c=<url_id>`만(조건·금액 없음) */
export function withSelected(search: string, urlId: string | null): string {
  const sp = new URLSearchParams(search);
  if (urlId) sp.set('c', urlId);
  else sp.delete('c');
  // DS6: 다른 단지를 고르거나 선택을 풀면 상세는 닫힌다
  sp.delete('d');
  const s = sp.toString();
  return s ? `?${s}` : '';
}

/** DS6 상세 주소(D421): `?c=<url_id>&d=1`(+ 지금 보기 설정 type·view는 그대로) — 조건·금액은 넣지 않는다 */
export function withDetail(search: string, urlId: string | null): string {
  const sp = new URLSearchParams(search);
  if (urlId) {
    sp.set('c', urlId);
    sp.set('d', '1');
  } else sp.delete('d');
  const s = sp.toString();
  return s ? `?${s}` : '';
}
export const DETAIL_HREF = (urlId: string): string => `/list?c=${encodeURIComponent(urlId)}&d=1`;

// ── "모두 맞아요" 0곳 — 가장 많이 막는 조건(DS6 P1) ──
export const BLOCKER_ORDER: readonly ExcludeCode[] = ['TYPE', 'NO_AREA', 'PRICE', 'REG', 'COMMUTE', 'MUST'];
/** 이유 코드별로 빠진 단지 수(한 단지가 같은 이유를 두 번 갖지 않게)를 세어 1등 — 동점이면 앞 순서, 모두 0이면 null */
export function topBlocker(excluded: readonly { reasons: readonly { code: ExcludeCode }[] }[]): ExcludeCode | null {
  const n = new Map<ExcludeCode, number>();
  for (const x of excluded) for (const c of new Set(x.reasons.map((r) => r.code))) n.set(c, (n.get(c) ?? 0) + 1);
  let best: ExcludeCode | null = null;
  for (const c of BLOCKER_ORDER) if ((n.get(c) ?? 0) > (best ? n.get(best)! : 0)) best = c;
  return best;
}
/** 그 조건을 바꾸는 자리(직접 고르기의 그 줄 펼침 — `/profile?open=<칸>`) */
export const BLOCKER_FIELD: Readonly<Record<ExcludeCode, string>> = { TYPE: 'property_types', NO_AREA: 'area_m2', PRICE: 'cash_band', REG: 'use', COMMUTE: 'commute', MUST: 'must' };
export const blockerHref = (c: ExcludeCode): string => `/profile?open=${BLOCKER_FIELD[c]}`;
