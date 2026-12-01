/**
 * A09a-2 `/check/new` 확인 요청 화면 문구(한 곳). 금지어·구매 권유·약속 문구("영업일 1일 안" 같은 것)·가격 표시를 쓰지 않는다(서비스 시작 전).
 */
export const CHECK_COPY = {
  steps: ['단지·평형', '물어볼 것', '말할 것', '대본', '동의'] as const,
  stepLabel: (i: number, n: number) => `${i}/${n}단계`,
  emptyCartTitle: '확인할 단지를 먼저 담아 주세요',
  emptyCartBody: '리스트나 단지 상세에서 [확인 담기]를 누르면 여기로 와요.',
  toList: '리스트로',
  noConfirmedTitle: '조건을 먼저 확인해 주세요',
  noConfirmedBody: '확인된 조건이 하나도 없어요. 조건을 확인하면 물어볼 것과 대본을 만들어 드려요.',
  toProfile: '조건 확인하기',
  prev: '이전',
  next: '다음',
  loading: '불러오는 중이에요',
  loadFail: '자료를 불러오지 못했어요',
  // 1단계
  s1Lead: '확인할 단지와 평형을 골라 주세요. 단지마다 주변 중개사무소 최대 4곳에 물어봐요.',
  area: '평형',
  remove: '빼기',
  brokerSummary: (n: number) => `주변 사무소 최대 4곳에 물어봐요 · 이번에는 ${n}곳`,
  brokerNone: '물어볼 사무소가 없어요. 이 단지를 빼야 다음으로 갈 수 있어요.',
  blockedNext: '물어볼 사무소가 없는 단지를 빼 주세요',
  // 2단계
  s2Lead: '중개사무소에 물어볼 것이에요. 매물 유무는 다른 질문의 전제라 뺄 수 없어요.',
  autoAdded: '입주가 6개월 안이라 먼저 물어봐요',
  // 3단계
  s3Lead: '켠 것만 대본에 들어가요. 잠긴 것은 중개사무소에 말하지 않아요.',
  lockedNote: '중개사무소에 말하지 않아요',
  unconfirmedNote: '확인 안 된 값이라 말하지 않아요',
  previewLine: (t: string) => `대본에 들어가는 말: ${t}`,
  offNote: '말하지 않아요',
  /** P0(D331) 예산 스위치 아래 한 줄 — 끄더라도 리포트 비교용으로 저장됨(동의 문구 server_store와 같은 뜻) */
  budgetStoredNote: '끄면 중개사무소에는 말하지 않아요. 리포트 비교용으로는 저장돼요.',
  // 4단계
  s4Lead: '단지마다 아래 사무소에 이 대본으로 물어봐요.',
  sameScript: '모든 대본은 사무소 이름만 다르고 내용이 같아요.',
  brokerRow: (dong: string, m: number | null) => `${dong}${m != null ? ` · 직선거리 ${m.toLocaleString('ko-KR')}m` : ''}`,
  scriptTitle: '대본',
  scriptVersion: (v: string) => `대본 버전 ${v}`,
  scriptHash: (h: string) => `대본 확인 번호 ${h}`,
  hashing: '대본 확인 번호를 만드는 중',
  // 5단계
  draftBand: '동의 문구 초안이에요. 법률 검토 전이라 아직 보낼 수 없어요.',
  consentRequired: '(필수)',
  consentOptional: '(선택)',
  consentLater: '로그인 방식이 정해진 뒤에 고를 수 있어요',
  send: '확인 요청 보내기',
  sendDisabled: '서버 준비 중이에요(원칙 1 개정 승인 전)',
  // A08-3 서버가 켜진 빌드(VITE_SERVER_ENABLED)에서만
  sending: '보내는 중…',
  sendNeedConsent: '필수 동의를 체크하면 보낼 수 있어요',
  sendTesterOnly: '지금은 초대된 테스터만 보낼 수 있어요(테스트 자료로만 저장해요)',
  payPreparing: '결제 준비 중',
  devPayload: '보낼 값 보기(개발 모드에서만)',
} as const;
