/**
 * A01 E 새 제품(AI 집찾기 비서) 화면 문구 한 곳. 점수·순위·추천 말을 쓰지 않는다(CLAUDE.md 0-2, lib/wording.ts — tests/pivot/app-shell가 검사).
 */
import { PRO_PREFIX } from '../config/home';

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
  pro: PRO_PREFIX,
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
  logo: 'Propedia',
  productName: 'AI 집찾기 비서',
  areaBadge: '강남구',
  conditionChipEmpty: '조건 없음',
  conditionChipLabel: '내 조건',
  conditionChipUnconfirmed: '확인 안 된 값이 있어요',
  loginButton: '로그인',
  loginHint: '로그인은 확인 요청 때 필요해요',
  tabsLabel: '주요 메뉴',
  backHome: '처음으로',
  comingSoon: '준비 중이에요',
} as const;

/** 하단 탭 4개(순서 고정) */
export const TABS = [
  { to: APP_PATHS.profile, label: '조건', testId: 'tab-profile' },
  { to: APP_PATHS.list, label: '리스트', testId: 'tab-list' },
  { to: APP_PATHS.watch, label: '지켜보기', testId: 'tab-watch' },
  { to: APP_PATHS.reportList, label: '확인 결과', testId: 'tab-report' },
] as const;

/** `/` 시작 화면 세 갈래(순위가 아니라 고르는 길 — 순서는 계획서 그대로) */
export const START_COPY = {
  title: '어떻게 시작할까요?',
  lead: '강남구 아파트·오피스텔을 내 조건으로 찾아봐요.',
  ways: [
    {
      to: APP_PATHS.import,
      title: '내 AI 기억으로 시작',
      body: '쓰던 ChatGPT·Claude·Gemini에 질문을 붙여 넣고 답을 가져와요.',
      testId: 'start-way-import',
    },
    {
      to: APP_PATHS.start,
      title: '질문 7개로 시작',
      body: '3분 안에 끝나요. 소득·자산은 구간으로만 물어요.',
      testId: 'start-way-questions',
    },
    {
      to: APP_PATHS.pro,
      title: '직접 입력·지도로 보기',
      body: '기존 투자 지도에서 직접 입력하고 지도로 봐요.',
      testId: 'start-way-pro',
    },
  ],
} as const;

/** 빈 화면 제목(경로마다 하나) */
export const PAGE_TITLES = {
  start: '질문 7개로 시작',
  import: '내 AI 기억 가져오기',
  profile: '내 조건',
  list: '조건 충족 순 리스트',
  complex: '단지 상세',
  checkNew: '확인 요청',
  reportList: '확인 결과',
  report: '확인 결과 리포트',
  watch: '지켜보기',
  notFound: '찾을 수 없어요',
} as const;

export const REPORT_LIST_EMPTY = '아직 확인 결과가 없어요';
export const NOT_FOUND_BODY = '주소가 바뀌었거나 없는 화면이에요.';

/** `/pro` 위 얇은 띠(기존 투자 지도) */
export const PRO_BANNER_TEXT = '기존 투자 지도예요. 새 집찾기는';
export const PRO_BANNER_LINK = '처음으로';
