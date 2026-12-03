/**
 * P38 지도 대시보드(`/`): S13 지도 화면을 대시보드 모드(DashModeContext)로 감싼다. 계산·판정은 S13과 같다(같은 화면 코드).
 * - C-1 숨긴 주소에서 보내져 왔으면(state.moved) 안내 한 줄을 한 번(닫으면 uiPrefs movedNoticeSeen).
 * - P40 D-3(0-C, D59 — V4·D50 "자동 팝업 없음"을 바꿈): 첫 방문(조건이 하나도 없고 [나중에]로 닫지 않음)이면 빈 칸 팝업(최대 3문항)이
 *   저절로 열린다. 옛 첫 방문 카드·질문 3개 모달(FirstVisitCard·QuestionModal)은 지우지 않고 대시보드에서 쓰지 않는다(숨긴 기존 홈은 S01 질문 3개 그대로).
 *   '동별' 탭 [질문으로 채우기]도 같은 팝업(수동으로 연 팝업). 팝업·패널은 상단 바 묶음의 ConditionOverlays가 그린다.
 */
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { DashModeContext } from '../../lib/dashMode';
import { SCREEN_COMPONENTS } from '../../proLazyScreens';
import { useAppLayer } from '../../features/map/state/appLayer';
import { useUiPrefs } from '../../store/uiPrefs';
import { MOVED_NOTICE } from '../../config/home';
import DashPanel from '../../components/dash/DashPanel';
import Quick3Flow, { type Quick3Step } from '../analyze/Quick3Flow';
import { useConditionProfile } from '../../lib/conditionProfileStore';
import { buildChips } from '../../lib/conditionChips';
import { limitTargetOf } from '../../lib/regionsModel';
import { useSections } from '../../store/analysis';
import { FIRST_VISIT_DESC, FIRST_VISIT_TITLE, filledConditionCount } from '../../lib/dashCopy';
import { budgetPopupClosedThisSession, openAiSheet, openQuestionPopup, useConditionUi } from '../../lib/conditionUiStore';
import { budgetEmpty } from '../../domain/pickQuestions';
import { BUDGET_BANNER_ACTION, BUDGET_BANNER_TEXT } from '../../lib/conditionCopy';
import StationMigratedNotice from '../../components/conditions/StationMigratedNotice';

/** 질문 3개 모달(지도 위). Esc → 닫기. 다 답하면 닫히고 지도 색이 바뀐다 */
export function QuestionModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Quick3Step>('1');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 p-6" data-testid="question-modal-backdrop">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="질문으로 조건 채우기"
        tabIndex={-1}
        className="w-full max-w-[760px] rounded-card bg-white p-6 shadow-lg focus:outline-none"
        data-testid="question-modal"
      >
        <Quick3Flow step={step} go={(s) => (s === null ? onClose() : setStep(s))} exitLabel="나중에 할게요" onFinish={onClose} />
      </div>
    </div>
  );
}

/** 첫 방문 안내 카드(지도 위 왼쪽 위 작은 카드) */
export function FirstVisitCard({ onFill, onLater }: { onFill: () => void; onLater: () => void }) {
  return (
    <DashPanel size="compact" textBudget="first-visit-card" testId="first-visit-card" as="aside" ariaLabel="처음 안내">
      <p className="text-sm font-semibold" data-role="title">
        {FIRST_VISIT_TITLE}
      </p>
      <p className="mt-0.5 text-xs text-ink-muted" data-role="summary">
        {FIRST_VISIT_DESC}
      </p>
      <div className="mt-2 flex gap-1.5">
        <button type="button" onClick={onFill} className="rounded-control bg-brand-indigo px-2.5 py-1 text-xs font-semibold text-white" data-testid="first-visit-fill">
          질문으로 채우기
        </button>
        <button type="button" onClick={onLater} className="rounded-control border border-border px-2.5 py-1 text-xs" data-testid="first-visit-later">
          나중에
        </button>
      </div>
    </DashPanel>
  );
}

/** C-1 숨긴 주소에서 보내져 왔을 때 한 번만 보이는 안내(닫으면 uiPrefs movedNoticeSeen) */
export function MovedNotice({ moved }: { moved: boolean }) {
  const seen = useUiPrefs((s) => s.movedNoticeSeen);
  if (!moved || seen) return null;
  return (
    <div role="status" className="flex items-center gap-2 border-b border-border bg-surface px-4 py-1.5 text-xs" data-testid="moved-notice">
      <span className="min-w-0 flex-1">{MOVED_NOTICE}</span>
      <button type="button" className="rounded-control px-2 py-0.5 hover:bg-white" onClick={() => useUiPrefs.getState().setMovedNoticeSeen(true)} data-testid="moved-notice-close">
        닫기
      </button>
    </div>
  );
}

/** 조건이 비었는지 = 채운 조건(출처가 기본값이 아닌 칩)이 0개 */
function useConditionsEmpty(): boolean {
  const profile = useConditionProfile();
  const sections = useSections();
  return filledConditionCount(buildChips(profile, { dongName: (b) => b, limitTarget: limitTargetOf(sections) })) === 0;
}

/**
 * P46 D111 지도 위 고정 띠(상단 바 바로 아래, 지도 영역 위): 예산이 비어 있는 동안만. 닫기 단추 없음.
 * [넣기]는 팝업을 예산 문항으로 연다. 설정 화면(/settings/*)에는 그리지 않는다(이 페이지에만 있음).
 */
export function BudgetBanner() {
  const profile = useConditionProfile();
  if (!budgetEmpty(profile)) return null;
  return (
    <div role="status" className="flex items-center gap-2 border-b border-warn-border bg-warn-bg px-4 py-1.5 text-sm" data-testid="budget-banner" data-text-budget="budget-banner">
      <span className="min-w-0 flex-1 text-ink" data-role="summary">
        {BUDGET_BANNER_TEXT}
      </span>
      <button
        type="button"
        className="shrink-0 whitespace-nowrap rounded-control border border-primary-border bg-white px-2.5 py-0.5 font-semibold text-primary-ink"
        onClick={(e) => openQuestionPopup('manual', e.currentTarget)}
        data-testid="budget-banner-fill"
      >
        {BUDGET_BANNER_ACTION}
      </button>
    </div>
  );
}

export default function DashboardPage() {
  const loc = useLocation();
  const moved = (loc.state as { moved?: boolean } | null)?.moved === true;
  const dismissed = useUiPrefs((s) => s.firstVisitDismissed);
  const empty = useConditionsEmpty();
  const noBudget = budgetEmpty(useConditionProfile());
  const popupOpen = useConditionUi((s) => !!s.popup);
  const autoOpened = useConditionUi((s) => s.firstAutoOpened);
  // P41 C-3: 조건 링크(#c=)로 들어오면 미리보기가 먼저다 — 첫 방문 팝업을 그 위에 띄우지 않는다
  const linkOpen = useConditionUi((s) => !!s.linkPreview || !!s.aiSheet);
  const Map = SCREEN_COMPONENTS.S13.Component;

  // P40 0-C 저절로 열리는 때 1: 첫 방문(조건이 하나도 없음). [나중에]·닫기로 닫으면 uiPrefs에 기억해 다시 저절로 열지 않는다.
  // 같은 실행에서 화면을 다시 그려도 한 번만(firstAutoOpened)
  // P46 D111: 예산이 비어 있으면 [나중에]로 닫았어도 새 세션마다 다시 연다(같은 세션에서 닫았으면 다시 저절로 열지 않음)
  useEffect(() => {
    const hasLink = typeof window !== 'undefined' && /(^#|&)c=/.test(window.location.hash);
    if (popupOpen || autoOpened || linkOpen || hasLink) return;
    if (empty && !dismissed) {
      useConditionUi.setState({ firstAutoOpened: true });
      openQuestionPopup('first', null);
    } else if (noBudget && !budgetPopupClosedThisSession()) {
      useConditionUi.setState({ firstAutoOpened: true });
      openQuestionPopup('budget', null);
    }
  }, [empty, dismissed, noBudget, popupOpen, autoOpened, linkOpen]);
  useEffect(() => () => useAppLayer.setState({ dashOverlay: null }), []);
  // P39 D-2 '동별' 탭 [질문으로 채우기] = 빈 칸 팝업(수동)
  useEffect(() => {
    // P41 E-1 [내 AI로 채우기] = 붙여넣기 시트
    useAppLayer.setState({ openQuestions: () => openQuestionPopup('manual'), openAiFill: () => openAiSheet() });
    return () => useAppLayer.setState({ openQuestions: null, openAiFill: null });
  }, []);

  return (
    <DashModeContext.Provider value={true}>
      <MovedNotice moved={moved} />
      <BudgetBanner />
      <StationMigratedNotice />
      <div className="relative flex min-h-0 flex-1 flex-col" data-testid="dashboard">
        <Map />
      </div>
    </DashModeContext.Provider>
  );
}
