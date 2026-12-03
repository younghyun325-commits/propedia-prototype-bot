/**
 * A01 E 새 제품(AI 집찾기 비서) 주소·공용 문구 한 곳. 점수·순위·추천 말을 쓰지 않는다(CLAUDE.md 0-2, lib/wording.ts).
 * DS8(D511): 옛 시작 화면·옛 셸(상단 바·하단 탭) 문구와 `/pro` 주소를 지웠다 — 새 화면 문구는 src/copy/plain*.ts.
 */

export const APP_PATHS = {
  home: '/',
  start: '/start',
  import: '/import',
  profile: '/profile',
  list: '/list',
  complex: '/complex/:cxId',
  checkNew: '/check/new',
  reportList: '/report',
  report: '/report/:id',
  watch: '/watch',
  // A08-2 로그인(확인 요청 보낼 때만) · A08-3 내 요청 · A08-4 운영 콘솔
  login: '/login',
  authCallback: '/auth/callback',
  me: '/me',
  meRequest: '/me/requests/:id',
  // A12b 서버 자료 리포트
  meReport: '/me/requests/:id/report',
  ops: '/ops',
  // A13-3 토스 결제위젯(테스트 키만)
  pay: '/pay/:requestId',
  paySuccess: '/pay/success',
  payFail: '/pay/fail',
} as const;

export const SHELL_COPY = {
  backHome: '처음으로',
  comingSoon: '준비 중이에요',
} as const;

/** 자리 화면 제목 */
export const PAGE_TITLES = {
  reportList: '확인 결과',
  report: '확인 결과 리포트',
  notFound: '찾을 수 없어요',
} as const;

export const REPORT_LIST_EMPTY = '아직 확인 결과가 없어요';
export const NOT_FOUND_BODY = '주소가 바뀌었거나 없는 화면이에요.';
