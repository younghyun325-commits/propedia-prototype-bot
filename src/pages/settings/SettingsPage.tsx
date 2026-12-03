/**
 * P38 D 설정 페이지(`/settings/<메뉴>`, 계획서 v4 V2·D48): 왼쪽 메뉴(약 220px) + 오른쪽 내용(DashPanel 카드). 상단 바는 대시보드와 같다.
 * - 조달 가능한 금액 조회: 기존 자금 조달 화면(S02~S09)을 그대로 가져와 감싼다(계산·입력 검사·숫자 형식 그대로). 단계는 `?step=Sxx`.
 *   위에 결과 숫자 칸(보유 자산(합계)·최대 매입가) + [조건에 반영](잠긴 칸은 바꾸지 않음, 변경 알림은 formatChangeNotice).
 * - 기회비용 비교: S10·S11을 그대로 감싼다. - 화면 설정: 글자 크기·색 기준·쉬운 설명·첫 방문 카드 다시 보기. - 자료 상태: 지도 자료 상태(옛 '상태' 탭) + 데이터 기준일.
 * - P41 F 내 AI 연결: MCP 주소 + [복사] · 읽기 전용 안내 두 줄 · 접힌 "AI 앱별 연결 방법"(앱 이름과 일반 문장만) · MCP가 없는 AI는 [내 AI로 채우기].
 * 맨 위 [← 지도로 돌아가기]는 설정으로 오기 전 지도 주소(선택·줌·2D/3D)로 돌아간다(dashReturn).
 */
import { useEffect, useState, type ReactNode } from 'react';
import { fetchConnectStatus } from '../../lib/connectClient';
import { Link, NavLink, useParams, useSearchParams, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import DashPanel from '../../components/dash/DashPanel';
import StatTile from '../../components/dash/StatTile';
import { SCREEN_COMPONENTS } from '../../proLazyScreens';
import {
  FUNDING_SETTING_SCREENS,
  OPPORTUNITY_SETTING_SCREENS,
  SETTINGS_MENUS,
  isSettingsMenu,
  settingsPath,
  type SettingsMenu,
} from '../../config/home';
import { dashboardReturnTo } from '../../lib/dashReturn';
import { getScreen, type ScreenId } from '../../screens';
import { buildPath } from '../../engine/flow';
import { useFlowState, useSections } from '../../store/analysis';
import { useFundingView } from '../../lib/useFundingModel';
import { computedMaxPurchase, maxPurchaseRules } from '../../lib/regionsModel';
import { formatManShort } from '../../lib/money';
import RuleMark from '../../components/RuleMark';
import NumMark from '../../components/NumMark';
import { applyConditionChanges, ensureProfile } from '../../lib/conditionProfileStore';
import { formatChangeNotice } from '../../engine/conditions/notice';
import FontScaleControl from '../../components/FontScaleControl';
import TermInlineToggle from '../../components/TermInlineToggle';
import DataDates from '../../components/DataDates';
import { MAP_COLOR_MODES, useUiPrefs } from '../../store/uiPrefs';
import { COLOR_MODE_GROUP, COLOR_MODE_LABEL } from '../../lib/ageView';
import { useHealth, useManifest } from '../../features/map/api/map';
import { StatusTab } from '../../features/map/panel/StatusTab';
import { ASSETS_TOTAL_LABEL } from '../../config/glossary';
import { APPLY_BASIS, APPLY_LOCKED_TEXT, applyPlan } from '../../lib/dashCopy';
import '../../features/map/map.css';
import Accordion from '../../components/dash/Accordion';
import { HOW_CALC_TITLE, SettingsEmbedContext } from '../../lib/settingsEmbed';
import { useOpportunity } from '../../lib/useOpportunity';
import { isPending } from '../../engine/types';
import { mcpUrl } from '../../lib/mcpUrl';
import { AI_CONNECT_COPY } from '../../lib/conditionCopy';
import { openAiSheet } from '../../lib/conditionUiStore';

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1 } } });


function StepTabs({ steps, cur, onPick }: { steps: readonly ScreenId[]; cur: ScreenId; onPick: (s: ScreenId) => void }) {
  return (
    <div role="tablist" aria-label="단계" className="no-scrollbar flex gap-1 overflow-x-auto" data-testid="settings-steps">
      {steps.map((s) => (
        <button
          key={s}
          type="button"
          role="tab"
          aria-selected={s === cur}
          onClick={() => onPick(s)}
          className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs ${s === cur ? 'border-brand-indigo bg-brand-indigo text-white' : 'border-border hover:bg-surface'}`}
          data-testid={`settings-step-${s}`}
        >
          {getScreen(s).navLabel}
        </button>
      ))}
    </div>
  );
}

/** 기존 화면을 단계 고르기와 함께 감싼다(경로에 있는 화면만, 대출 선택 전이면 확정된 앞 화면만) */
function EmbeddedSteps({ all, fallback }: { all: readonly ScreenId[]; fallback: ScreenId }) {
  const flow = useFlowState();
  const [params, setParams] = useSearchParams();
  const path = buildPath(flow).screens.filter((s) => all.includes(s));
  const steps = path.length ? path : all.filter((s) => s === fallback);
  const want = params.get('step') as ScreenId | null;
  const cur: ScreenId = want && all.includes(want) ? want : steps.includes(fallback) ? fallback : (steps[0] ?? fallback);
  const Page = SCREEN_COMPONENTS[cur].Component;
  // P39 A-3 설명 문단(단계 설명·ⓘ 안내)은 화면 맨 위 접힌 "어떻게 계산했나요?" 본문으로 옮겨 그린다(HowCalcSlot portal)
  const [howTarget, setHowTarget] = useState<HTMLElement | null>(null);
  return (
    <div className="space-y-3">
      <StepTabs steps={steps.includes(cur) ? steps : [...steps, cur]} cur={cur} onPick={(s) => setParams({ step: s }, { replace: true })} />
      <div className="space-y-3 rounded-card border border-border bg-white p-4" data-testid="settings-embedded" data-step={cur} data-text-budget="settings-content">
        <Accordion key={cur} title={HOW_CALC_TITLE} keepMounted bodyRef={setHowTarget} testId="settings-how-calc">
          {null}
        </Accordion>
        <SettingsEmbedContext.Provider value={howTarget}>
          <Page />
        </SettingsEmbedContext.Provider>
      </div>
    </div>
  );
}

/** P39 A-3 기회비용 비교 결과 숫자(위 StatTile): 지금 비교 기준의 필요 연 상승률·보유 기간. 값은 S11과 같은 계산(useOpportunity), 표기도 S11과 같음(소수 둘째 자리) */
function OpportunitySummary() {
  const { opp } = useOpportunity();
  const r = opp && opp.ready && opp.result && !isPending(opp.result) ? opp.result.value : null;
  const g = r?.g ?? null;
  return (
    <DashPanel title="비교 결과" textBudget="settings-content" testId="settings-opportunity-summary">
      <div className="grid grid-cols-2 gap-2">
        <StatTile label="필요 연 상승률" value={g !== null ? `${(g * 100).toFixed(2)}%` : '—'} tone={g !== null ? 'default' : 'muted'} testId="settings-stat-g" />
        <StatTile label="보유 기간" value={opp && opp.ready ? `${opp.years}년` : '—'} tone={opp && opp.ready ? 'default' : 'muted'} testId="settings-stat-years" />
      </div>
    </DashPanel>
  );
}

function FundingSummary() {
  const sections = useSections();
  const view = useFundingView({ productKinds: ['mortgage', 'credit'] });
  const m = view.model;
  const equity = m ? m.equityMan : null;
  const max = computedMaxPurchase(sections, m);
  const rules = maxPurchaseRules(sections, m);
  const [notice, setNotice] = useState<string | null>(null);
  const apply = () => {
    const p = ensureProfile();
    const plan = applyPlan({ 'funding.totalAssetsMan': equity, 'price.limit': max }, (k) => p.fields[k]?.locked === true);
    const bs = p.lastCount?.byStatus;
    const before =
      bs && bs.green !== undefined && bs.yellow !== undefined && bs.red !== undefined && bs.gray !== undefined
        ? { green: bs.green, blue: bs.blue ?? 0, yellow: bs.yellow, red: bs.red, gray: bs.gray }
        : null;
    if (plan.changes.length) applyConditionChanges(plan.changes, 'detail', { messages: Object.fromEntries(plan.changes.map((c) => [c.key, APPLY_BASIS])) });
    const msgs = [plan.changes.length ? formatChangeNotice(before, null) : null, plan.lockedKeys.length ? APPLY_LOCKED_TEXT : null].filter(Boolean);
    setNotice(msgs.join(' · ') || '바꿀 값이 없어요');
  };
  return (
    <DashPanel title="조달 결과" textBudget="settings-content" testId="settings-funding-summary">
      <div className="grid grid-cols-2 gap-2">
        <StatTile label={ASSETS_TOTAL_LABEL} value={equity !== null ? formatManShort(equity) : '—'} tone={equity !== null ? 'default' : 'muted'} testId="settings-stat-assets" />
        <StatTile
          label="최대 매입가"
          value={
            max !== null ? (
              <>
                {formatManShort(max)}
                <RuleMark rules={rules} testId="settings-max-mark" />
                <NumMark kind="loan-limit" k="settings-max-purchase" lo={max} />
              </>
            ) : (
              '—'
            )
          }
          tone={max !== null ? 'default' : 'muted'}
          testId="settings-stat-max"
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={apply} className="rounded-control bg-brand-indigo px-3 py-1.5 text-xs font-semibold text-white" data-testid="settings-apply">
          조건에 반영
        </button>
        <p role="status" aria-live="polite" className="text-xs text-ink-muted" data-testid="settings-apply-notice">
          {notice ?? ''}
        </p>
      </div>
    </DashPanel>
  );
}

function DisplaySettings() {
  const mode = useUiPrefs((s) => s.mapColorMode);
  const setMode = useUiPrefs((s) => s.setMapColorMode);
  const dismissed = useUiPrefs((s) => s.firstVisitDismissed);
  return (
    <div className="space-y-3">
      <DashPanel title="글자 크기" textBudget="settings-content">
        <FontScaleControl />
      </DashPanel>
      <DashPanel title={COLOR_MODE_GROUP} textBudget="settings-content">
        <div role="group" aria-label={COLOR_MODE_GROUP} className="flex gap-1">
          {MAP_COLOR_MODES.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-control border px-3 py-1 text-xs ${mode === m ? 'border-brand-indigo bg-brand-indigo text-white' : 'border-border'}`}
              data-testid={`settings-color-${m}`}
            >
              {COLOR_MODE_LABEL[m]}
            </button>
          ))}
        </div>
      </DashPanel>
      <DashPanel title="쉬운 설명" textBudget="settings-content">
        <TermInlineToggle />
      </DashPanel>
      <DashPanel title="첫 방문 안내" textBudget="settings-content">
        <button
          type="button"
          disabled={!dismissed}
          onClick={() => useUiPrefs.getState().setFirstVisitDismissed(false)}
          className="rounded-control border border-border px-3 py-1 text-xs disabled:opacity-40"
          data-testid="settings-first-visit-reset"
        >
          다시 보기
        </button>
      </DashPanel>
    </div>
  );
}

function MapDataStatus() {
  const manifest = useManifest();
  const health = useHealth();
  return manifest.data ? (
    <StatusTab manifest={manifest.data} health={health.data} />
  ) : (
    <p role="status" className="text-xs text-ink-muted">
      {manifest.error ? '지도 자료 상태를 불러오지 못했어요' : '불러오는 중이에요'}
    </p>
  );
}

function DataSettings() {
  return (
    <div className="space-y-3">
      <DashPanel title="데이터 기준일" textBudget="settings-content">
        <DataDates />
      </DashPanel>
      <DashPanel title="지도 자료" textBudget="settings-content">
        <div className="map-scope text-sm">
          <QueryClientProvider client={qc}>
            <MapDataStatus />
          </QueryClientProvider>
        </div>
      </DashPanel>
    </div>
  );
}

function AiSettings() {
  const url = mcpUrl();
  const [msg, setMsg] = useState<string | null>(null);
  // P42 D-2 연결 코드 기능이 켜져 있을 때만 한 줄 더(꺼져 있으면 줄 없음)
  const [connectOn, setConnectOn] = useState(false);
  useEffect(() => {
    let live = true;
    void fetchConnectStatus().then((on) => {
      if (live) setConnectOn(on);
    });
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="space-y-3" data-testid="settings-ai">
      <DashPanel title={AI_CONNECT_COPY.urlTitle} textBudget="settings-content">
        <div className="flex flex-wrap items-center gap-2">
          <code className="min-w-0 break-all rounded-control bg-surface px-2 py-1 text-sm" data-role="name" data-testid="settings-ai-url">
            {url}
          </code>
          <button
            type="button"
            className="shrink-0 rounded-control border border-border px-3 py-1 text-xs"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setMsg(AI_CONNECT_COPY.copied);
              } catch {
                setMsg(null);
              }
            }}
            data-testid="settings-ai-copy"
          >
            {AI_CONNECT_COPY.copy}
          </button>
          {msg && (
            <span role="status" className="text-xs text-ink-muted" data-testid="settings-ai-copy-status">
              {msg}
            </span>
          )}
        </div>
        <p className="mt-2 text-sm text-ink-sub" data-testid="settings-ai-line1">
          {AI_CONNECT_COPY.line1}
        </p>
        <p className="mt-1 text-sm text-ink-sub" data-testid="settings-ai-line2">
          {AI_CONNECT_COPY.line2}
        </p>
        {connectOn && (
          <p className="mt-1 text-sm text-ink-sub" data-testid="settings-ai-connect-line">
            {AI_CONNECT_COPY.connectLine}
          </p>
        )}
        <div className="mt-2">
          <Accordion title={AI_CONNECT_COPY.appsTitle} testId="settings-ai-apps">
            <ul className="space-y-1 text-sm text-ink-sub">
              {AI_CONNECT_COPY.apps.map((a) => (
                <li key={a} data-testid="settings-ai-app">
                  <span className="font-medium text-ink">{a}</span> · {AI_CONNECT_COPY.appsLine}
                </li>
              ))}
            </ul>
          </Accordion>
        </div>
      </DashPanel>
      <DashPanel title={AI_CONNECT_COPY.noMcpTitle} textBudget="settings-content">
        <p className="text-sm text-ink-sub">{AI_CONNECT_COPY.noMcpLine}</p>
        <button
          type="button"
          className="mt-2 rounded-control bg-brand-indigo px-3 py-1.5 text-sm font-semibold text-white"
          onClick={(e) => openAiSheet(e.currentTarget)}
          data-testid="settings-ai-open-sheet"
        >
          {AI_CONNECT_COPY.noMcpButton}
        </button>
      </DashPanel>
    </div>
  );
}

const CONTENT: Record<SettingsMenu, () => ReactNode> = {
  funding: () => (
    <div className="space-y-3">
      <FundingSummary />
      <EmbeddedSteps all={FUNDING_SETTING_SCREENS} fallback="S09" />
    </div>
  ),
  opportunity: () => (
    <div className="space-y-3">
      <OpportunitySummary />
      <EmbeddedSteps all={OPPORTUNITY_SETTING_SCREENS} fallback="S10" />
    </div>
  ),
  display: () => <DisplaySettings />,
  data: () => <DataSettings />,
  ai: () => <AiSettings />,
};

export default function SettingsPage() {
  const { menu } = useParams();
  if (!isSettingsMenu(menu)) return <Navigate to={settingsPath('funding')} replace />;
  const label = SETTINGS_MENUS.find((m) => m.key === menu)!.label;
  return (
    <div className="flex min-h-0 flex-1" data-testid="settings-page" data-menu={menu}>
      <nav aria-label="설정 메뉴" className="w-[220px] shrink-0 space-y-1 overflow-y-auto border-r border-border bg-white p-3" data-testid="settings-menu">
        {SETTINGS_MENUS.map((m) => (
          <NavLink
            key={m.key}
            to={settingsPath(m.key)}
            className={({ isActive }) =>
              `block rounded-control px-3 py-2 text-sm ${isActive ? 'bg-brand-indigo/10 font-semibold text-brand-indigo' : 'text-ink hover:bg-surface'}`
            }
            data-testid={`settings-menu-${m.key}`}
          >
            {m.label}
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0 flex-1 overflow-y-auto bg-surface p-4">
        <div className="mx-auto max-w-[1100px] space-y-3">
          <Link to={dashboardReturnTo()} className="inline-flex items-center gap-1 text-sm text-brand-indigo hover:underline" data-testid="settings-back">
            <ArrowLeft size={14} aria-hidden="true" />
            지도로 돌아가기
          </Link>
          <h1 className="text-lg font-bold">{label}</h1>
          {CONTENT[menu]()}
        </div>
      </div>
    </div>
  );
}
