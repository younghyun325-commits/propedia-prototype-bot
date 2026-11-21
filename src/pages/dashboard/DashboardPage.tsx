/**
 * P38 지도 대시보드(`/`): S13 지도 화면을 대시보드 모드(DashModeContext)로 감싼다. 계산·판정은 S13과 같다(같은 화면 코드).
 * - C-1 숨긴 주소에서 보내져 왔으면(state.moved) 안내 한 줄을 한 번(닫으면 uiPrefs movedNoticeSeen).
 * - C-2 첫 방문 카드(조건이 비었고 [나중에]로 닫지 않았을 때): [질문으로 채우기] = P31 질문 3개를 지도 위 모달로. 자동으로 뜨는 팝업은 없다.
 */
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { DashModeContext } from '../../lib/dashMode';
import { SCREEN_COMPONENTS } from '../../lazyScreens';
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

export default function DashboardPage() {
  const loc = useLocation();
  const moved = (loc.state as { moved?: boolean } | null)?.moved === true;
  const dismissed = useUiPrefs((s) => s.firstVisitDismissed);
  const empty = useConditionsEmpty();
  const [modal, setModal] = useState(false);
  const showCard = empty && !dismissed && !modal;
  const Map = SCREEN_COMPONENTS.S13.Component;

  useEffect(() => {
    useAppLayer.setState({
      dashOverlay: showCard ? (
        <FirstVisitCard onFill={() => setModal(true)} onLater={() => useUiPrefs.getState().setFirstVisitDismissed(true)} />
      ) : null,
    });
  }, [showCard]);
  useEffect(() => () => useAppLayer.setState({ dashOverlay: null }), []);
  // P39 D-2 '동별' 탭 [질문으로 채우기]는 첫 방문 카드와 같은 모달
  useEffect(() => {
    useAppLayer.setState({ openQuestions: () => setModal(true) });
    return () => useAppLayer.setState({ openQuestions: null });
  }, []);

  return (
    <DashModeContext.Provider value={true}>
      <MovedNotice moved={moved} />
      <div className="relative flex min-h-0 flex-1 flex-col" data-testid="dashboard">
        <Map />
      </div>
      {modal && <QuestionModal onClose={() => setModal(false)} />}
    </DashModeContext.Provider>
  );
}
