/**
 * P40 빈 칸 팝업·내 조건 패널·붙여넣기 안내를 그리는 자리(대시보드·설정 공용 상단 바 묶음 DashTopBarExtras 안, 지연 묶음).
 * - 팝업·패널 본문은 열 때 받는다(React.lazy — 첫 화면 묶음에 넣지 않음).
 * - 뒤로 가기로 cp=1이 사라지면 패널을 닫고, 처음 들어올 때 cp=1이 있으면 지운다(새로 고침하면 닫힌 채 시작).
 * - 지도 범례 "[넣기]" 같은 칩 편집 요청(lib/chipEditorRequest)은 대시보드에서 패널의 그 항목 줄로 연다(칩 줄이 따로 편집 화면을 갖지 않음).
 */
import { lazy, Suspense, useEffect } from 'react';
import { useChipEditorRequest } from '../../lib/chipEditorRequest';
import { chipToField } from '../../lib/conditionPanelModel';
import { dropPanelFromUrlOnLoad, openConditionPanel, syncPanelWithUrl, useConditionUi } from '../../lib/conditionUiStore';
import { NOTICE_MS } from '../../lib/useConditionCalc';
import { runPasteFlow } from '../../lib/pasteFlow';

const QuestionPopup = lazy(() => import('./QuestionPopup'));
const ConditionPanel = lazy(() => import('./ConditionPanel'));

export default function ConditionOverlays() {
  const popup = useConditionUi((s) => s.popup);
  const panel = useConditionUi((s) => s.panel);
  const notice = useConditionUi((s) => s.pasteNotice);

  useEffect(() => {
    dropPanelFromUrlOnLoad();
    const on = () => syncPanelWithUrl();
    window.addEventListener('popstate', on);
    // 화면 검사용 빌드(build:review)에서만: 붙여넣기 흐름 캡처(p40-popup-after-paste)를 위해 결과 입구를 연다. 운영 빌드에는 없다(check:dist)
    if (import.meta.env.MODE === 'review') (window as unknown as { __propediaPaste?: typeof runPasteFlow }).__propediaPaste = runPasteFlow;
    return () => window.removeEventListener('popstate', on);
  }, []);

  const req = useChipEditorRequest((s) => s.key);
  useEffect(() => {
    if (!req) return;
    useChipEditorRequest.setState({ key: null });
    openConditionPanel(chipToField(req));
  }, [req]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => {
      if (useConditionUi.getState().pasteNotice?.id === notice.id) useConditionUi.setState({ pasteNotice: null });
    }, NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice]);

  return (
    <>
      {notice && (
        <div role="status" aria-live="polite" className="fixed left-1/2 top-16 z-40 -translate-x-1/2 rounded-control bg-primary-soft-gradient px-4 py-2 text-sm text-primary-ink shadow" data-testid="paste-notice">
          {notice.text}
        </div>
      )}
      <Suspense fallback={null}>
        {popup && <QuestionPopup key={popup.at} reason={popup.reason} />}
        {panel && <ConditionPanel />}
      </Suspense>
    </>
  );
}
