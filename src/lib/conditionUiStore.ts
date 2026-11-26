/**
 * P40 빈 칸 팝업·내 조건 패널의 열림 상태(메모리만, 저장하지 않음). 가벼운 store — 대시보드·상단 바가 import해도 엔진을 끌어오지 않는다.
 *
 * - 팝업이 저절로 열리는 때는 둘뿐(0-C): 첫 방문(조건이 하나도 없음, uiPrefs firstVisitDismissed가 아님) · AI 붙여넣기 뒤 판정에 필요한 빈 칸이 남음.
 *   그 밖에는 [질문으로 채우기]·[빈 칸 질문으로 채우기]로만 연다(reason 'manual').
 * - '잘 모르겠어요'로 넘긴 항목은 이번 세션 동안 자동 팝업에서 묻지 않는다(skipped, 새로 고침하면 비워짐).
 * - 내 조건 패널: 열면 주소에 cp=1을 push, 닫으면 뒤로 가기와 같다(우리가 push했으면 history.back, 아니면 cp만 지움).
 */
import { create } from 'zustand';
import type { ConditionGroup } from '../domain/conditionForm';

/** P46 'budget' = 예산이 비어 새 세션에 저절로 다시 연 팝업(첫 방문이 아님) */
export type PopupReason = 'first' | 'budget' | 'paste' | 'manual';

/**
 * P46 D111: 예산(보유 자산 합계)이 비어 있으면 세션마다 팝업이 저절로 열린다. 같은 세션에서 닫았으면 다시 저절로 열지 않는다.
 * sessionStorage에 표시 하나만(값 없음). 쓸 수 없으면(사생활 보호 창 등) 메모리 표시로.
 */
const BUDGET_CLOSED_KEY = 'propedia-budget-popup-closed';
let budgetClosedMem = false;
export function budgetPopupClosedThisSession(): boolean {
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(BUDGET_CLOSED_KEY) === '1') return true;
  } catch {
    /* 쓸 수 없으면 메모리 표시 */
  }
  return budgetClosedMem;
}
export function markBudgetPopupClosed(): void {
  budgetClosedMem = true;
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(BUDGET_CLOSED_KEY, '1');
  } catch {
    /* 메모리 표시만 */
  }
}
/** 테스트·새 세션 흉내: 표시 지우기 */
export function resetBudgetPopupClosed(): void {
  budgetClosedMem = false;
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(BUDGET_CLOSED_KEY);
  } catch {
    /* 없음 */
  }
}

export interface ConditionUiState {
  /** P53 purpose: 맨 앞에 목적 단계를 넣는가(첫 방문 자동 팝업·첫 방문에 링크로 들어와 연 팝업) */
  popup: { reason: PopupReason; opener: HTMLElement | null; at: number; purpose?: boolean } | null;
  /** P53 D176 목적이 활용 방식을 미리 골랐을 때 활용 방식 줄을 잠깐 강조(seq — 바뀔 때마다 다시) */
  pathFlash: number | null;
  /** P53 목적을 바꾼 뒤 알림(3초) */
  purposeToast: number | null;
  skipped: ReadonlySet<string>;
  /** 붙여넣기 결과 한 줄(6초 뒤 지움) */
  pasteNotice: { id: number; text: string } | null;
  panel: { focusKey: string | null; group: ConditionGroup | null; pushed: boolean; opener: HTMLElement | null; seq: number } | null;
  /** 이번 실행에서 첫 방문 팝업을 이미 저절로 열었는지(대시보드를 다시 그려도 한 번만) */
  firstAutoOpened: boolean;
  /**
   * P41 C-3 주소의 `#c=` 링크 미리보기(읽은 결과만 — 링크 글은 저장하지 않음). 'bad'면 "링크를 읽지 못했어요" 안내.
   * 값은 domain/conditionLink ParsedLink(이 store는 엔진을 import하지 않으려고 unknown으로 둔다).
   */
  linkPreview: { link: unknown; seq: number } | null;
  /** P41 적용 뒤 10초 [되돌리기](묶음 id가 없으면 안내만) */
  undo: { id: number; text: string; batchId: string | null } | null;
  /** P41 E '내 AI로 채우기' 시트(주소 ai=1, 열 때 push) */
  aiSheet: { pushed: boolean; opener: HTMLElement | null; seq: number } | null;
}

export const useConditionUi = create<ConditionUiState>()(() => ({
  popup: null,
  skipped: new Set<string>(),
  pasteNotice: null,
  panel: null,
  firstAutoOpened: false,
  linkPreview: null,
  undo: null,
  aiSheet: null,
  pathFlash: null,
  purposeToast: null,
}));

let flashSeq = 0;
/** P53 활용 방식 줄 강조(움직임 줄이기 설정이면 부르는 쪽이 강조를 그리지 않음) */
export function flashPath(): void {
  flashSeq += 1;
  useConditionUi.setState({ pathFlash: flashSeq });
}
let toastSeq = 0;
export function showPurposeToast(): void {
  toastSeq += 1;
  useConditionUi.setState({ purposeToast: toastSeq });
}

/** 테스트·새 분석용: 메모리 상태 처음으로 */
export function resetConditionUi(): void {
  aiBackPendingSeq = null;
  resetBudgetPopupClosed();
  useConditionUi.setState({ popup: null, skipped: new Set<string>(), pasteNotice: null, panel: null, firstAutoOpened: false, linkPreview: null, undo: null, aiSheet: null, pathFlash: null, purposeToast: null });
}

let undoSeq = 0;
/** 적용 뒤 안내 + [되돌리기](10초, ConditionOverlays가 지움) */
export function showUndo(text: string, batchId: string | null): void {
  undoSeq += 1;
  useConditionUi.setState({ undo: { id: undoSeq, text, batchId } });
}

let linkSeq = 0;
export function openLinkPreview(link: unknown): void {
  linkSeq += 1;
  useConditionUi.setState({ linkPreview: { link, seq: linkSeq } });
}

// ── P41 E '내 AI로 채우기' 시트 + 주소 ai=1(cp=1과 같은 규칙: 열 때 push, 뒤로 가기로 닫힘, 새로 고침하면 닫힌 채 시작) ──

const AI_KEY = 'ai';
export function urlHasAiSheet(search: string = typeof window === 'undefined' ? '' : window.location.search): boolean {
  return new URLSearchParams(search).get(AI_KEY) === '1';
}
function searchWithAi(search: string, on: boolean): string {
  const q = new URLSearchParams(search);
  if (on) q.set(AI_KEY, '1');
  else q.delete(AI_KEY);
  const s = q.toString().replaceAll('%2C', ',').replaceAll('%3A', ':');
  return s ? `?${s}` : '';
}
let aiSeq = 0;
/**
 * P43 A-2: 닫기의 history.back()은 popstate가 **나중에** 온다. 그 사이에 다시 열면 주소에 아직 ai=1이 남아 있어 push를 건너뛰고,
 * 늦게 온 popstate가 새로 연 시트를 닫았다(tests/p43-flaky-close). back()을 부른 때의 seq를 기억해, 그 뒤에 연 시트는 popstate에 닫지 않고 ai=1을 다시 쌓는다.
 */
let aiBackPendingSeq: number | null = null;
export function openAiSheet(opener: HTMLElement | null = activeEl()): void {
  const cur = useConditionUi.getState().aiSheet;
  let pushed = cur?.pushed ?? false;
  if (!cur && typeof window !== 'undefined' && !urlHasAiSheet() && aiBackPendingSeq === null) {
    window.history.pushState(window.history.state, '', `${window.location.pathname}${searchWithAi(window.location.search, true)}${window.location.hash}`);
    pushed = true;
  }
  aiSeq += 1;
  // 내 조건 패널에서 열면 패널 위에 겹친다(닫으면 뒤로 가기 한 번 = 패널로 돌아감)
  useConditionUi.setState({ aiSheet: { pushed, opener: cur?.opener ?? opener, seq: aiSeq } });
}
export function closeAiSheet(): void {
  const cur = useConditionUi.getState().aiSheet;
  if (!cur) return;
  useConditionUi.setState({ aiSheet: null });
  const op = cur.opener;
  if (op && op.isConnected) setTimeout(() => op.isConnected && op.focus(), 0);
  if (typeof window === 'undefined' || !urlHasAiSheet()) return;
  if (cur.pushed) {
    aiBackPendingSeq = cur.seq;
    window.history.back();
  } else window.history.replaceState(window.history.state, '', `${window.location.pathname}${searchWithAi(window.location.search, false)}${window.location.hash}`);
}
/** 뒤로 가기로 ai=1이 사라지면 닫는다(popstate). 닫기가 부른 back()의 popstate면 그 뒤에 다시 연 시트는 닫지 않는다(P43 A-2) */
export function syncAiSheetWithUrl(): void {
  const pending = aiBackPendingSeq;
  aiBackPendingSeq = null;
  const cur = useConditionUi.getState().aiSheet;
  if (pending !== null && cur && cur.seq > pending) {
    if (typeof window !== 'undefined' && !urlHasAiSheet()) {
      window.history.pushState(window.history.state, '', `${window.location.pathname}${searchWithAi(window.location.search, true)}${window.location.hash}`);
      useConditionUi.setState({ aiSheet: { ...cur, pushed: true } });
    }
    return;
  }
  if (!urlHasAiSheet() && cur) useConditionUi.setState({ aiSheet: null });
}
/** 새로 고침(처음 들어옴)에 ai=1이 있으면 닫힌 채 시작하고 주소에서 지운다 */
export function dropAiSheetFromUrlOnLoad(): void {
  if (typeof window === 'undefined' || !urlHasAiSheet()) return;
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${searchWithAi(window.location.search, false)}${window.location.hash}`);
}

/** 주소에서 `#c=…`를 지운다(replace — 뒤로 가기 기록을 남기지 않음) */
export function dropLinkHash(): void {
  if (typeof window === 'undefined') return;
  if (!/(^#|&)c=/.test(window.location.hash)) return;
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
}

const activeEl = (): HTMLElement | null => (typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null));

/** P53 목적 단계는 첫 방문 자동 팝업에 늘 들어간다(opts.purpose로 다른 이유에도 넣을 수 있음 — 첫 방문에 링크로 들어온 경우) */
export function openQuestionPopup(reason: PopupReason, opener: HTMLElement | null = activeEl(), opts: { purpose?: boolean } = {}): void {
  const purpose = opts.purpose ?? reason === 'first';
  useConditionUi.setState({ popup: { reason, opener, at: Date.now(), ...(purpose ? { purpose: true } : {}) } });
}
export function closeQuestionPopup(): void {
  const op = useConditionUi.getState().popup?.opener;
  useConditionUi.setState({ popup: null });
  // 닫으면 연 단추로 포커스를 돌려준다
  if (op && op.isConnected) setTimeout(() => op.isConnected && op.focus(), 0);
}
export function skipQuestion(key: string): void {
  const next = new Set(useConditionUi.getState().skipped);
  next.add(key);
  useConditionUi.setState({ skipped: next });
}

let noticeSeq = 0;
export function showPasteNotice(text: string): void {
  noticeSeq += 1;
  useConditionUi.setState({ pasteNotice: { id: noticeSeq, text } });
}

// ── 내 조건 패널 + 주소 cp=1 ──────────────────────────────

const PANEL_KEY = 'cp';

export function urlHasPanel(search: string = typeof window === 'undefined' ? '' : window.location.search): boolean {
  return new URLSearchParams(search).get(PANEL_KEY) === '1';
}
function searchWith(search: string, on: boolean): string {
  const q = new URLSearchParams(search);
  if (on) q.set(PANEL_KEY, '1');
  else q.delete(PANEL_KEY);
  const s = q.toString().replaceAll('%2C', ',').replaceAll('%3A', ':');
  return s ? `?${s}` : '';
}

/** 패널 열기(이미 열렸으면 고를 항목만 바꿈). 주소에 cp=1 push */
let panelSeq = 0;
export function openConditionPanel(focusKey: string | null = null, group: ConditionGroup | null = null, opener: HTMLElement | null = activeEl()): void {
  const cur = useConditionUi.getState().panel;
  let pushed = cur?.pushed ?? false;
  if (!cur && typeof window !== 'undefined' && !urlHasPanel()) {
    window.history.pushState(window.history.state, '', `${window.location.pathname}${searchWith(window.location.search, true)}${window.location.hash}`);
    pushed = true;
  }
  panelSeq += 1;
  useConditionUi.setState({ panel: { focusKey, group, pushed, opener: cur?.opener ?? opener, seq: panelSeq } });
}

/** 패널 닫기 = 뒤로 가기와 같은 동작. 연 단추로 포커스를 돌려준다 */
export function closeConditionPanel(): void {
  const cur = useConditionUi.getState().panel;
  if (!cur) return;
  useConditionUi.setState({ panel: null });
  const op = cur.opener;
  if (op && op.isConnected) setTimeout(() => op.isConnected && op.focus(), 0);
  if (typeof window === 'undefined' || !urlHasPanel()) return;
  if (cur.pushed) window.history.back();
  else window.history.replaceState(window.history.state, '', `${window.location.pathname}${searchWith(window.location.search, false)}${window.location.hash}`);
}

/** 뒤로 가기로 cp=1이 사라지면 닫는다(popstate) */
export function syncPanelWithUrl(): void {
  if (!urlHasPanel() && useConditionUi.getState().panel) useConditionUi.setState({ panel: null });
}

/** 새로 고침(처음 들어옴)에 cp=1이 있으면 닫힌 채 시작하고 주소에서 지운다 */
export function dropPanelFromUrlOnLoad(): void {
  if (typeof window === 'undefined' || !urlHasPanel()) return;
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${searchWith(window.location.search, false)}${window.location.hash}`);
}
