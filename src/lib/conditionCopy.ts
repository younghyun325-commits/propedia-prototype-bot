/**
 * P40 빈 칸 팝업·내 조건 패널·AI 붙여넣기 안내 문구 한 곳(쉬운 말 규칙 1-2·금지어 검사 대상, tests/p40-banned-words).
 * 항목 이름·값 이름은 여기 두지 않는다(domain/conditionForm 하나), 출처 이름은 lib/dashCopy SOURCE_BADGE_LABEL 하나.
 */
import { withJosa } from './josa';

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
  /** P46 D111 예산 문항 직접 입력 */
  manual: '직접 넣기(만 원)',
  manualNext: '이 금액으로 보기',
} as const;

/** P46 D111 AI 링크·붙여넣기·연결 코드 뒤 예산 문항 첫 줄 */
export const BUDGET_AI_NOTE = 'AI는 돈 정보를 받지 않아요. 여기서 직접 넣어 주세요.';
/** P46 D111 지도 위 고정 띠(닫기 없음, 예산이 들어가면 사라짐) — 글자 예산 budget-banner 40자 */
export const BUDGET_BANNER_TEXT = '집 사는 데 쓸 수 있는 돈을 넣어야 색이 정확해져요.';
export const BUDGET_BANNER_ACTION = '넣기';
/** P46 D112 설정 계산 화면(S02) 대출 선택 아래 한 줄 */
export const LOAN_MAP_NOTE = '대출을 더한 결과는 지도에서 파랑으로 보여요.';

export const PANEL_COPY = {
  title: '내 조건',
  dialogLabel: '내 조건 보기·바꾸기',
  filled: '채운 조건',
  /** P42d 이름 'AI가 채움' → 'AI가 추론'(출처 이름은 lib/dashCopy SOURCE_BADGE_LABEL과 같음) */
  llm: 'AI가 추론',
  /** P42d 'AI가 추론' 배지를 누르거나 포커스했을 때 why가 없으면 */
  whyFallback: 'AI가 대화를 보고 추론한 값이에요. 맞는지 확인해 주세요.',
  whyLabel: '추론한 까닭',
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
  /** P42 연결 코드로 받은 조건 */
  connectTitle: 'AI가 연결 코드로 보낸 조건이에요',
  replaceConnect: '받은 조건으로 바꾸기',
  statNew: '새로 채움',
  statChanged: '바뀜',
  statKept: '그대로 둠',
  /** P42d 네 번째 칸 */
  statInferred: 'AI가 추론',
  /** P42d 맨 위 한 줄(추론 0개면 없음) */
  inferredHead: (n: number) => `AI가 추론한 값이 ${n}개 있어요. 맞는지 확인해 주세요.`,
  /** P42d why 줄 펼치기·접기(읽기 프로그램용 이름) */
  whyExpand: '추론한 까닭 전부 보기',
  whyCollapse: '추론한 까닭 접기',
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

/** P41 E '내 AI로 채우기' 시트(입구 단추 이름도 여기 하나) */
export const AI_FILL_COPY = {
  entry: '내 AI로 채우기',
  title: '내 AI로 채우기',
  close: '닫기',
  step1: '1. AI에게 줄 안내문',
  step1Desc: '안내문을 복사해 쓰던 AI 대화에 붙여 넣어 주세요.',
  copy: '안내문 복사',
  copied: '복사했어요',
  copyFailed: '복사하지 못했어요. 안내문 보기에서 직접 골라 복사해 주세요.',
  guideToggle: '안내문 보기',
  mcpLine: "MCP를 연결했다면 AI에게 '프로피디아 조건 링크 만들어 줘'라고만 말하면 돼요.",
  toSettings: '내 AI 연결',
  step2: '2. AI 답 붙여넣기',
  pasteLabel: 'AI 답(조건 묶음이나 조건 링크)',
  read: '읽기',
  back: '다시 붙여넣기',
  failDropped: (n: number) => `읽지 않은 항목 ${n}개`,
} as const;

/** P41 F 설정 '내 AI 연결' */
export const AI_CONNECT_COPY = {
  menu: '내 AI 연결',
  urlTitle: 'MCP 주소',
  copy: '복사',
  copied: '복사했어요',
  line1: 'AI 앱의 커넥터(MCP) 설정에 이 주소를 넣으면, AI가 대화를 보고 조건 링크를 만들어 줘요.',
  line2: '이 연결은 읽기만 해요. 링크를 누르기 전에는 앱에 아무것도 들어오지 않아요.',
  appsTitle: 'AI 앱별 연결 방법',
  /** 앱 이름과 일반 문장만(각 앱의 메뉴 이름·단계는 확인 전이라 쓰지 않음, P42에서 채움) */
  apps: ['Claude', 'ChatGPT', '그 밖의 AI 앱'],
  appsLine: '커넥터·MCP 설정에서 원격 서버 주소를 추가해요.',
  noMcpTitle: 'MCP가 없는 AI',
  noMcpLine: "MCP를 쓸 수 없는 AI는 '내 AI로 채우기'로 안내문을 주고 답을 붙여 넣어요.",
  noMcpButton: '내 AI로 채우기',
  /** P42 D-2 연결 코드 기능이 켜져 있을 때만 */
  connectLine: 'MCP를 연결한 AI에게는 앱에서 받은 6자리 코드를 말하면 조건이 바로 와요. 앱에서 확인한 뒤 들어가요.',
} as const;

/** P42 D-1 '내 AI로 채우기' 시트의 연결 코드 탭(저장소가 켜져 있을 때만 보인다) */
export const CONNECT_COPY = {
  tabCode: '연결 코드',
  tabPaste: '링크·붙여넣기',
  tabsLabel: '채우는 방법',
  intro: '코드를 받아 AI에게 말하면 조건이 와요. 앱에서 확인한 뒤 들어가요.',
  get: '코드 받기',
  getting: '코드를 받는 중이에요',
  codeLabel: '연결 코드',
  remain: (t: string) => `남은 시간 ${t}`,
  copy: '복사',
  copied: '복사했어요',
  copyFailed: '복사하지 못했어요',
  renew: '새 코드',
  say: (code: string) => `AI에게 '프로피디아 연결 코드 ${withJosa(code, '으로/로')} 내 조건 보내 줘'라고 말해 주세요.`,
  waiting: 'AI가 보내기를 기다리는 중이에요',
  arrived: '조건이 왔어요',
  view: '받은 조건 보기',
  expired: '코드 시간이 지났어요',
  error: '연결이 잠시 안 돼요. 링크·붙여넣기를 써 주세요',
  toPaste: '링크·붙여넣기로',
} as const;

/** 상단 바 "내 조건 n/m" */
export const topbarConditionsLabel = (n: number, m: number): string => `내 조건 ${n}/${m}`;
export const TOPBAR_EMPTY_DOT_LABEL = '판정에 필요한 빈 칸이 있어요';

/** F AI 붙여넣기 결과 한 줄(남은 질문이 0이면 마지막 부분을 뺀다). P42d 추론이 있으면 "(추론 m개)" */
export function pasteNoticeText(filled: number, derived: number, remaining: number, inferred = 0): string {
  const parts = [`AI가 ${filled}개를 채웠어요${inferred > 0 ? `(추론 ${inferred}개)` : ''}`, `답에서 ${derived}개를 정했어요`];
  if (remaining > 0) parts.push(`남은 질문 ${remaining}개`);
  return parts.join(' · ');
}
