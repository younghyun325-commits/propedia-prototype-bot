/**
 * P40 빈 칸 팝업·내 조건 패널·붙여넣기 안내를 그리는 자리(대시보드·설정 공용 상단 바 묶음 DashTopBarExtras 안, 지연 묶음).
 * - 팝업·패널 본문은 열 때 받는다(React.lazy — 첫 화면 묶음에 넣지 않음).
 * - 뒤로 가기로 cp=1이 사라지면 패널을 닫고, 처음 들어올 때 cp=1이 있으면 지운다(새로 고침하면 닫힌 채 시작).
 * - 지도 범례 "[넣기]" 같은 칩 편집 요청(lib/chipEditorRequest)은 대시보드에서 패널의 그 항목 줄로 연다(칩 줄이 따로 편집 화면을 갖지 않음).
 * - P41 C-3: 주소의 `#c=` 조건 링크를 읽어 미리보기(LinkPreview) → 적용·그만두기 뒤 주소에서 replace로 지움, 못 읽으면 안내 한 줄.
 *   적용 뒤 10초 [되돌리기](link-undo-notice).
 * - P41 E: '내 AI로 채우기' 시트(AiFillSheet, 주소 ai=1 — 뒤로 가기로 닫힘, 새로 고침하면 닫힌 채 시작).
 */
import { lazy, Suspense, useEffect } from 'react';
import { useChipEditorRequest } from '../../lib/chipEditorRequest';
import { chipToField } from '../../lib/conditionPanelModel';
import {
  dropAiSheetFromUrlOnLoad,
  dropLinkHash,
  dropPanelFromUrlOnLoad,
  openConditionPanel,
  showUndo,
  syncAiSheetWithUrl,
  syncPanelWithUrl,
  useConditionUi,
} from '../../lib/conditionUiStore';
import { NOTICE_MS } from '../../lib/useConditionCalc';
import { runPasteFlow } from '../../lib/pasteFlow';
import type { ParsedLink } from '../../domain/conditionLink';
import { LINK_UNDO_MS, readLinkFromHash, readPurposeFromUrl } from '../../lib/linkApply';
import { LINK_COPY } from '../../lib/conditionCopy';
import { revertConditionBatch } from '../../lib/conditionProfileStore';
import { PURPOSE_CHANGED_TOAST, PURPOSE_TOAST_MS } from '../../lib/purposeCopy';

const QuestionPopup = lazy(() => import('./QuestionPopup'));
const ConditionPanel = lazy(() => import('./ConditionPanel'));
const LinkPreview = lazy(() => import('./LinkPreview'));
const AiFillSheet = lazy(() => import('./AiFillSheet'));

export default function ConditionOverlays() {
  const popup = useConditionUi((s) => s.popup);
  const panel = useConditionUi((s) => s.panel);
  const notice = useConditionUi((s) => s.pasteNotice);
  const linkPreview = useConditionUi((s) => s.linkPreview);
  const undo = useConditionUi((s) => s.undo);
  const aiSheet = useConditionUi((s) => s.aiSheet);
  const purposeToast = useConditionUi((s) => s.purposeToast);

  useEffect(() => {
    dropPanelFromUrlOnLoad();
    dropAiSheetFromUrlOnLoad();
    // P53 목적만 든 주소(c= 없음)
    readPurposeFromUrl();
    readLinkFromHash();
    const onHash = () => readLinkFromHash();
    window.addEventListener('hashchange', onHash);
    const on = () => {
      syncPanelWithUrl();
      syncAiSheetWithUrl();
    };
    window.addEventListener('popstate', on);
    // 화면 검사용 빌드(build:review)에서만: 붙여넣기 흐름 캡처(p40-popup-after-paste)를 위해 결과 입구를 연다. 운영 빌드에는 없다(check:dist)
    if (import.meta.env.MODE === 'review') (window as unknown as { __propediaPaste?: typeof runPasteFlow }).__propediaPaste = runPasteFlow;
    return () => {
      window.removeEventListener('popstate', on);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  // P41 적용 뒤 10초 [되돌리기]
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => {
      if (useConditionUi.getState().undo?.id === undo.id) useConditionUi.setState({ undo: null });
    }, LINK_UNDO_MS);
    return () => clearTimeout(t);
  }, [undo]);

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

  // P53 목적을 바꾼 뒤 알림 3초
  useEffect(() => {
    if (!purposeToast) return;
    const t = setTimeout(() => {
      if (useConditionUi.getState().purposeToast === purposeToast) useConditionUi.setState({ purposeToast: null });
    }, PURPOSE_TOAST_MS);
    return () => clearTimeout(t);
  }, [purposeToast]);

  return (
    <>
      {purposeToast && (
        <div role="status" aria-live="polite" className="fixed left-1/2 top-16 z-40 -translate-x-1/2 rounded-control bg-primary-soft-gradient px-4 py-2 text-sm text-primary-ink shadow" data-testid="purpose-toast">
          {PURPOSE_CHANGED_TOAST}
        </div>
      )}
      {notice && (
        <div role="status" aria-live="polite" className="fixed left-1/2 top-16 z-40 -translate-x-1/2 rounded-control bg-primary-soft-gradient px-4 py-2 text-sm text-primary-ink shadow" data-testid="paste-notice">
          {notice.text}
        </div>
      )}
      {undo && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-16 z-40 flex -translate-x-1/2 items-center gap-3 rounded-control bg-primary-soft-gradient px-4 py-2 text-sm text-primary-ink shadow"
          data-testid="link-undo-notice"
        >
          <span>{undo.text}</span>
          {undo.batchId && (
            <button
              type="button"
              className="shrink-0 whitespace-nowrap rounded-control border border-primary-border bg-white px-2 py-0.5 text-sm font-semibold"
              onClick={() => {
                revertConditionBatch(undo.batchId!, 'link');
                showUndo(LINK_COPY.undone, null);
              }}
              data-testid="link-undo"
            >
              {LINK_COPY.undo}
            </button>
          )}
        </div>
      )}
      <Suspense fallback={null}>
        {linkPreview && (
          <LinkPreview
            key={linkPreview.seq}
            link={linkPreview.link as ParsedLink}
            variant="link"
            onDone={() => {
              useConditionUi.setState({ linkPreview: null });
              dropLinkHash();
            }}
          />
        )}
        {popup && <QuestionPopup key={popup.at} reason={popup.reason} purpose={!!popup.purpose} />}
        {panel && <ConditionPanel />}
        {aiSheet && <AiFillSheet key={aiSheet.seq} />}
      </Suspense>
    </>
  );
}
