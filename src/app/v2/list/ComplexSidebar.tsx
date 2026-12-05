/**
 * DS14-A A1(D616·D620) 단지 사이드바 — 늦게 받는 덩어리(첫 화면·목록 묶음 밖). 단지를 열 때만 그려진다(`?c=<url_id>&d=1`).
 * 틀 = 개발 계획 패널과 같은 SidePanel(데스크톱 지도 오른쪽 400px · 좁은 창 아래 시트), 둘은 같은 자리라 동시에 열리지 않는다(ListV2).
 * 탭 [요약 | 실거래가 | 공시가격](`?t=trade|pub`, 요약은 칸 없음): 요약 = DS12-B 상세(ListDetail 하나 — 두 벌 만들지 않음),
 * 실거래가 = TradeTab, 공시가격 = PubTab(DS14-B — 둘 다 처음 열 때 받음, 평형 칩은 이 파일이 가져 두 탭이 같이 씀 D633). 탭 칸이 없으면 처음 탭 규칙(sideRules.initialSideTab).
 */
import { Suspense, lazy, useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { TradeBand } from './tradeModel';
import { closePlan, usePlanId } from './planOpen';
import { masterLoader } from '../../listup/loadListupData';
import { useSearchParams } from 'react-router-dom';
import type { ListDetailProps } from './ListDetail';
import SidePanel from './SidePanel';
import { SIDE_COPY as T, SIDE_TABS, SIDE_TAB_PARAM, initialSideTab, parseSideTab, tradesAsOf, type SideTab } from './sideRules';
import { targetIds } from './detailModel';
import './sidebar.css';

const TradeTab = lazy(() => import('./TradeTab'));
/** DS14-B 공시가격 탭(처음 열 때 받음) */
const PubTab = lazy(() => import('./PubTab'));
/**
 * 요약 탭 = 옛 상세 덩어리 그대로(따로 받음 — 그 아래 구역 덩어리들이 이 틀을 함께 받지 않게).
 * 이 파일이 받아지는 순간 미리 받기 시작(요약 탭이 늦게 뜨지 않게, ListDetail의 아래쪽 구역과 같은 방식)
 */
let detailPromise: Promise<typeof import('./ListDetail')> | null = null;
const preloadDetail = () => (detailPromise ??= import('./ListDetail'));
const ListDetail = lazy(preloadDetail);
void preloadDetail();

export interface ComplexSidebarProps extends ListDetailProps {
  /** 마스터 data_as_of(실거래 자료 기준 달 — 처음 탭·요약 줄) */
  dataAsOf?: Record<string, string | null>;
  /** 사업 패널이 열릴 때(기본 = 닫기) */
  onPlanOpen?: () => void;
}

export default function ComplexSidebar(props: ComplexSidebarProps) {
  const { target, desktop, onClose, low, today, onPlanOpen = onClose } = props;
  const ids = targetIds(target);
  // 실거래 자료 기준 달 = 이미 받은 단지 마스터(목록·주소 진입이 받아 둔 캐시 — 여기서 새로 받지 않음)
  const master = masterLoader.useData(false).data;
  const dataAsOf = props.dataAsOf ?? master?.data_as_of;
  // 개발 계획 패널과 한 자리(D616): 단지를 열면 패널을 닫고, 그 뒤 사업을 열면(openPlan — 지도 구역·목록·상세 사업 이름) 이 사이드바를 닫음
  const planId = usePlanId();
  const prevPlan = useRef(planId);
  useEffect(() => {
    closePlan();
  }, [ids.cx_id]);
  useEffect(() => {
    if (planId && planId !== prevPlan.current) onPlanOpen();
    prevPlan.current = planId;
  }, [planId, onPlanOpen]);
  const [sp, setSp] = useSearchParams();
  const asOfYm = tradesAsOf(dataAsOf, target.row?.type ?? (ids.type === 'officetel' ? 'officetel' : 'apt'));
  const urlTab = parseSideTab(sp.get(SIDE_TAB_PARAM));
  const tab: SideTab = urlTab ?? initialSideTab(target.row, asOfYm);
  // B2(D631) 거래가 없어 공시가격 탭을 저절로 열었을 때만 탭 위 한 줄
  const autoPub = !urlTab && tab === 'pub';
  // D633 평형 칩 = 실거래가·공시가격 탭이 같이 쓰는 값(단지마다). 처음 칩은 먼저 그려진 탭이 정해 알림(사람이 누른 칩은 덮지 않음)
  const [bandPick, setBandPick] = useState<{ cx: string; band: TradeBand; user: boolean } | null>(null);
  const band = bandPick?.cx === ids.cx_id ? bandPick.band : null;
  const cx = ids.cx_id;
  const onBand = useCallback((b: TradeBand, user: boolean) => setBandPick((p) => (!user && p?.cx === cx ? p : { cx, band: b, user })), [cx]);
  const [medians, setMedians] = useState<Record<string, number | null>>({});
  const onMedian = useCallback((b: TradeBand, man: number | null) => setMedians((m) => (m[`${cx}|${b}`] === man ? m : { ...m, [`${cx}|${b}`]: man })), [cx]);
  const base = useId();
  const tabRefs = useRef<Partial<Record<SideTab, HTMLButtonElement | null>>>({});
  const setTab = (t: SideTab) => {
    const q = new URLSearchParams(sp);
    q.set(SIDE_TAB_PARAM, t);
    setSp(q, { replace: true, state: window.history.state?.usr });
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = SIDE_TABS.indexOf(tab);
    const next = e.key === 'ArrowRight' ? SIDE_TABS[(i + 1) % SIDE_TABS.length] : e.key === 'ArrowLeft' ? SIDE_TABS[(i + SIDE_TABS.length - 1) % SIDE_TABS.length] : e.key === 'Home' ? SIDE_TABS[0] : e.key === 'End' ? SIDE_TABS[SIDE_TABS.length - 1] : null;
    if (!next) return;
    e.preventDefault();
    setTab(next);
    tabRefs.current[next]?.focus();
  };
  return (
    <SidePanel
      desktop={desktop}
      onClose={onClose}
      label={ids.name}
      closeLabel={T.close}
      growLabel={T.grow}
      shrinkLabel={T.shrink}
      testId="v2-sidebar"
      closeTestId="v2s-close"
      handleTestId="v2s-handle"
      focusClose={false}
      low={low}
      className="v2s"
      data={{ 'data-cx': ids.cx_id, 'data-tab': tab }}
      head={
        // 안내 한 줄은 탭 줄 위에 따로(머리 칸은 닫기 단추와 한 줄이라 세로 묶음으로)
        <div className="v2s-headcol">
        {/* 탭 이름 [요약 | 실거래가 | 공시가격]은 지시서가 정한 이름 — 닫힌 더보기 밖 전문 용어 규칙 밖(D627, 이름·금지어는 tests/ds14가 봄) */}
        <div className="v2s-tabs" role="tablist" aria-label={T.tabsLabel} data-copy-ignore="" data-testid="v2s-tabs">
          {SIDE_TABS.map((t) => (
            <button
              key={t}
              ref={(el) => {
                tabRefs.current[t] = el;
              }}
              type="button"
              role="tab"
              id={`${base}-${t}`}
              aria-selected={tab === t}
              aria-controls={`${base}-p`}
              tabIndex={tab === t ? 0 : -1}
              className="v2s-tab"
              onClick={() => setTab(t)}
              onKeyDown={onKey}
              data-testid={`v2s-tab-${t}`}
            >
              {T.tabs[t]}
            </button>
          ))}
        </div>
        {/* DS16: 안내 한 줄은 탭 줄 바로 아래 */}
        {autoPub && (
          // 지시서가 정한 문장(D631) — 글 검사 밖, 문장·금지어는 tests/ds14가 봄
          <p className="v2s-first" data-copy-ignore="" data-testid="v2s-first-pub">
            {T.firstPub}
          </p>
        )}
        </div>
      }
    >
      <div className="v2s-body" role="tabpanel" id={`${base}-p`} aria-labelledby={`${base}-${tab}`} data-testid="v2s-panel">
        {tab === 'sum' ? (
          <Suspense fallback={<div className="v2l-state" aria-busy="true" />}>
            <ListDetail {...props} embedded />
          </Suspense>
        ) : tab === 'trade' ? (
          <Suspense fallback={<p className="v2pp-state" data-copy="meta">{T.loading}</p>}>
            <TradeTab target={target} asOfYm={asOfYm} today={today} desktop={desktop} band={band} onBand={onBand} onMedian={onMedian} />
          </Suspense>
        ) : (
          <Suspense fallback={<p className="v2pp-state" data-copy="meta">{T.loading}</p>}>
            <PubTab target={target} band={band} onBand={onBand} tradeMedian={band ? (medians[`${cx}|${band}`] ?? null) : null} />
          </Suspense>
        )}
      </div>
    </SidePanel>
  );
}
