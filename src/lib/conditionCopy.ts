/**
 * P40 빈 칸 팝업·내 조건 패널·AI 붙여넣기 안내 문구 한 곳(쉬운 말 규칙 1-2·금지어 검사 대상, tests/p40-banned-words).
 * 항목 이름·값 이름은 여기 두지 않는다(domain/conditionForm 하나), 출처 이름은 lib/dashCopy SOURCE_BADGE_LABEL 하나.
 */

export const POPUP_COPY = {
  dialogLabel: '빈 칸 질문',
  progress: (i: number, n: number) => `${i}/${n}`,
  prev: '이전',
  next: '다음',
  later: '나중에',
  close: '닫기',
  doneTitle: (n: number) => `조건 ${n}개를 채웠어요`,
  answered: '내가 답함',
  derived: '답에서 정함',
  derivedList: '답에서 정한 것 보기',
  toMap: '지도 보기',
  toPanel: '내 조건 전부 보기',
  remaining: (k: number) => `아직 비어 있는 조건 ${k}개`,
  fillLater: '나중에 채우기',
  nothing: '채울 빈 칸이 없어요',
  /** P41 A-1 끝 화면 한 줄(뒤에 값 이름, 오른쪽 [바꾸기]) */
  defaultsKept: '기본값으로 둔 조건:',
  change: '바꾸기',
} as const;

export const PANEL_COPY = {
  title: '내 조건',
  dialogLabel: '내 조건 보기·바꾸기',
  filled: '채운 조건',
  llm: 'AI가 채움',
  derived: '답에서 정함',
  empty: '빈 칸',
  askEmpty: '빈 칸 질문으로 채우기',
  clearAll: '모두 지우기',
  clearConfirmTitle: '모든 조건을 지울까요?',
  clearConfirmBody: '보유 자산·대출 정보까지 모두 지우고 처음 상태로 돌아가요.',
  clearConfirmOk: '모두 지우기',
  change: '바꾸기',
  fill: '채우기',
  save: '저장',
  cancel: '취소',
  close: '닫기',
  groupFilled: (n: number, m: number) => `채움 ${n}/${m}`,
  groupsLabel: '조건 묶음',
  derivedHint: (k: number) => `이 값을 바꾸면 '답에서 정함' ${k}개도 다시 정해져요`,
  chosenHint: '검토 가격은 설정의 자금 구성 도우미에서 골라요',
  resetChosen: '고른 검토 가격 지우기',
  tools: '바뀐 기록·조건 넓혀 보기',
} as const;

/** P41 C-3 조건 링크·AI 답 미리보기 */
export const LINK_COPY = {
  aiTitle: 'AI가 만든 조건 링크예요',
  sharedTitle: '공유받은 조건 링크예요',
  pasteTitle: 'AI 답에서 읽은 조건이에요',
  statNew: '새로 채움',
  statChanged: '바뀜',
  statKept: '그대로 둠',
  keptWhy: '내가 고른 값이라',
  fill: '빈 칸만 채우기',
  replace: '링크 조건으로 바꾸기',
  replacePaste: '읽은 조건으로 바꾸기',
  cancel: '그만두기',
  more: (n: number) => `더 보기(${n}개)`,
  less: '접기',
  dropped: (n: number) => `읽지 않은 항목 ${n}개`,
  nothing: '넣을 수 있는 조건이 없어요',
  bad: '링크를 읽지 못했어요. 지금 조건은 그대로예요.',
  undo: '되돌리기',
  undone: '되돌렸어요',
  arrow: '→',
} as const;
/** 미리보기 목록 기본 줄 수(넘으면 [더 보기]) */
export const LINK_PREVIEW_ROWS = 7;

/** 상단 바 "내 조건 n/m" */
export const topbarConditionsLabel = (n: number, m: number): string => `내 조건 ${n}/${m}`;
export const TOPBAR_EMPTY_DOT_LABEL = '판정에 필요한 빈 칸이 있어요';

/** F AI 붙여넣기 결과 한 줄(남은 질문이 0이면 마지막 부분을 뺀다) */
export function pasteNoticeText(filled: number, derived: number, remaining: number): string {
  const parts = [`AI가 ${filled}개를 채웠어요`, `답에서 ${derived}개를 정했어요`];
  if (remaining > 0) parts.push(`남은 질문 ${remaining}개`);
  return parts.join(' · ');
}
