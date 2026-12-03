/** DS3-2 새 로그인 문구(plain 규칙 그대로 — src/copy/plain.ts 머리말, 화면 묶음별 파일 — D412) */
export const plainLogin = {
  title: ['조건만 말하면', '강남 아파트를 찾아드려요'],
  titleHi: '조건만 말하면',
  kakao: '카카오로 시작하기',
  emailMore: '카카오 계정이 없나요?',
  emailLabel: '이메일',
  emailButton: '이메일로 링크 받기',
  emailResendSec: '초 뒤 다시',
  browse: '로그인 없이 둘러보기',
  notReady: '지금은 로그인할 수 없어요. 서버 연결을 준비하고 있어요.',
  tester: '지금은 초대된 테스터만 확인 요청을 보낼 수 있어요.',
  emailSent: '메일함을 확인해 주세요. 링크는 이 브라우저에서 열어 주세요.',
  emailInvalid: '이메일 주소를 다시 확인해 주세요.',
  oauthFailed: '카카오 로그인을 시작하지 못했어요. 잠시 뒤 다시 해 주세요.',
  /** P00 분류 코드별(문구는 기존 authErrors와 같은 뜻) */
  otpError: {
    RATE_LIMIT: '메일을 너무 자주 요청했어요. 약 1시간 뒤에 다시 해 주세요.',
    NOT_INVITED: '초대된 테스터 이메일이 아니에요. 운영자에게 등록을 요청해 주세요.',
    OTHER: '링크를 보내지 못했어요. 잠시 뒤 다시 해 주세요.',
  },
} as const;
