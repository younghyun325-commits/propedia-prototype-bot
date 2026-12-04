/**
 * DS2-1 새 디자인 화면 문구 한 곳 — `plain.<화면>.<자리>`. 새 화면(DS3~, ui.v2)은 문구를 여기(와 화면 묶음별 문구 파일)에서만 가져온다(기존 화면 문구는 옮기지 않음).
 * DS3(D412): 홈·로그인·가져오기 문구는 화면 묶음마다 따로 받게 src/copy/plainHome·plainLogin·plainImport.ts로 나눴다(셸·다른 화면이 그 글을 받지 않게).
 * 이 파일은 공용(common)·질문(start)·직접 고르기(profile)·상세(detail)·전시 예시(devSample). 모든 문구 모음은 src/copy/plainAll.ts(사전 검사가 봄).
 * 값은 문자열 또는 개조식 배열. 규칙(tests/copy/plain-dictionary가 plainAll로 확인):
 * - 금지어(점수·순위·추천·도보·걸어서) 없음, 전문 용어(src/copy/glossary.ts)는 `more` 아래 개조식에서만
 * - 버튼 10자(공백 포함) · 제목 20자 · 설명 35자 · 카드 줄 22자 · 더보기 3줄·25자(공백 제외) — copy:budget과 같은 한도
 * - 규제 범위·기간·숫자는 쓰지 않는다(regulations.yaml이 맡음). 가격 숫자는 data-src/pricing.yaml(pricing.json)에서만.
 * - 두 줄 제목은 `title: [첫 줄, 둘째 줄]` + `titleHi`(파랑으로 칠할 말, 둘 중 한 줄 안) — 두 줄 합쳐 20자 이하(tests/ds3).
 */
export const plain = {
  common: {
    next: '다음',
    unsure: '잘 모르겠어요',
    add: '담기',
    more: '자세히',
    close: '접기',
    start: '시작하기',
    back: '뒤로',
    priceUnknown: '가격 확인 불가 ?',
    unknown: '확인 불가',
  },
  start: {
    backQuestion: '뒤로 가기',
    // DS10 S11(D540) 짧은 말
    skip: '넘기기',
    skipCommute: '없어요 · 건너뛰기',
    toList: '단지 보기',
    // DS10 S11(D540) 처음 보이는 글 줄이기 — "지금" 뺌
    count: '맞는 단지',
    countUnit: '곳',
    countWait: '맞는 단지를 세고 있어요',
    preview: '미리 보기',
    panelTitle: '내 조건',
    panelEmpty: '아직',
    moneyNote: '구간으로만 받아요. 정확한 금액은 저장하지 않아요',
    // 일곱 질문 — 순서·선택지·저장 키는 지금 질문 정의 그대로(A02), 제목만 쉬운 말로
    q: {
      // DS10 S11(D540) 짧은 제목(선택지가 "○○ 집"이라 집 말은 선택지에)
      use: { title: ['어떻게', '써요?'], titleHi: '어떻게', label: '집 쓰임' },
      // DS4 P1(D413): 저장 칸이 '대출을 뺀 현금'이라 "쓸 수 있는 돈"(대출 포함으로 읽힘) 대신 "지금 가진 돈"
      cash: { title: ['지금 가진 돈은', '얼마인가요?'], titleHi: '지금 가진 돈', label: '지금 가진 돈', desc: '대출은 빼고 가진 돈만요. 대략 골라도 괜찮아요.' },
      loan: { title: ['대출도', '쓸 생각인가요?'], titleHi: '대출', label: '대출', sub: '세금 떼기 전 한 해 소득은요?' },
      homes: { title: ['지금 가진 집이', '있나요?'], titleHi: '가진 집', label: '지금 집', sub: '그 집을 팔면 얼마쯤 들어오나요?' },
      commute: { title: ['자주 가는 곳이', '있나요?'], titleHi: '자주 가는 곳', label: '자주 가는 곳', search: '역·동네 이름으로 찾기', none: '찾는 곳이 목록에 없어요', sub: '얼마나 걸려도 괜찮아요?' },
      household: { title: ['누구와 함께', '살 건가요?'], titleHi: '누구와', label: '함께 사는 사람', subKids: '아이는 몇 명이에요?', subKidsAge: '첫째는 몇 살쯤이에요?' },
      moveIn: { title: ['언제까지', '들어가고 싶나요?'], titleHi: '언제까지', label: '들어갈 때' },
    },
    yes: '예',
    no: '아니오',
    any: '상관없어요',
    kids: ['1명', '2명', '3명 이상'],
    use: { live: '바로 살 집', later: '나중에 살 집', rent: '세 놓을 집' },
    homes: { none: '없어요', one_sell: '1채, 팔 거예요', one_keep: '1채, 계속 가져요', two_plus: '2채 이상' },
    household: { single: '혼자', couple: '부부', couple_kids: '부부+아이', other: '그 밖' },
    kidsAge: { infant: '학교 가기 전', elementary: '초등학생', middle_high: '중·고등학생', adult: '어른' },
    moveIn: { '3m': '3개월 안', '6m': '6개월 안', '1y': '1년 안', '2y': '2년 안', any: '상관없어요' },
    help: {
      use: { title: '어떤 걸 골라야 할지 모르겠어요', bullets: ['지금 이사할 집이면 바로 살 집', '나중에 들어갈 거면 나중에 살 집', '세 받을 거면 세 놓을 집'] },
      cash: { title: '얼마로 할지 모르겠어요', bullets: ['예금·현금처럼 바로 쓸 돈이에요', '대출은 다음 질문에서 물어요', '넓게 골라도 나중에 바꿀 수 있어요'] },
      loan: { title: '소득은 왜 묻나요?', bullets: ['빌릴 수 있는 돈을 어림하려고요', '구간으로만 받고 저장해요', '모르면 건너뛰어도 돼요'] },
      homes: { title: '지금 집은 왜 묻나요?', bullets: ['팔 집이 있으면 쓸 돈이 늘어요', '집 수에 따라 규칙이 달라요', '모르면 건너뛰어도 돼요'] },
      commute: { title: '걸리는 시간은 어떻게 재나요?', bullets: ['걸리는 시간은 자료를 준비 중이에요', '지금은 고른 곳만 기억해요', '나중에 바꿀 수 있어요'] },
      household: { title: '가족은 왜 묻나요?', bullets: ['아이가 있으면 학교를 함께 봐요', '방 수를 고를 때도 써요', '모르면 건너뛰어도 돼요'] },
      moveIn: { title: '날짜를 정하지 않았어요', bullets: ['상관없어요를 골라도 돼요', '나중에 바꿀 수 있어요'] },
    },
  },
  /** DS12-A A6(D588) 시작 팝업(로그인한 사람 — 조건이 없을 때 · 7일 넘게 지나 다시 왔을 때) */
  startPopup: {
    close: '닫기',
    startTitle: '어떤 목적으로 집을 찾으세요?',
    startDesc: '목적을 고르고 조건을 넣으면 맞는 단지를 모아 드려요.',
    startGo: '조건 넣기',
    confirmTitle: '조건이 그대로인지 확인해 볼까요?',
    keep: '그대로 볼게요',
    edit: '조건 수정',
  },
  profile: {
    title: ['조건', '고르기'],
    titleHi: '조건',
    // DS10 S11(D540) 고른 조건만 보이고 나머지는 이 더보기 안
    moreRows: '더 고르기',
    /** DS12-A(D585) 첫 줄 — 지도 위 목적 상자에서 옮김 */
    purposeRow: '목적',
    purposeGroup: '내 목적 고르기',
    /** 옛 지도 목적 상자 "?" 안 글 그대로(plainList lensNote·more.lens와 같은 말 — `/list` 묶음을 이 화면에 끌어오지 않으려고 여기에 둠) */
    purposeHelpTitle: '보는 기준만 바뀌고 목록 순서는 그대로예요',
    purposeHelp: ['고른 사람에게 중요한 점을 앞에 보여 줘요'],
    any: '상관없음',
    guess: '추측',
    confirm: '맞아요',
    clear: '비우기',
    count: '지금 조건에 맞는 단지',
    countUnit: '곳',
    /** DS4 P1(D411 일부 복구): 값을 바꾸면 3초 알림 — 되돌리기 = 직전 값 */
    changed: '조건을 바꿨어요',
    undo: '되돌리기',
    showSuffix: '곳 보기',
    showWait: '단지 보기',
    // DS10 S11(D540) 처음 보이는 글 줄이기 — 줄 이름을 짧게(질문 화면 제목은 그대로 자세히)
    rows: {
      use: '집 쓰임',
      cash_band: '가진 돈',
      loan: '대출',
      income_band: '소득',
      homes: '지금 집',
      sell_band: '팔 집 값',
      commute: '자주 가는 곳',
      household: '가족',
      move_in_by: '이사 때',
      property_types: '집 종류',
      area_m2: '평수',
      must: '꼭 필요한 것',
      commute_cutoff_min: '오래 걸리는 곳 빼기',
      call_question_order: '먼저 물어볼 것',
      reg_exclude: '빼고 볼 곳',
    },
    types: { apartment: '아파트', officetel: '오피스텔' },
    area: { '10': '10평대', '20': '20평대', '30': '30평대', '40': '40평대 이상' },
    /** 꼭 필요한 것(기존 조건 칩 id → 쉬운 이름, 버튼 10자 이하) */
    must: {
      station_near: '역 가까움',
      elementary: '초등학교 품은 곳',
      elementary_walk: '초등학교 가까움',
      middle_walk: '중학교 가까움',
      academy: '학원가 가까움',
      library: '도서관 가까움',
      new_5y: '지은 지 5년 안',
      semi_new_10y: '지은 지 10년 안',
      large_complex: '1천 세대 넘는 곳',
      outside_land_permit: '허가 없이 사는 곳',
      in_redevelopment: '다시 짓고 있는 곳',
      officetel_only: '오피스텔만',
    },
    inferred: { commute_cutoff_min: '분 넘게 걸리는 곳은 빼요', call_question_order: '세입자·들어갈 날 먼저', reg_exclude: '허가가 필요한 곳은 빼요' },
  },
  detail: {
    more: {
      regulation: {
        title: '살 때 구청 허가를 받아야 하는 곳이에요',
        // DS12-B B4(D592) "규칙 화면" 문장 뺌(내용은 상세 토지거래허가구역 줄 안)
        bullets: ['정식 이름은 토지거래허가구역이에요'],
      },
      price: {
        title: '최근 팔린 가격',
        bullets: ['국토교통부 실거래가를 기준으로 해요', '신고 뒤 바뀔 수 있어요'],
      },
    },
  },
  /** /dev/ui 글 양 검사 예시(DS2 — copy:plain·copy:budget이 이 화면으로 동작을 시험) */
  devSample: {
    title: '조건에 맞는 집을 찾아요',
    desc: '예산과 사는 방식만 알려 주세요',
    cardPrice: '매매 17억~19억',
    cardName: '예시 단지',
    cardMatch: '예산 안',
    more: {
      title: '예산 안에 들어와요',
      bullets: ['실거래가 17억~19억', '예산 위쪽까지 여유가 있어요'],
    },
  },
} as const;

export type Plain = typeof plain;
