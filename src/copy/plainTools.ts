/**
 * DS10 S12-4 문구 — 내 결과 `/me` 설정·용어 풀이·요청 목록 파일, 조건 `/profile` 도구(조건 링크·바뀐 기록·돈 계산 더 보기·역 안내),
 * 가져오기 `/import` 연결 코드, 목록 위 `내 조건` 칩. 해요체·결과 먼저, 설명은 접힌 곳 안.
 */
export const plainTools = {
  /** `/me` 설정(옛 /pro 설정 '보기' — 글자 크기. 지도 색 기준은 지도 범례 안, 쉬운 설명은 아래 말 풀이) */
  settings: {
    title: '설정',
    font: '글자 크기',
  },
  /** `/me` 용어 풀이(옛 /glossary) — 열면 받음 */
  glossary: {
    title: '어려운 말 풀이',
    loading: '불러오는 중이에요',
    search: '말 찾기',
    none: '찾는 말이 없어요',
  },
  /** `/me` 내 확인 요청 목록 파일(옛 S17 통화 기록 CSV — 돈 값·전화번호 없음) */
  csv: {
    button: '목록 파일로 받기',
    /** 파일 첫 줄(쉼표로 나눈 칸 이름) */
    headerLine: '요청 번호,상태,요청 날짜,단지 수',
    fileName: 'propedia-requests.csv',
  },
  /** `/profile` 도구 */
  tools: {
    title: '조건 도구',
    share: '조건 링크 복사',
    shareDone: '복사했어요 · 돈 정보는 넣지 않아요',
    shareFail: '복사하지 못했어요',
    history: '바뀐 기록',
    historyEmpty: '아직 바뀐 기록이 없어요',
    historyUndo: '이때로 되돌리기',
    money: '돈 계산 더 보기',
    moneyWait: '계산하는 중이에요',
    moneyNone: '가진 돈 구간을 고르면 계산해요',
    maxPrice: '살 수 있는 집값',
    unverified: '확인 전',
    loans: '대출 상품 비교',
    loansNote: '비교만 해요 · 신청은 은행에서 해요',
    loanRate: (lo: string, hi: string) => `연 ${lo}~${hi}%`,
    mix: '대출 액수별 매달 갚는 돈',
    mixLoan: '대출',
    mixMonthly: '매달',
    mixNote: '30년 동안 같은 금액씩 갚는다고 보고 어림했어요',
    useInList: '이 구간으로 목록 보기',
    useInListNote: '목록은 이 구간을 바로 써요',
  },
  /** 역 옛 기준 안내(옛 '역 5분·10분' → '역 가까움') */
  station: {
    text: '역 조건을 직선거리 기준으로 바꿨어요',
    close: '알겠어요',
  },
  /** 6자리 연결 코드(Upstash가 켜져 있을 때만) */
  connect: {
    title: '연결 코드',
    issue: '코드 받기',
    issuing: '받는 중이에요',
    tell: 'AI에게 이 코드를 말해 주세요',
    remain: (t: string) => `${t} 남았어요`,
    waiting: '조건을 기다리고 있어요',
    arrived: '조건이 왔어요',
    view: '받은 조건 보기',
    expired: '코드가 끝났어요',
    again: '새 코드 받기',
    failed: '코드를 받지 못했어요',
    // DS11 T2(D580) MCP send_conditions 꺼짐 문장과 같은 뜻 — 칸은 숨기지 않고 단추 아래 한 줄
    off: '지금은 연결 코드를 쓸 수 없어요. 붙여 넣기 탭에 대화 내용을 붙여 넣어 주세요',
    applied: (n: number) => `조건 ${n}개를 받았어요 · 확인해 주세요`,
  },
  /** 목록 위 `내 조건` 칩 */
  condChip: {
    label: '내 조건',
    of: (n: number, m: number) => `${n}/${m}`,
  },
} as const;
