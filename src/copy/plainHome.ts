/**
 * DS3-1 새 홈 문구(plain 규칙 그대로 — src/copy/plain.ts 머리말). 화면 묶음마다 문구 파일을 나눠 다른 새 화면이 홈 문구를 받지 않게 한다(D412).
 * 모든 문구 모음은 src/copy/plainAll.ts(시험·사전 검사).
 * DS13(D604~D610): 홈 = 큰 제목(src/content/heroCopy.ts) · 토글 · 검색창 또는 카드 둘 · 바닥글. 옛 아래 상자(도와드리는 방법·약속·요금·자주 묻는 질문)는
 * '이용 방법' 안내 묶음(HomeGuide — `#how`·`#pricing`)으로 옮겼다(문구는 아래 guide 쪽 그대로).
 */
export const plainHome = {
  toggleLabel: '찾는 방법',
  toggle: { known: '봐둔 곳이 있어요', unknown: '아직 못 정했어요' },
  search: {
    label: '단지 이름 검색',
    placeholder: '오피스텔 · 아파트 단지 이름을 입력해 주세요',
    mic: '말로 입력하기',
    micOn: '듣고 있어요',
    // DS13-F F5(D615) 마이크를 처음 누를 때 한 번만(11px 회색)
    micNote: '말한 내용은 브라우저의 음성 인식 기능으로 글자로 바뀌어요.',
    loading: '단지 목록을 불러오고 있어요',
    fail: '단지 목록을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.',
    results: '찾은 단지',
    empty: '찾는 단지가 없어요. 지금은 강남구 단지만 찾을 수 있어요.',
    toUnknown: '조건으로 찾아볼게요',
    types: { apt: '아파트', officetel: '오피스텔' },
  },
  waysLabel: '시작하는 방법',
  ways: {
    start: { title: '질문에 답하기', badge: '가장 쉬워요', go: '시작하기' },
    import: { title: 'AI 대화 가져오기', line: 'ChatGPT·Claude 대화를 붙여 넣거나 바로 연결해요', go: '시작하기' },
  },
  /** "N가지 질문, 3분이면 끝나요" — N은 질문 화면의 실제 질문 수(steps.TOTAL) */
  questionsLine: '{n}가지 질문, 3분이면 끝나요',
  hasCond: '넣어 둔 조건이 있어요',
  hasCondGo: '결과 보기',
  howLink: '이용 방법',
  // ── '이용 방법' 안내 묶음(옛 홈 아래 상자 — 글 그대로) ──
  howTitle: '이렇게 도와드려요',
  /** 번호 카드 4개(순서 = 키 순서) — 이름만(D540) */
  how: {
    s1: { title: '조건 넣기' },
    s2: { title: '맞는 단지 보기' },
    s3: { title: '대신 물어보기' },
    s4: { title: '결과 받기' },
  },
  promiseTitle: '이것만은 지켜요',
  // 시안 문장 "점수·순위 없이…"는 금지어라 같은 뜻으로 바꿈(D400)
  promises: {
    p1: { mark: 'ok', line: '줄 세우지 않고, 내 조건과 맞는지만 보여줘요' },
    p2: { mark: 'unknown', line: "모르는 건 '확인 불가'로 솔직하게 표시해요" },
    p3: { mark: 'ok', line: '거리는 직선거리로 적고, 자료 출처를 밝혀요' },
  },
  priceTitle: '확인 요청 요금',
  /** 금액은 pricing.json — 화면이 "1곳 ○,○○○원"으로 만든다 */
  priceUnit: '1곳',
  priceMax: '최대 5곳 · 답이 없으면 돌려드려요',
  faqTitle: '자주 묻는 질문',
  /** 더보기 4개(기본 모두 닫힘, 순서 = 키 순서) */
  faq: {
    // 시안 질문 "추천해 주는 서비스인가요?"는 금지어라 바꿈(D400)
    f1: { q: '골라 주는 서비스인가요?', a: ['아니요, 조건과 맞는지만 보여줘요', '고르는 건 직접 하세요'] },
    f2: { q: '대신 물어본다는 게 뭔가요?', a: ['근처 중개사무소에 전화로 물어요', '들은 내용을 정리해 드려요'] },
    f3: { q: '내 정보는 어디까지 전달되나요?', a: ['고른 정보만 말해요', '이름·연락처는 고르지 않으면 안 말해요'] },
    f4: { q: '답을 못 받으면요?', a: ['그 단지 요금은 돌려드려요'] },
  },
  guideClose: '닫기',
  footer: { terms: '이용약관', privacy: '개인정보처리방침', sources: '자료 출처' },
} as const;
