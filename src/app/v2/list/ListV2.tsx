/**
 * DS4 새 리스트 화면 `/list`(시안 web-W2-map-list · app-03a/03b/03c · dash-D1-main · dash-M1-layers).
 * 지도 전체 + 목록(데스크톱 왼쪽 유리 패널 440px · 모바일 아래 시트 반/전체). 계산은 옛 리스트와 같은 엔진(listupRun — useListupResult)이고
 * 겉모습·배치·문구만 바꾼다(확인 담기 CheckCart 최대 5곳·저장 v19 그대로). 옛 화면은 개발 모드 `?ui=v1`.
 * 지도(MapLibre)는 자료가 준비된 뒤 지연 묶음(ListMap)으로만 받는다 — `/` 입구 묶음 변화 없음.
 * 주소: 보기 설정 `type`(유형 탭)·`view=excluded`·선택 단지 `c=<url_id>`만 — 조건·금액은 넣지 않는다.
 */
import { Component, Suspense, lazy, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { toFitColor, type ListupColor } from '../../../engine/listup/color';
import { listupRun } from '../../../engine/listup/run';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { plainList as L, type LensPurpose } from '../../../copy/plainList';
import type { ExcludedItem, ListupData, ListupItem, ListupMoney, RelaxSuggestion } from '../../../engine/listup/types';
import type { MasterRow } from '../../../data/complexMaster';
import { INTAKE_KEYS, type IntakeFields, type IntakeKey } from '../../../domain/intakeStored';
import { revertIntakeTo } from '../../../lib/intakeStore';
import BottomSheet from '../../../ui/BottomSheet';
import Button from '../../../ui/Button';
import Chip from '../../../ui/Chip';
import GlassCard from '../../../ui/GlassCard';
import MobileTabBar from '../../../ui/MobileTabBar';
import MoreRow from '../../../ui/MoreRow';
import Segmented from '../../../ui/Segmented';
import StatusBadge from '../../../ui/StatusBadge';
import type { SheetSnap } from '../../../ui/sheetRules';
import { HOME_HREF } from '../../../ui/navItems';
import { applyRelax } from '../../listup/relaxApply';
import { CHECK_CART_MAX, addToCart, removeFromCart, type CheckCartItem } from '../../../domain/checkCart';
import { favoriteKey, favoriteKindOf } from '../../../store/favorites';
import { resolveDetail, targetIds } from './detailModel';
import { FIT_HEX, FitMoneyContext, fitPinFeatures } from './fitMapModel';
import { confirmCounts, useListupResult, useListupView } from '../../listup/useListup';
import { useAnalysisStore } from '../../../store/analysis';
import { PURPOSES, PURPOSE_LABEL, type Purpose } from '../../../domain/purpose';
import { askCondNames } from './askAiLink';
import { COURT_AUCTION_URL, TYPE_CHIPS, TYPES_PARAM, filterByTypes, parseTypes, typeCounts, type TypeChip } from './typeChips';
import OfficialLink from './OfficialLink';
import { useIsDesktop, type ViewportOverride } from '../useIsDesktop';
import { valuePlainText } from '../v2Values';
import {
  LAYERS_KEY,
  layerDefaults,
  LIFE_LAYER_IDS,
  LIST_LAYERS,
  SORT_KEYS,
  condLines,
  dongBounds,
  groupByDong,
  isGood as isGoodItem,
  matchOf,
  searchRows,
  budgetGroups,
  priceOnlyExcluded,
  sortKeyOf,
  type SortKey,
  cardTags,
  defaultLens,
  hasLocation,
  redevBadgeText,
  hasPermit,
  initialBounds,
  lensOrderOf,
  tabRule,
  type ListTab,
  lensLines,
  parseLayers,
  pinFeatures,
  reasonText,
  whyBullets,
  withSelected,
  withDetail,
  topBlocker,
  blockerHref,
  type LayerId,
  type LayerState,
  type LensOrder,
  LAYER_GROUPS,
  MAP_BASEMAPS,
  WMS_LAYER_IDS,
  moneyForLoanSwitch,
  type MapPrefs,
} from './listV2Model';
import { useMapPrefs } from './mapPrefs';
import { useWmsProbeState } from './wmsState';
import PriceCard from './PriceCard';
import { HelpTip } from '../HelpTip';
import { PRICE_COPY, pinPriceOf, priceView, sortPriceOf } from './priceView';
import './listV2.css';

const ListMap = lazy(() => import('./ListMap'));
type FlyTo = { bounds?: [[number, number], [number, number]]; center?: [number, number]; seq: number };
/** DS6 상세·담기 시트 — 열 때만 받는 묶음(D423·D424) */
const ListDetail = lazy(() => import('./ListDetail'));
const NoCondDetail = lazy(() => import('./NoCondDetail'));
const CartSheetV2 = lazy(() => import('./CartSheetV2'));
/** DS10 S12 레이어 패널 더 보기(패널을 열 때만) */
const LayerExtras = lazy(() => import('./LayerExtras'));
/** DS10 S12(D567) 사업·고시 보기 */
const PlanList = lazy(() => import('./PlanList'));
const PANEL_W_KEY = 'propedia-v2-panel-w';
const PANEL_W = { min: 360, base: 440, max: 640, step: 16 } as const;
export const preloadListExtras = (): Promise<unknown> => Promise.all([import('./ListDetail'), import('./CartSheetV2')]);

/** 처음 보이는 카드 수 · 더 보기 한 번에 */
export const LIST_FIRST = 30;
/** 내 조건 알약에 보이는 확인된 칸(순서) */
const PILL_KEYS: readonly IntakeKey[] = ['cash_band', 'area_m2', 'commute', 'must', 'property_types', 'use', 'household', 'move_in_by'];

/** WebGL이 없으면(시험 환경·아주 오래된 기기) 지도 없이 목록만 */
/** 목적별 규칙 순서(같은 출처 정적 파일 — 카드 장단점 한 줄에만) */
const PERSONA_RULES_URL = '/data/persona-rules.json';

const canMap = () => typeof window !== 'undefined' && (typeof window.WebGL2RenderingContext !== 'undefined' || typeof window.WebGLRenderingContext !== 'undefined');

export function tabOf(sp: URLSearchParams, fields: IntakeFields): ListTab {
  const dt = tabRule(fields);
  const t = sp.get('type');
  return (t === 'apt' || t === 'officetel') && t !== dt.hidden ? t : dt.tab;
}

/** 확인된 조건 → 쉬운 글(돈은 구간 이름 그대로) */
export function confirmedPills(fields: IntakeFields): string[] {
  const out: string[] = [];
  for (const k of PILL_KEYS) {
    const f = fields[k];
    if (!f?.confirmed || f.value === null || f.value === undefined) continue;
    const t = valuePlainText(k, f.value);
    if (t) out.push(t);
  }
  return out;
}

/** 저장값(이 기기에만) → 없으면 조건에 맞춘 기본값(D458 layerDefaults) */
function readLayers(fields: IntakeFields): LayerState {
  const defs = layerDefaults(fields);
  try {
    return parseLayers(typeof localStorage === 'undefined' ? null : localStorage.getItem(LAYERS_KEY), defs);
  } catch {
    return parseLayers(null, defs);
  }
}

class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <div className="v2l-map v2l-map--none" data-testid="list-map-failed" /> : this.props.children;
  }
}

/** 페르소나 규칙 순서(목적별 order) — 카드 장단점 한 줄에만. 받는 동안은 빈 표 */
function useLensOrder(): LensOrder {
  const [order, setOrder] = useState<LensOrder>(new Map());
  useEffect(() => {
    let alive = true;
    fetch(PERSONA_RULES_URL)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && setOrder(lensOrderOf(j)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return order;
}

/** 확인 담기(최대 5곳 — domain/checkCart 그대로, 이 기기에만). 옛 리스트 useCheckToggle과 같은 동작(D419) */
function useCartToggle() {
  const cart = useAnalysisStore((s) => s.checkCart);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(t);
  }, [notice]);
  const isChecked = useCallback((id: string) => cart.some((x) => x.cx_id === id), [cart]);
  /** DS6: 상세(빠진 단지·마스터 줄 포함)에서도 같은 함수 — 평형대는 맞는 평형대 첫 번째(없으면 빈 목록) */
  const toggleIds = useCallback((x: { cx_id: string; url_id: string; name: string; areas: string[] }) => {
    const st = useAnalysisStore.getState();
    if (st.checkCart.some((c) => c.cx_id === x.cx_id)) return st.setCheckCart(removeFromCart(st.checkCart, x.cx_id));
    const r = addToCart(st.checkCart, x, new Date().toISOString());
    if (r.ok) st.setCheckCart(r.cart);
    else if (r.reason === 'full') setNotice(L.cartFull);
  }, []);
  const toggle = useCallback((item: ListupItem) => toggleIds({ cx_id: item.cx_id, url_id: item.url_id, name: item.name, areas: item.fitAreas.slice(0, 1) }), [toggleIds]);
  return { isChecked, toggle, toggleIds, notice, setNotice };
}

// ── 카드 ──
/** DS10 S2 접힌 묶음(예산을 넘는 단지 · 가격을 모르는 단지) — 0곳이면 없음, 펼치면 20곳씩 */
function FoldGroup<T extends ListupItem>({ id, title, items, card }: { id: 'over' | 'unknown'; title: string; items: readonly T[]; card: (it: T) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(0);
  if (items.length === 0) return null;
  const shown = items.slice(0, LIST_FIRST * (n + 1));
  return (
    <section className="v2l-less" data-testid={`v2l-${id}`} data-open={open ? '1' : undefined}>
      <button type="button" className="v2l-less__head" aria-expanded={open} data-copy-role="disclosure" onClick={() => setOpen((v) => !v)} data-testid={`v2l-${id}-toggle`}>
        <span>{title}</span>
        <span className="v2l-less__act">{open ? L.lessClose : L.lessOpen}</span>
      </button>
      {open && (
        <>
          <ul className="v2l-cards">{shown.map(card)}</ul>
          {items.length > shown.length && (
            <Button variant="glass" size="sm" full onClick={() => setN((v) => v + 1)} data-testid={`v2l-${id}-more`}>
              {L.moreButton}
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function ListCard({ item, row, selected, onPick, color }: { item: ListupItem; row: MasterRow | undefined; selected: boolean; onPick: (cx: string) => void; color?: ListupColor }) {
  const fitMoney = useContext(FitMoneyContext);
  const noLoc = !hasLocation(row);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onPick(item.cx_id);
    }
  };
  return (
    <li className="v2l-card" data-selected={selected ? '1' : undefined} data-testid="v2l-card" data-cx={item.cx_id} data-group={item.priceGroup} data-good={isGoodItem(item) ? '1' : undefined} data-noloc={noLoc ? '1' : undefined} data-redev={redevBadgeText(row) ? '1' : undefined}>
      <div role="button" tabIndex={0} aria-pressed={selected} aria-label={item.name} className="v2l-card__hit" onClick={() => onPick(item.cx_id)} onKeyDown={onKey}>
        {/* DS10 S2 목록 카드 세 줄: ● 이름 n/m · 최근 실거래가 · 면적·거래 달(작은 회색). 추정 시세·태그·사업 배지는 상세로 */}
        <PriceCard compact name={item.name} price={priceView(row, item.fitAreas)} match={matchOf(item)} matchDetail={condLines(item).join('\n')} color={color ?? toFitColor(item, fitMoney)} />
      </div>
    </li>
  );
}

/** 고른 단지 카드(데스크톱 팝오버 · 모바일 아래 카드) */
function SelectedCard({
  item,
  row,
  today,
  lens,
  order,
  regOn,
  checked,
  onCheck,
  onDetail,
}: {
  item: ListupItem;
  row: MasterRow | undefined;
  today: string;
  lens: LensPurpose;
  order: LensOrder;
  regOn: boolean;
  checked: boolean;
  onCheck: () => void;
  onDetail: () => void;
}) {
  const lines = lensLines(item, row, lens, order);
  const fitMoney = useContext(FitMoneyContext);
  const m = matchOf(item);
  const some = m.total > 0 && m.met < m.total;
  void today;
  return (
    <GlassCard pad="sm" className="v2l-sel" data-testid="v2l-selected-card" data-cx={item.cx_id}>
      <PriceCard name={item.name} price={priceView(row, item.fitAreas)} match={m} matchDetail={condLines(item).join('\n')} tags={cardTags(item, row)} badge={redevBadgeText(row)} color={toFitColor(item, fitMoney)} />
      {regOn && hasPermit(row) && (
        <div data-testid="v2l-reg">
          <MoreRow status="no" title={L.regBadge} bullets={L.more.reg} />
        </div>
      )}
      {(lines.good || lines.bad) && (
        <div className="v2l-lens-lines" data-testid="v2l-lens-lines" data-lens={lens}>
          {lines.good && <p data-copy="card-line">👍 {lines.good}</p>}
          {lines.bad && <p data-copy="card-line">⚠️ {lines.bad}</p>}
        </div>
      )}
      {(some || item.unknownCount > 0) && (
        <div data-testid="v2l-why">
          <MoreRow status="unknown" title={some ? m.text : L.unknownCount(item.unknownCount)} bullets={whyBullets(item)} />
        </div>
      )}
      <div className="v2l-sel__btns">
        <Button variant="glass" size="sm" onClick={onCheck} aria-pressed={checked} data-testid="v2l-cart-toggle">
          {checked ? L.cartAdded : L.cartAdd}
        </Button>
        <Button variant="primary" size="sm" onClick={onDetail} data-testid="v2l-detail">
          {L.detail}
        </Button>
      </div>
    </GlassCard>
  );
}

// ── 목록 패널 내용(데스크톱 패널 · 모바일 전체 시트 같은 내용) ──
function ListBody({
  items,
  over,
  excluded,
  relax,
  rows,
  tab,
  tabs,
  onTab,
  view,
  selectedCx,
  onPick,
  onRelax,
  showTitle,
  onDong,
  onSearchPick,
  onPlan,
  today,
}: {
  /** DS10 S9 신축 판정 기준일 */
  today: string;
  items: readonly ListupItem[];
  /** DS10 S2 가격 때문에만 빠진 단지(예산 없이 돌린 같은 엔진 결과 — n/m 포함) */
  over: readonly ListupItem[];
  excluded: readonly ExcludedItem[];
  relax: readonly RelaxSuggestion[];
  rows: ReadonlyMap<string, MasterRow>;
  tab: ListTab;
  tabs: { value: ListTab; label: string; srSuffix?: string }[];
  onTab: (t: ListTab) => void;
  view: 'list' | 'excluded';
  selectedCx: string | null;
  onPick: (cx: string) => void;
  onRelax: ((id: string) => void) | null;
  showTitle: boolean;
  /** 동별 보기의 지도 단추 — 그 동 단지 범위로 지도 이동 */
  onDong: (items: readonly ListupItem[]) => void;
  /** 검색에서 고른 단지(조건 밖 단지 포함) */
  onSearchPick: (row: MasterRow) => void;
  /** DS10 S12(D567) 사업·고시 줄 "지도에서 보기" */
  onPlan?: (center: [number, number]) => void;
}) {
  // 더 보기 수는 탭·보기가 바뀌면 처음부터(부르는 쪽이 key로 새로 만듦)
  const [more, setMore] = useState(0);
  const fitMoney = useContext(FitMoneyContext);
  const [closedDongs, setClosedDongs] = useState<ReadonlySet<string>>(new Set());
  const [sp, setSp] = useSearchParams();
  // 보기 설정(정렬·단지별/동별)은 주소에 — 조건·금액은 넣지 않는다
  const sort: SortKey = sortKeyOf(sp.get('sort'));
  const group: 'cx' | 'dong' | 'plan' = sp.get('group') === 'dong' ? 'dong' : sp.get('group') === 'plan' ? 'plan' : 'cx';
  const setParam = (k: string, v: string | null) => {
    const q = new URLSearchParams(sp);
    if (v) q.set(k, v);
    else q.delete(k);
    setSp(q, { replace: true });
  };
  const toggleDong = (bjd: string) =>
    setClosedDongs((cur) => {
      const n = new Set(cur);
      if (n.has(bjd)) n.delete(bjd);
      else n.add(bjd);
      return n;
    });
  // DS10 S9(D537) 살펴볼 유형 칩 — 고른 유형만 보이게 좁힘(판정·순서는 그대로, 주소 types=)
  const chips = useMemo(() => parseTypes(sp.get(TYPES_PARAM)), [sp]);
  const counts = useMemo(() => typeCounts([...items, ...over], rows, today), [items, over, rows, today]);
  const toggleChip = (c: TypeChip) => setParam(TYPES_PARAM, (chips.includes(c) ? chips.filter((x) => x !== c) : [...chips, c]).join(',') || null);
  const shownItems = useMemo(() => filterByTypes(items, rows, chips, today), [items, rows, chips, today]);
  const shownOver = useMemo(() => filterByTypes(over, rows, chips, today), [over, rows, chips, today]);
  // DS10 S2: 예산 묶음(엔진 가격 묶음 그대로) — 예산이 없으면 한 목록
  const groups = useMemo(() => budgetGroups(shownItems, shownOver, sort, (it) => sortPriceOf(rows.get(it.cx_id), it.fitAreas)), [shownItems, shownOver, sort, rows]);
  const sorted = groups.all;
  const head = groups.grouped ? groups.fit : groups.all;
  const headShown = head.slice(0, LIST_FIRST * (more + 1));
  const toView = (v: 'list' | 'excluded') => {
    const q = new URLSearchParams(sp);
    if (v === 'excluded') q.set('view', 'excluded');
    else q.delete('view');
    q.delete('c');
    const s = q.toString();
    return s ? `?${s}` : '?';
  };
  if (view === 'excluded')
    return (
      <div className="v2l-body" data-testid="v2l-excluded">
        <div className="v2l-head">
          <h1 className="v2l-title">{L.excludedTitle(excluded.length)}</h1>
          <Link to={toView('list')} className="v2l-link" data-testid="v2l-excluded-back">
            {L.excludedBack}
          </Link>
        </div>
        <ul className="v2l-cards">
          {excluded.slice(0, LIST_FIRST * (more + 1)).map((x) => (
            <li key={x.cx_id} className="v2l-xrow" data-testid="v2l-xrow" data-cx={x.cx_id} data-reason={x.reasons[0]?.code}>
              <GlassCard pad="sm" radius="small">
                <p className="v2l-xrow__name" data-copy="card-line" data-role="name">
                  {x.name}
                </p>
                {x.reasons[0] && (
                  <p className="v2l-xrow__why" data-copy="card-line">
                    {reasonText(x.reasons[0].code)}
                  </p>
                )}
              </GlassCard>
            </li>
          ))}
        </ul>
        {excluded.length > LIST_FIRST * (more + 1) && (
          <Button variant="glass" size="sm" full onClick={() => setMore((n) => n + 1)}>
            {L.moreButton}
          </Button>
        )}
      </div>
    );
  // 예산을 넘는 단지는 지도와 같은 빨강(엔진이 가격으로 뺀 단지 — toFitColor가 빠진 단지를 빨강으로 보는 것과 같은 뜻)
  const card = (it: ListupItem, color?: ListupColor) => <ListCard key={it.cx_id} item={it} row={rows.get(it.cx_id)} selected={selectedCx === it.cx_id} onPick={onPick} color={color} />;
  return (
    <div className="v2l-body" data-testid="v2l-list">
      <SearchBox rows={rows} items={items} excluded={excluded} onPick={onSearchPick} />
      {showTitle && (
        <div className="v2l-head">
          {/* DS10 S11(D540) 개수는 바로 아래 탭(아파트 n · 오피스텔 m)이 보여 줘 제목 글은 읽기 프로그램에 */}
          <h1 className="v2l-title pb-sr" data-testid="v2l-count">
            {L.count(items.length)}
          </h1>
        </div>
      )}
      {tabs.length > 1 && (
        <Segmented
          label={L.tabsLabel}
          value={tab}
          onChange={onTab}
          options={tabs}
        />
      )}
      {/* DS10 2절: 예산이 없을 때만 한 줄 안내(/pro 예산 넣기 띠) */}
      {!fitMoney && (
        <p className="v2l-budgethint" data-testid="v2l-budget-hint">
          {L.budgetHint} ·{' '}
          <Link to="/profile" className="v2l-link" data-testid="v2l-budget-go">
            {L.budgetHintGo}
          </Link>
        </p>
      )}
      {/* DS10 S11(D540) 살펴볼 유형은 접힌 채(고른 유형이 있으면 펼침) — 처음 보이는 글은 제목 한 줄 */}
      <details className="v2l-types" aria-label={L.typesTitle} data-testid="v2l-types" open={chips.length > 0 || undefined}>
        <summary className="v2l-types__title" data-copy="box-title" data-copy-role="disclosure" data-testid="v2l-types-toggle">
          {L.typesTitle}
          {chips.length > 0 ? ` ${chips.length}` : ''}
        </summary>
        <div className="v2l-types__chips">
          {TYPE_CHIPS.map((c) => (
            <span key={c} className="v2l-types__chip" data-testid={`v2l-type-${c}`} data-on={chips.includes(c) ? '1' : undefined}>
              <Chip selected={chips.includes(c)} disabled={counts[c] === 0 && !chips.includes(c)} onToggle={() => toggleChip(c)}>
                {L.types[c]}
              </Chip>
              <span className="v2l-types__n" data-copy="meta">
                {L.typesCount(counts[c])}
              </span>
            </span>
          ))}
        </div>
        {chips.length > 0 && shownItems.length + shownOver.length === 0 && (
          <p className="v2l-types__none" data-copy="meta" data-testid="v2l-types-empty">
            {L.typesEmpty}
          </p>
        )}
      </details>
      <div className="v2l-tools">
        <Segmented label={L.groupLabel} value={group} onChange={(g) => setParam('group', g === 'cx' ? null : g)} options={(['cx', 'dong', 'plan'] as const).map((g) => ({ value: g, label: L.group[g] }))} />
        <label className="v2l-sortsel">
          <span className="pb-sr">{L.sortTitle}</span>
          <select value={sort} onChange={(e) => setParam('sort', e.target.value === 'match' ? null : e.target.value)} data-testid="v2l-sort">
            {SORT_KEYS.map((k) => (
              <option key={k} value={k}>
                {L.sort[k]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {items.length === 0 && relax.length > 0 && (
        <section className="v2l-relax" data-testid="v2l-relax">
          <h2 className="v2l-relax__title">{L.relaxTitle}</h2>
          <ul>
            {relax.map((s) => (
              <li key={s.id} className="v2l-relax__row">
                <span data-copy="card-line">{s.sentence}</span>
                <Button variant="glass" size="sm" disabled={!onRelax} onClick={() => onRelax?.(s.id)} data-testid={`v2l-relax-${s.id}`}>
                  {L.relaxApply}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {group === 'plan' ? (
        <Suspense fallback={null}>
          <PlanList onFocus={(c) => onPlan?.(c)} />
        </Suspense>
      ) : group === 'dong' ? (
        <div className="v2l-dongs" data-testid="v2l-dongs">
          {groupByDong(sorted).map((g) => {
            const open = !closedDongs.has(g.bjd);
            // DS10 S2 동별 머리: 경로 "강남구 전체 › ○○동" + 색 점별 개수(지도 유리 상자와 같은 셈 — toFitColor)
            const cnt = { green: 0, blue: 0, yellow: 0 };
            for (const it of g.items) {
              const c = toFitColor(it, fitMoney);
              if (c === 'green' || c === 'blue' || c === 'yellow') cnt[c] += 1;
            }
            return (
              <section key={g.bjd} className="v2l-dong" data-testid="v2l-dong" data-bjd={g.bjd}>
                <div className="v2l-dong__head">
                  <button type="button" className="v2l-dong__toggle" aria-expanded={open} data-copy-role="disclosure" onClick={() => toggleDong(g.bjd)} data-testid="v2l-dong-toggle">
                    <span className="v2l-dong__path" data-copy="meta">
                      {L.dongPathRoot} ›
                    </span>
                    <span className="v2l-dong__name" data-role="name">
                      {g.dong}
                    </span>
                    <span className="v2l-dong__dots" role="img" aria-label={L.dongCountsLabel(cnt.green, cnt.blue, cnt.yellow)} data-testid="v2l-dong-dots">
                      {(['green', 'blue', 'yellow'] as const).map((c) => (
                        <span key={c} data-color={c} data-zero={cnt[c] === 0 ? '1' : undefined}>
                          <i style={{ background: FIT_HEX[c] }} aria-hidden="true" />
                          {cnt[c]}
                        </span>
                      ))}
                    </span>
                  </button>
                  <button type="button" className="v2l-round v2l-dong__map" aria-label={L.dongMap(g.dong)} onClick={() => onDong(g.items)} data-testid="v2l-dong-map">
                    <span aria-hidden="true">⌖</span>
                  </button>
                </div>
                {open && <ul className="v2l-cards">{g.items.map((it) => card(it))}</ul>}
              </section>
            );
          })}
        </div>
      ) : (
        <>
          <section className="v2l-good" data-testid="v2l-good" data-grouped={groups.grouped ? '1' : undefined}>
            <h2 className="v2l-sec__title">{groups.grouped ? L.fitTitle(head.length) : L.allTitle(head.length)}</h2>
            <ul className="v2l-cards" data-testid="v2l-cards">
              {groups.grouped && head.length === 0 && (groups.over.length > 0 || groups.unknown.length > 0) && <NoAllNotice excluded={excluded} />}
              {headShown.map((it) => card(it))}
            </ul>
            {head.length > headShown.length && (
              <Button variant="glass" size="sm" full onClick={() => setMore((n) => n + 1)} data-testid="v2l-more">
                {L.moreButton}
              </Button>
            )}
          </section>
          {groups.grouped && (
            <>
              <FoldGroup id="over" title={L.overTitle(groups.over.length)} items={groups.over} card={(it) => card(it, 'red')} />
              <FoldGroup id="unknown" title={L.unknownTitle(groups.unknown.length)} items={groups.unknown} card={(it) => card(it)} />
            </>
          )}
        </>
      )}
      {excluded.length > 0 && (
        <Link to={toView('excluded')} className="v2l-link v2l-link--block" data-testid="v2l-excluded-open">
          {L.excludedOpen(excluded.length)} ›
        </Link>
      )}
      {/* DS10 S9(D537) 경매 안내 카드 1장 — 법원경매정보 첫 화면 링크만(목록·검색 주소를 만들지 않음) */}
      <GlassCard pad="sm" radius="small" className="v2l-auction" data-testid="v2l-auction">
        <h2 className="v2l-auction__title" data-copy="box-title">
          {L.auctionTitle}
        </h2>
        <p className="v2l-auction__line" data-copy="meta">
          {L.auctionLine} <OfficialLink url={COURT_AUCTION_URL} text={L.auctionLink} testId="v2l-auction-link" />
        </p>
      </GlassCard>
    </div>
  );
}

/** DS5-1 D 단지 검색(조건 밖 단지 포함, 최대 8개) — 검색어는 이 칸에만(주소·기록·이벤트에 남기지 않음) */
function SearchBox({ rows, items, excluded, onPick }: { rows: ReadonlyMap<string, MasterRow>; items: readonly ListupItem[]; excluded: readonly ExcludedItem[]; onPick: (row: MasterRow) => void }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const hits = useMemo(() => searchRows(q, rows.values()), [q, rows]);
  const byCx = useMemo(() => new Map(items.map((x) => [x.cx_id, x])), [items]);
  const out = useMemo(() => new Set(excluded.map((x) => x.cx_id)), [excluded]);
  const pick = (r: MasterRow) => {
    setQ('');
    onPick(r);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!hits.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % hits.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a - 1 + hits.length) % hits.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(hits[active] ?? hits[0]!);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setQ('');
    }
  };
  return (
    <div className="v2l-search" data-testid="v2l-search">
      <input
        type="search"
        className="v2l-search__input"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKey}
        placeholder={L.searchLabel}
        aria-label={L.searchLabel}
        role="combobox"
        aria-expanded={q.trim() !== ''}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        data-testid="v2l-search-input"
      />
      {q.trim() !== '' && (
        <ul id={listId} role="listbox" className="v2l-search__list" aria-label={L.searchLabel}>
          {hits.length === 0 && (
            <li className="v2l-search__none" role="option" aria-selected={false} aria-disabled="true">
              {L.searchNone}
            </li>
          )}
          {hits.map((r, i) => {
            const it = byCx.get(r.cx_id);
            const m = it ? matchOf(it) : null;
            const pv = priceView(r, it?.fitAreas ?? []);
            return (
              <li key={r.cx_id} role="option" aria-selected={i === active} className="v2l-search__row" data-testid="v2l-search-row" data-cx={r.cx_id} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(r)}>
                <span className="v2l-search__name" data-role="name">
                  {r.name}
                </span>
                <span className="v2l-search__sub">{pv.main ?? PRICE_COPY.none}</span>
                {m?.badge ? (
                  <span className="v2mm__badge" data-badge="match" data-tone={m.tone}>
                    {m.badge}
                  </span>
                ) : (
                  out.has(r.cx_id) && (
                    <span className="v2l-search__out" data-badge="tag">
                      {L.searchOutside}
                    </span>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** DS6 P1: "모두 맞아요"가 0곳이면 구분선 대신 안내 한 줄 + 가장 많이 막는 조건 칩 하나(숫자 없음 — 그 조건을 고치는 줄로) */
function NoAllNotice({ excluded }: { excluded: readonly ExcludedItem[] }) {
  const top = topBlocker(excluded);
  return (
    <li className="v2l-divider v2l-noall" data-testid="v2l-noall" data-blocker={top ?? undefined}>
      <p className="v2l-divider__title">{L.noAll}</p>
      {top && (
        <Link to={blockerHref(top)} className="v2l-noall__chip" data-chip="" data-testid="v2l-blocker">
          {L.blocker[top]} ›
        </Link>
      )}
    </li>
  );
}

// ── 레이어 목록 · 누구 기준? ──
const ICON_OF = new Map(LIST_LAYERS.map((l) => [l.id, l.icon] as const));
/** DS10 S5(D532) 레이어 패널 — /pro 레이어 탭처럼 묶음별(단지·규제·교통·학교·생활·개발 계획·공식 지도) + 맨 아래 배경 지도 */
function LayerList({ layers, onToggle, tiles, prefs, onPrefs }: { layers: LayerState; onToggle: (id: LayerId) => void; tiles?: boolean; prefs?: MapPrefs; onPrefs?: (p: Partial<MapPrefs>) => void }) {
  const wms = useWmsProbeState(WMS_LAYER_IDS.some((id) => layers[id]));
  return (
    <div className={tiles ? 'v2l-layers v2l-layers--tiles' : 'v2l-layers'} data-testid="v2l-layers">
      {LAYER_GROUPS.map((g) => (
        <section key={g.id} className="v2l-lgroup" data-testid={`v2l-lgroup-${g.id}`}>
          <h3 className="v2l-lgroup__t" data-copy="box-title">
            {L.layerGroups[g.id]}
          </h3>
          <ul className="v2l-lgroup__list">
            {g.layers.map((id) => (
              <li key={id}>
                <button type="button" aria-pressed={layers[id]} className="v2l-layer" data-on={layers[id] ? '1' : undefined} onClick={() => onToggle(id)} data-testid={`v2l-layer-${id}`}>
                  <span aria-hidden="true">{ICON_OF.get(id)}</span>
                  {L.layers[id]}
                </button>
              </li>
            ))}
          </ul>
          {L.layerGroupNote[g.id] && (
            <p className="v2l-layers__note" data-copy="meta">
              {L.layerGroupNote[g.id]}
            </p>
          )}
          {g.id === 'life' && LIFE_LAYER_IDS.some((id) => layers[id]) && (
            <p className="v2l-layers__note" data-copy="meta" data-testid="v2l-layers-zoom">
              {L.layersZoomNote}
            </p>
          )}
          {g.id === 'official' && WMS_LAYER_IDS.some((id) => layers[id]) && wms.state !== 'ready' && (
            <p className="v2l-layers__note" data-copy="meta" data-testid="v2l-wms-state" data-state={wms.state}>
              {wms.state === 'pending' ? L.wmsPending : L.wmsChecking}
              {wms.state === 'pending' && (
                <button type="button" className="v2l-link" onClick={wms.retry} data-testid="v2l-wms-retry">
                  {L.wmsRetry}
                </button>
              )}
            </p>
          )}
        </section>
      ))}
      {prefs && onPrefs && (
        <Suspense fallback={null}>
          <LayerExtras layers={layers} prefs={prefs} onPrefs={onPrefs} />
        </Suspense>
      )}
      {prefs && onPrefs && (
        <section className="v2l-lgroup" data-testid="v2l-lgroup-basemap">
          <h3 className="v2l-lgroup__t" data-copy="box-title">
            {L.basemapTitle}
          </h3>
          <div className="v2l-lgroup__list" role="radiogroup" aria-label={L.basemapTitle}>
            {MAP_BASEMAPS.map((b) => (
              <button key={b} type="button" role="radio" aria-checked={prefs.basemap === b} className="v2l-layer" data-on={prefs.basemap === b ? '1' : undefined} onClick={() => onPrefs({ basemap: b })} data-testid={`v2l-basemap-${b}`}>
                {L.basemaps[b]}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * DS10 S9(D537) 상단 `내 목적 ✎` — v5.2 목적 4가지(무주택 실수요자·갈아타기 1주택자·원정 투자자·아직 안 정함, store purpose — 이 기기에만).
 * 목적은 카드 장단점 줄 순서·상세 "나에게 중요한 것" 순서만 바꾼다(맞춤 판정·목록 순서는 그대로, D171). 아직 안 정함이면 질문 답으로 정한 기준(defaultLens).
 */
function LensBar({ purpose, onPurpose, filled }: { purpose: Purpose; onPurpose: (p: Purpose) => void; filled: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="v2l-lens" data-testid="v2l-lens" data-purpose={purpose}>
      <button type="button" className="v2l-purpose" aria-expanded={open} data-copy-role="disclosure" onClick={() => setOpen((o) => !o)} data-testid="v2l-purpose">
        {L.purposeButton}
        <span className="v2l-pencil" aria-hidden="true" />
      </button>
      {/* DS10 S12-4(D574) 옛 '내 조건 n/36' → 고른 조건 수 / 새 흐름 조건 칸 수, 누르면 조건 목록(`/profile`) */}
      <Link to="/profile" className="v2l-condchip" data-chip="" aria-label={`${L.condChipName} ${filled}/${INTAKE_KEYS.length}`} data-testid="v2l-cond-chip">
        {L.condChip} <span data-role="name">{`${filled}/${INTAKE_KEYS.length}`}</span>
      </Link>
      {/* DS10 S11(D540) 목적을 정하지 않았으면 "아직 안 정함"은 읽기 프로그램에만(정하면 그 이름이 보임) */}
      <span className={`v2l-purpose__now${purpose === 'unset' ? ' pb-sr' : ''}`} data-copy="meta" data-testid="v2l-purpose-now">
        {PURPOSE_LABEL[purpose]}
      </span>
      {open && (
        <div className="v2l-lens__chips" role="radiogroup" aria-label={L.purposeGroup} data-testid="v2l-purpose-pick">
          {PURPOSES.map((p) => (
            <span key={p} data-testid={`v2l-purpose-${p}`}>
              <Chip
                selected={purpose === p}
                onToggle={() => {
                  onPurpose(p);
                  setOpen(false);
                }}
              >
                {PURPOSE_LABEL[p]}
              </Chip>
            </span>
          ))}
        </div>
      )}
      {/* DS10 S11(D540) "보는 기준만 바뀌어요" 안내는 "?" 안으로(처음 보이는 글은 목적 이름만) */}
      <HelpTip title={L.lensNote} bullets={L.more.lens} testId="v2l-lens-help" inline />
    </div>
  );
}

function Legend({ layers }: { layers: LayerState }) {
  if (!layers.reg) return null;
  return (
    <div className="v2l-legend" data-testid="v2l-legend">
      {/* DS10 S11(D540) 범례는 짧은 이름(긴 문장은 마우스 올림·읽기 프로그램에) */}
      <span title={L.legendReg}>
        <i className="v2l-legend__reg" aria-hidden="true" />
        <span aria-hidden="true">{L.legendRegShort}</span>
        <span className="pb-sr">{L.legendReg}</span>
      </span>
    </div>
  );
}

function UndoToast({ onUndo }: { onUndo: () => void }) {
  return (
    <div className="v2l-toast" role="status" data-testid="v2l-undo-toast">
      <span>{L.changed}</span>
      <button type="button" onClick={onUndo} data-testid="v2l-undo">
        {L.undo}
      </button>
    </div>
  );
}

export interface ListV2ViewProps {
  items: readonly ListupItem[];
  excluded: readonly ExcludedItem[];
  relax: readonly RelaxSuggestion[];
  rows: ReadonlyMap<string, MasterRow>;
  today: string;
  fields: IntakeFields;
  money: ListupMoney | null;
  data: ListupData | null;
  viewport?: ViewportOverride;
  /** 시험: 지도 자리를 그리지 않음 */
  noMap?: boolean;
  initialSnap?: SheetSnap;
  initialLayerSheet?: boolean;
  /** DS10 S5 대출을 넣었는지(대출 더해 보기 스위치를 보일지 — 스위치를 꺼도 참) */
  loanAvailable?: boolean;
}

/** DS9 R1 카드·고른 카드의 색 점이 지도와 같은 돈 구간으로 판정하게(브라우저 안에서만) */
export function ListV2View(props: ListV2ViewProps) {
  return (
    <FitMoneyContext.Provider value={props.money}>
      <ListV2ViewInner {...props} />
    </FitMoneyContext.Provider>
  );
}

function ListV2ViewInner({ items: allItems, excluded: allExcluded, relax, rows, today, fields, money, data, viewport, noMap = false, initialSnap = 'half', initialLayerSheet = false, loanAvailable = !!money?.loan }: ListV2ViewProps) {
  const desktop = useIsDesktop(viewport);
  const [prefs, setPrefs] = useMapPrefs();
  const [sp, setSp] = useSearchParams();
  const tab = tabOf(sp, fields);
  const dt = tabRule(fields);
  const view: 'list' | 'excluded' = sp.get('view') === 'excluded' ? 'excluded' : 'list';
  const items = useMemo(() => allItems.filter((x) => x.type === tab), [allItems, tab]);
  const excluded = useMemo(() => allExcluded.filter((x) => x.type === tab), [allExcluded, tab]);
  // DS10 S2 예산을 넘는 단지: 가격 때문에만 빠진 단지를 예산 없이 같은 엔진으로 한 번 더 돌려 n/m을 얻음(새 판정 코드 없음 · 돈 값은 브라우저 안)
  const over = useMemo(() => {
    const ids = priceOnlyExcluded(excluded);
    if (!money || !data || ids.size === 0) return [];
    return listupRun({ fields, money: null }, data, {}).items.filter((x) => ids.has(x.cx_id));
  }, [excluded, money, data, fields]);
  const tabs = (['apt', 'officetel'] as const)
    .filter((t) => t !== dt.hidden)
    // DS10 S11(D540) 탭에는 이름만(개수는 바로 아래 묶음 머리 "예산 안 n곳"이 보여 줌 — 탭 개수는 읽기 프로그램에)
    .map((t) => ({ value: t, label: L.tabs[t], srSuffix: L.typesCount(allItems.filter((x) => x.type === t).length) }));
  const selUrl = sp.get('c');
  const selected = selUrl ? (items.find((x) => x.url_id === selUrl) ?? null) : null;
  const selRow = selected ? rows.get(selected.cx_id) : undefined;
  const pins = useMemo(() => pinFeatures(items, rows), [items, rows]);
  // DS9 R1 지도 점 = 남은 단지 + 빠진 단지, 색은 신호등 한 함수(toFitColor) — 가까이 경계·가격 글씨, 멀리 초록·파랑 점
  const fitPins = useMemo(() => fitPinFeatures(items, excluded, rows, money, hasPermit, today), [items, excluded, rows, money, today]);
  const bounds = useMemo(() => initialBounds(pins.features), [pins]);
  const [userLayers, setLayers] = useState<LayerState>(() => readLayers(fields));
  // DS10 S9(D537) 목적(store — 이 기기에만)이 있으면 그것, 아직 안 정함이면 질문 답으로 정한 기준
  const purpose = useAnalysisStore((s) => s.purpose);
  const setPurpose = useAnalysisStore((s) => s.setPurpose);
  const lens: LensPurpose = purpose !== 'unset' ? purpose : defaultLens(fields);
  // DS10 S10(D539) 내 AI에게 묻기 글의 조건 이름(돈 제외) — 남은 단지는 모두 같은 조건으로 판정되므로 첫 단지의 조건 줄
  const askConds = useMemo(() => askCondNames(allItems[0]?.conds ?? []), [allItems]);
  const order = useLensOrder();
  const [snap, setSnap] = useState<SheetSnap>(initialSnap);
  const [layerSheet, setLayerSheet] = useState(initialLayerSheet);
  const [layerBoxOpen, setLayerBoxOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  // DS10 S12(D565) 데스크톱 목록 패널 너비(360~640px, 이 기기에만 — localStorage)
  const [panelW, setPanelW] = useState(() => {
    try {
      const v = Number(localStorage.getItem(PANEL_W_KEY));
      return v >= PANEL_W.min && v <= PANEL_W.max ? v : PANEL_W.base;
    } catch {
      return PANEL_W.base;
    }
  });
  const savePanelW = (w: number) => {
    const v = Math.max(PANEL_W.min, Math.min(PANEL_W.max, Math.round(w)));
    setPanelW(v);
    try {
      localStorage.setItem(PANEL_W_KEY, String(v));
    } catch {
      /* 저장 못 해도 이 화면에서는 바뀜 */
    }
  };
  const startResize = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const x0 = e.clientX;
    const w0 = panelW;
    const move = (ev: PointerEvent) => savePanelW(w0 + ev.clientX - x0);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const [toast, setToast] = useState(false);
  /** DS10 보충 2(D538) 좁은 창에서 지도 구역 카드가 열려 있는 동안 상세 시트를 낮게 */
  const [zoneCard, setZoneCard] = useState(false);
  /** DS5-1 D 지도 이동 요청(동 범위·검색 단지) — seq가 바뀔 때마다 한 번 */
  const [flyTo, setFlyTo] = useState<FlyTo | null>(null);
  const { isChecked, toggle, toggleIds, notice, setNotice } = useCartToggle();
  const cart = useAnalysisStore((s) => s.checkCart);
  const favorites = useAnalysisStore((s) => s.favorites);
  const pills = confirmedPills(fields);
  const filledCount = INTAKE_KEYS.filter((k) => fields[k] && fields[k]!.value !== null && fields[k]!.value !== undefined).length;
  const listRef = useRef<HTMLDivElement | null>(null);
  // DS10 S12(D555) 찜한 단지 — 지도 점 둘레 고리 · "찜한 단지만 보기"
  const watched = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);
  const mapPins = useMemo(() => (prefs.watchOnly ? { ...fitPins, features: fitPins.features.filter((f) => watched.has(f.properties.cx)) } : fitPins), [prefs.watchOnly, fitPins, watched]);
  // DS10 S12(D559) 동별 보기: 동 머리 지도 단추 → 그 동 강조 · 지도를 멈추면 가운데 동 묶음으로 목록이 따라감
  const dongView = sp.get('group') === 'dong';
  const [focusDong, setFocusDong] = useState<string | null>(null);
  const onCenterDong = useCallback((code: string | null) => {
    const box = listRef.current;
    if (!box) return;
    for (const el of box.querySelectorAll('[data-bjd][data-now]')) el.removeAttribute('data-now');
    const el = code ? box.querySelector<HTMLElement>(`[data-bjd="${CSS.escape(code)}"]`) : null;
    el?.setAttribute('data-now', '1');
    el?.scrollIntoView?.({ block: 'nearest' });
  }, []);
  const shownFocusDong = dongView ? focusDong : null;
  // DS10 S12(D554) 자동 레이어: 단지를 고른 동안만 내 조건에 맞는 레이어(layerDefaults 표)를 더해 보여 줌 — 저장한 레이어는 그대로,
  // 고르기를 풀면 자동으로 더한 것만 사라짐. 그 사이 사람이 끈 자동 칸은 그 단지에서는 다시 켜지 않음(autoSkip, 단지 id로 묶음)
  const [autoSkip, setAutoSkip] = useState<{ cx: string | null; ids: LayerId[] }>({ cx: null, ids: [] });
  const autoIds = useMemo(() => {
    if (!selected || !prefs.autoLayers) return [] as LayerId[];
    const want = layerDefaults(fields);
    const skip = autoSkip.cx === selected.cx_id ? autoSkip.ids : [];
    return (Object.keys(want) as LayerId[]).filter((id) => want[id] && !userLayers[id] && id !== 'complex' && id !== 'area' && !skip.includes(id));
  }, [selected, prefs.autoLayers, fields, userLayers, autoSkip]);
  const layers = useMemo<LayerState>(() => (autoIds.length ? { ...userLayers, ...Object.fromEntries(autoIds.map((id) => [id, true])) } : userLayers), [userLayers, autoIds]);
  const setQuery = useCallback((next: string) => setSp(new URLSearchParams(next.replace(/^\?/, '')), { replace: true }), [setSp]);
  // DS6-1 상세(`?c=&d=1`) — 리스트에 남은 단지·빠진 단지·마스터 줄 어느 것이든 연다(직접 접속 포함)
  const nav = useNavigate();
  const loc = useLocation();
  const detailOpen = sp.get('d') === '1';
  const detailTarget = useMemo(() => (detailOpen ? resolveDetail(selUrl, allItems, allExcluded, rows) : null), [detailOpen, selUrl, allItems, allExcluded, rows]);
  const lastFocus = useRef<HTMLElement | null>(null);
  const openDetail = useCallback(
    (urlId: string) => {
      lastFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setSp(new URLSearchParams(withDetail(`?${sp.toString()}`, urlId).replace(/^\?/, '')), { state: { v2d: 1 } });
    },
    [setSp, sp],
  );
  const closeDetail = useCallback(() => {
    if ((loc.state as { v2d?: number } | null)?.v2d) nav(-1);
    else setQuery(withDetail(`?${sp.toString()}`, null));
  }, [loc.state, nav, sp, setQuery]);
  // 닫히면 눌렀던 자리(카드·버튼)로 포커스를 돌려준다(없으면 목록의 그 카드)
  const wasOpen = useRef(detailOpen);
  useEffect(() => {
    if (wasOpen.current && !detailOpen) {
      const back = lastFocus.current?.isConnected ? lastFocus.current : selected ? listRef.current?.querySelector<HTMLElement>(`[data-cx="${CSS.escape(selected.cx_id)}"] .v2l-card__hit`) : null;
      back?.focus();
    }
    wasOpen.current = detailOpen;
  }, [detailOpen, selected]);
  const [cartOpen, setCartOpen] = useState(false);
  const pillRef = useRef<HTMLButtonElement | null>(null);
  const [removed, setRemoved] = useState<{ item: CheckCartItem; at: number } | null>(null);
  useEffect(() => {
    if (!removed) return;
    const t = setTimeout(() => setRemoved(null), 3000);
    return () => clearTimeout(t);
  }, [removed]);
  const removeFromSheet = (cx: string) => {
    const st = useAnalysisStore.getState();
    const at = st.checkCart.findIndex((c) => c.cx_id === cx);
    if (at < 0) return;
    setRemoved({ item: st.checkCart[at]!, at });
    st.setCheckCart(removeFromCart(st.checkCart, cx));
  };
  const undoRemove = () => {
    const st = useAnalysisStore.getState();
    if (removed && !st.checkCart.some((c) => c.cx_id === removed.item.cx_id) && st.checkCart.length < CHECK_CART_MAX) {
      const next = [...st.checkCart];
      next.splice(Math.min(removed.at, next.length), 0, removed.item);
      st.setCheckCart(next);
    }
    setRemoved(null);
  };
  const closeCart = useCallback(() => {
    setCartOpen(false);
    requestAnimationFrame(() => pillRef.current?.focus());
  }, []);

  const pick = useCallback((cx: string) => {
    const it = items.find((x) => x.cx_id === cx);
    if (it) setQuery(withSelected(`?${sp.toString()}`, it.url_id));
  }, [items, setQuery, sp]);
  const clear = useCallback(() => setQuery(withSelected(`?${sp.toString()}`, null)), [setQuery, sp]);
  const onTab = (t: ListTab) => {
    const q = new URLSearchParams(sp);
    q.set('type', t);
    q.delete('c');
    setSp(q, { replace: true });
  };
  const toggleLayer = (id: LayerId) => {
    // 자동으로 더한 칸을 끄면 저장값은 그대로 두고 이 단지에서만 다시 켜지 않음
    if (selected && autoIds.includes(id)) {
      const cx = selected.cx_id;
      setAutoSkip((s) => ({ cx, ids: [...(s.cx === cx ? s.ids : []), id] }));
      return;
    }
    setLayers((cur) => {
      const next = { ...cur, [id]: !cur[id] };
      try {
        localStorage.setItem(LAYERS_KEY, JSON.stringify(next));
      } catch {
        /* 저장소를 못 쓰면 이 화면에서만 */
      }
      return next;
    });
  };

  // Esc = 선택 해제(레이어 시트가 열려 있으면 시트 닫기)
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (layerSheet) setLayerSheet(false);
      else if (detailOpen) closeDetail();
      else if (selUrl) clear();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [layerSheet, selUrl, clear, detailOpen, closeDetail]);
  // 고르면 목록에서 그 카드가 보이게
  useEffect(() => {
    if (!selected) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-cx="${CSS.escape(selected.cx_id)}"]`);
    el?.scrollIntoView?.({ block: 'nearest' });
  }, [selected]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(false), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const onRelax = data
    ? (id: string) => {
        const anyCommuteOk = allItems.some((x) => x.conds.some((c) => c.id === 'commute' && c.state !== 'unknown'));
        if (applyRelax(id, fields, money, data, anyCommuteOk)) setToast(true);
      }
    : null;

  const selectedCard = selected ? (
    <SelectedCard item={selected} row={selRow} today={today} lens={lens} order={order} regOn={layers.reg} checked={isChecked(selected.cx_id)} onCheck={() => toggle(selected)} onDetail={() => openDetail(selected.url_id)} />
  ) : null;

  const detailNode = detailTarget ? (
    <Suspense fallback={<div className="v2l-state" aria-busy="true" />}>
      <ListDetail
        target={detailTarget}
        purpose={purpose}
        askConds={askConds}
        fields={fields}
        today={today}
        desktop={desktop}
        checked={isChecked(targetIds(detailTarget).cx_id)}
        cartFull={cart.length >= CHECK_CART_MAX}
        onCart={() => {
          const t = targetIds(detailTarget);
          toggleIds({ cx_id: t.cx_id, url_id: t.url_id, name: t.name, areas: detailTarget.kind === 'item' ? detailTarget.item.fitAreas.slice(0, 1) : [] });
        }}
        faved={favorites.some((f) => f.key === favoriteKey(favoriteKindOf(targetIds(detailTarget).cx_id), targetIds(detailTarget).cx_id))}
        onFav={() => {
          const t = targetIds(detailTarget);
          const r = useAnalysisStore.getState().toggleFavorite({ kind: favoriteKindOf(t.cx_id), id: t.cx_id, bjd_code: (detailTarget.kind === 'master' ? detailTarget.row : detailTarget.row)?.bjd_code ?? '' });
          if (r === 'full') setNotice(L.heartFull);
        }}
        onClose={closeDetail}
        layers={layers}
        onLayer={toggleLayer}
        low={!desktop && zoneCard}
      />
    </Suspense>
  ) : detailOpen && selUrl ? (
    <div className="v2l-state" role="status" data-testid="v2-detail-missing">
      <p>{L.detailMissing}</p>
      <Button variant="glass" onClick={closeDetail}>
        {L.close}
      </Button>
    </div>
  ) : null;

  // DS10 S11(D540) 지도가 있으면 빨간 테두리 범례는 지도 "색 기준" 안(FitLegend) — 지도가 없을 때만 따로
  const legendNode = noMap || !canMap() ? <Legend layers={layers} /> : null;
  const mapNode =
    noMap || !canMap() ? (
      <div className="v2l-map v2l-map--none" data-testid="list-map-none" />
    ) : (
      <MapBoundary>
        <Suspense fallback={<div className="v2l-map" aria-busy="true" />}>
          <ListMap
            fit={mapPins}
            watched={watched}
            focusDong={shownFocusDong}
            onCenterDong={dongView ? onCenterDong : undefined}
            far={{ farRed: layers.farRed, farGray: layers.farGray }}
            onFar={toggleLayer}
            blueOn={!!money?.loan}
            prefs={prefs}
            onPrefs={setPrefs}
            loanAvailable={loanAvailable}
            today={today}
            bounds={bounds}
            padding={desktop ? { top: 120, bottom: 60, left: collapsed ? 40 : panelW + 60, right: 60 } : { top: 110, bottom: 340, left: 30, right: 30 }}
            focusPadding={desktop ? { top: 120, bottom: 420, left: collapsed ? 40 : panelW + 260, right: 60 } : { top: 150, bottom: 440, left: 20, right: 20 }}
            zoomButtons={desktop}
            selected={selected && selRow?.center ? { cx: selected.cx_id, lng: selRow.center.lng, lat: selRow.center.lat, label: `${selected.name} · ${pinPriceOf(selRow, selected.fitAreas) ?? L.pinNoPrice}` } : null}
            layers={layers}
            flyTo={flyTo}
            onSelect={pick}
            onClear={clear}
            popover={desktop && !detailOpen ? selectedCard : null}
            label={L.mapLabel}
            onZoneCard={setZoneCard}
          />
        </Suspense>
      </MapBoundary>
    );

  const body = (
    <ListBody
      key={`${tab}|${view}`}
      today={today}
      items={items}
      over={over}
      excluded={excluded}
      relax={relax}
      rows={rows}
      tab={tab}
      tabs={tabs}
      onTab={onTab}
      view={view}
      selectedCx={selected?.cx_id ?? null}
      onPick={pick}
      onRelax={onRelax}
      showTitle={desktop}
      onDong={(dongItems) => {
        setFocusDong(dongItems[0] ? (rows.get(dongItems[0].cx_id)?.bjd_code ?? null) : null);
        const b = dongBounds(dongItems, rows);
        if (b) setFlyTo((f) => ({ bounds: b, seq: (f?.seq ?? 0) + 1 }));
      }}
      onPlan={(c) => {
        // 개발 계획 레이어를 켜고 그 구역으로
        if (!layers.redev) toggleLayer('redev');
        setFlyTo((f) => ({ center: c, seq: (f?.seq ?? 0) + 1 }));
      }}
      onSearchPick={(r) => {
        // 지도는 그 단지로, 상세는 바로 열기(조건 밖 단지도 — 상세 맨 위 요약이 "내 조건 n개 중 m개")
        if (r.center) setFlyTo((f) => ({ center: [r.center!.lng, r.center!.lat], seq: (f?.seq ?? 0) + 1 }));
        openDetail(r.url_id);
      }}
    />
  );
  // DS6-2: 알약 = 담기 시트 열기(시트 안 "확인 요청하기"가 요청 화면으로). 시트를 열어 다 빼도 시트는 빈 상태로 남는다
  const cartPill =
    cart.length > 0 && !detailOpen ? (
      <button ref={pillRef} type="button" className="v2l-cartpill" onClick={() => setCartOpen(true)} aria-haspopup="dialog" data-copy-role="disclosure" data-testid="v2l-cart-pill">
        {L.cartPill(cart.length)} →
      </button>
    ) : null;
  const cartSheet = cartOpen ? (
    <Suspense fallback={null}>
      <CartSheetV2
        cart={cart}
        purpose={purpose}
        askConds={askConds}
        items={allItems}
        excluded={allExcluded}
        desktop={desktop}
        removed={removed?.item ?? null}
        onRemove={removeFromSheet}
        onUndo={undoRemove}
        onDetail={(u) => {
          setCartOpen(false);
          openDetail(u);
        }}
        onClose={closeCart}
      />
    </Suspense>
  ) : null;
  const toastNode = (toast || notice) && (notice ? <div className="v2l-toast" role="status">{notice}</div> : <UndoToast onUndo={() => (revertIntakeTo(0), setToast(false))} />);

  if (desktop)
    return (
      <div className="v2l v2l--desk" data-testid="list-v2" data-copy-screen="list" data-view={view} style={{ ['--v2l-panel-w' as string]: `${panelW}px` }}>
        {mapNode}
        {!collapsed && (
          <button
            type="button"
            className="v2l-resize"
            style={{ left: 24 + panelW }}
            aria-label={L.panelResize}
            title={L.panelResize}
            onPointerDown={startResize}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault();
                savePanelW(panelW + (e.key === 'ArrowRight' ? PANEL_W.step : -PANEL_W.step));
              }
            }}
            data-testid="v2l-resize"
          />
        )}
        {(!collapsed || detailNode) && (
          <GlassCard as="aside" pad="none" className="v2l-panel" data-testid="v2l-panel" data-detail={detailNode ? '1' : undefined}>
            {/* DS6-1: 상세가 열리면 패널 내용이 목록 → 상세(목록은 숨겨 두어 닫으면 스크롤 자리 그대로) */}
            {detailNode}
            <div className="v2l-panel__pills" hidden={!!detailNode}>
              {pills.slice(0, 4).map((p) => (
                <StatusBadge key={p} kind="ok">
                  {p}
                </StatusBadge>
              ))}
              {pills.length > 4 && <StatusBadge kind="unknown">+{pills.length - 4}</StatusBadge>}
              {/* DS10 S11(D540) 조건 바꾸기는 ✎ 그림 + 읽기 이름 */}
              <Link to="/profile" className="v2l-link v2l-change" aria-label={L.changeCond} title={L.changeCond} data-testid="v2l-change">
                <span className="v2l-pencil" aria-hidden="true" />
              </Link>
              <button type="button" className="v2l-collapse" onClick={() => setCollapsed(true)} aria-label={L.collapse} data-testid="v2l-collapse">
                <span className="v2l-ico" data-ico="back" aria-hidden="true" />
              </button>
            </div>
            <div className="v2l-panel__scroll" ref={listRef} hidden={!!detailNode}>
              {body}
            </div>
          </GlassCard>
        )}
        <div className="v2l-top" style={{ left: collapsed ? 24 : panelW + 48 }}>
          {/* DS10 S11(D540) 목록 패널이 열려 있으면 같은 내용이 패널에 있어 알약 모양 없이 읽기 프로그램에만 */}
          <span className={collapsed ? 'v2l-toppill' : 'pb-sr'} data-testid="v2l-toppill">
            <span>{L.topPill(pills.length, items.filter(isGoodItem).length)}</span>
            {collapsed && (
              <button type="button" onClick={() => setCollapsed(false)} data-testid="v2l-open-list">
                {L.topPillList} ›
              </button>
            )}
          </span>
          <LensBar purpose={purpose} onPurpose={setPurpose} filled={filledCount} />
          {/* DS10 S5(D532): 레이어 묶음이 늘어 접힌 채 시작(처음 보이는 것 = 제목 한 줄) */}
          <GlassCard pad="sm" radius="small" className="v2l-layerbox">
            <button type="button" className="v2l-layerbox__title" aria-expanded={layerBoxOpen} onClick={() => setLayerBoxOpen((o) => !o)} data-copy-role="disclosure" data-testid="v2l-layerbox-toggle">
              {/* DS10 S11(D540) 펼침 화살표는 그림(CSS — aria-expanded 따라), 지도 위라 "지도에"는 읽기 프로그램에 */}
              <span className="pb-sr">{L.layersTitleMap}</span>
              {L.layersTitleShort}
            </button>
            {layerBoxOpen && (
              <div className="v2l-layerbox__body" data-testid="v2l-layerbox">
                <LayerList layers={layers} onToggle={toggleLayer} prefs={prefs} onPrefs={setPrefs} />
              </div>
            )}
          </GlassCard>
        </div>
        {legendNode}
        {/* DS10 S5 D23 아무것도 고르지 않았을 때 지도 아래 한 줄 */}
        {!selected && !detailOpen && !noMap && (
          <p className="v2l-maphint" data-copy="meta" data-testid="v2l-maphint">
            {L.mapHint}
          </p>
        )}
        {/* 지도가 없으면(시험·WebGL 없음) 팝오버 자리 대신 지도 칸 가운데에 같은 카드 */}
        {/* DS6: 위치를 모르는 단지(지도 점 없음)도 같은 자리에 — 팝오버를 띄울 점이 없어 "자세히 보기"에 닿지 못하던 것 */}
        {selectedCard && !detailOpen && (noMap || !canMap() || !selRow?.center) && <div className="v2l-popfallback">{selectedCard}</div>}
        {cartPill}
        {cartSheet}
        {toastNode}
      </div>
    );

  return (
    <div className="v2l v2l--mob" data-testid="list-v2" data-copy-screen="list" data-view={view} data-snap={selected ? 'card' : snap}>
      {mapNode}
      <div className="v2l-mtop">
        <div className="v2l-mtop__row">
          <Link to={HOME_HREF} className="v2l-round" aria-label={L.homeLabel} data-testid="v2l-home">
            <span className="v2l-ico" data-ico="back" aria-hidden="true" />
          </Link>
          <span className="v2l-mpill" data-testid="v2l-mpill">
            {/* DS10 S11(D540) 조건이 있으면 조건(결과)만 보이고 "내 조건에 맞는 단지"는 읽기 프로그램에 */}
            <span className={`v2l-mpill__t${!selected && pills.length > 0 ? ' pb-sr' : ''}`}>{selected ? selected.name : L.headerPill}</span>
            {!selected && pills.length > 0 && <span className="v2l-mpill__s">{pills.slice(0, 3).join(' · ')}</span>}
          </span>
          <button type="button" className="v2l-round" aria-label={L.layersOpen} onClick={() => setLayerSheet(true)} data-testid="v2l-layers-open">
            <span className="v2l-ico" data-ico="menu" aria-hidden="true" />
          </button>
        </div>
        <LensBar purpose={purpose} onPurpose={setPurpose} filled={filledCount} />
        {legendNode}
      </div>
      {detailNode ? (
        detailNode
      ) : selected ? (
        <div className="v2l-mcard">{selectedCard}</div>
      ) : (
        <div className="v2l-sheetwrap" ref={listRef}>
          <BottomSheet snap={snap} onSnapChange={setSnap} title={view === 'excluded' ? L.excludedTitle(excluded.length) : L.count(items.length)}>
            {body}
          </BottomSheet>
        </div>
      )}
      {layerSheet && (
        <div className="v2l-layersheet" role="dialog" aria-modal="true" aria-label={L.layersTitle} data-testid="v2l-layer-sheet">
          <GlassCard pad="md">
            <div className="v2l-layersheet__head">
              <h2>{L.layersTitle}</h2>
              <button type="button" className="v2l-round" aria-label={L.close} onClick={() => setLayerSheet(false)} data-testid="v2l-layer-close">
                ✕
              </button>
            </div>
            <LayerList layers={layers} onToggle={toggleLayer} tiles prefs={prefs} onPrefs={setPrefs} />
          </GlassCard>
        </div>
      )}
      {!selected && !detailNode && snap === 'full' && (
        <div className="v2l-mbottom">
          {cartPill}
          <MobileTabBar active="find" />
        </div>
      )}
      {cartSheet}
      {toastNode}
    </div>
  );
}

export default function ListV2() {
  const { fields, load, retry, money: fullMoney } = useListupView();
  // DS10 S5 대출 더해 보기를 끄면 대출 없이 쓸 수 있는 돈으로 다시 판정(같은 엔진 — D532)
  const [prefs] = useMapPrefs();
  const money = useMemo(() => moneyForLoanSwitch(fullMoney ?? null, prefs.loan), [fullMoney, prefs.loan]);
  const [sp] = useSearchParams();
  const counts = useMemo(() => confirmCounts(fields), [fields]);
  const data = load.status === 'ready' ? load.data : null;
  const tab = tabOf(sp, fields);
  const result = useListupResult(fields, money, counts.confirmed ? data : null, null, [], tab);
  const rows = useMemo(() => new Map((data?.master.complexes ?? []).map((r) => [r.cx_id, r])), [data]);
  const loc = useLocation();
  // DS11 T0(D578) 조건 없이 단지 주소로 들어옴 → 그 단지 상세(따로 받는 묶음), 없는 단지면 `/list` 빈 화면 + 한 줄
  const noCondUrl = !counts.confirmed && sp.get('d') === '1' ? sp.get('c') : null;
  if (noCondUrl && load.status !== 'error') {
    if (!data) return <div className="v2l-state" aria-busy="true" data-testid="list-v2-loading" data-copy-screen="list" />;
    const t = resolveDetail(noCondUrl, [], [], rows);
    if (!t) return <Navigate to="/list" replace state={{ missing: 1 }} />;
    return (
      <Suspense fallback={<div className="v2l-state" aria-busy="true" />}>
        <NoCondDetail target={t} today={data.master.built_at} fields={fields} />
      </Suspense>
    );
  }
  if (!counts.confirmed)
    return (
      <div className="v2l-state" data-testid="list-v2-empty" data-copy-screen="list">
        <div data-testid="list-ready">
          {(loc.state as { missing?: number } | null)?.missing === 1 && (
            <p role="status" data-copy="desc" data-testid="v2l-missing-nocond">
              {L.missingNoCond}
            </p>
          )}
          <h1 className="v2l-title">{L.emptyTitle}</h1>
          <Link to="/start" className="pb-button pb-button--primary pb-button--md" data-pb="button" data-testid="v2l-empty-start">
            {L.emptyStart}
          </Link>
        </div>
      </div>
    );
  if (load.status === 'error')
    return (
      <div className="v2l-state" data-testid="list-v2-error" data-copy-screen="list">
        <p role="alert">{L.loadFail}</p>
        <Button variant="glass" onClick={retry} data-testid="v2l-retry">
          {L.retry}
        </Button>
      </div>
    );
  if (!result || !data)
    return (
      <div className="v2l-state" aria-busy="true" data-testid="list-v2-loading" data-copy-screen="list">
        <p className="pb-sr">{L.loading}</p>
      </div>
    );
  return (
    <div data-testid="list-ready" className="v2l-ready">
      <ListV2View items={result.items} excluded={result.excluded} relax={result.relax} rows={rows} today={data.master.built_at} fields={fields} money={money ?? null} data={data} loanAvailable={!!fullMoney?.loan} />
    </div>
  );
}
