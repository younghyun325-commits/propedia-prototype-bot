/**
 * A08-2 로그인 순수 규칙·문구 한 곳: 돌아갈 주소 허용 목록, 이메일 가리기, 화면 문구.
 */

/** 로그인 뒤 갈 수 있는 경로(그 밖·외부 주소·`//evil.com`은 모두 `/me`) */
export const NEXT_ALLOWED = ['/check/new', '/me', '/ops'] as const;
export const NEXT_DEFAULT = '/me';

/** 순수: `?next=` 값 → 안전한 경로. 쿼리·해시는 버린다(경로만 정확히 같아야). */
export function safeNext(next: string | null | undefined): string {
  if (!next || typeof next !== 'string') return NEXT_DEFAULT;
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('\\') || [...next].some((ch) => ch.charCodeAt(0) < 0x20 || /\s/.test(ch))) return NEXT_DEFAULT;
  let p: string;
  try {
    p = new URL(next, 'https://x.invalid').pathname;
  } catch {
    return NEXT_DEFAULT;
  }
  return (NEXT_ALLOWED as readonly string[]).includes(p) ? p : NEXT_DEFAULT;
}

/** 순수: 원래 `?next=` 값이 허용 목록 안이었는지(없으면 기본값이라 허용) — 콜백 BAD_NEXT 판정용 */
export function nextAllowed(raw: string | null | undefined): boolean {
  if (!raw) return true;
  const s = safeNext(raw);
  return s !== NEXT_DEFAULT || raw.split(/[?#]/)[0] === NEXT_DEFAULT;
}

/** 순수: 테스터 등록용 코드 — 사용자 id 앞 8자(카카오 사용자는 이메일이 없어 이 코드로 등록, `tester:add -- --user`) */
export const testerCode = (userId: string): string => userId.replace(/-/g, '').slice(0, 8).toLowerCase();

/** 순수: 이메일 가운데 가리기 — `younghyun@gmail.com` → `yo***@gmail.com`(앞 두 글자, 짧으면 한 글자) */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return '';
  const at = email.lastIndexOf('@');
  if (at <= 0) return '***';
  const local = email.slice(0, at);
  const keep = local.length <= 2 ? 1 : 2;
  return `${local.slice(0, keep)}***${email.slice(at)}`;
}

export interface SessionUserLike {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
  app_metadata?: { provider?: string } | null;
}

/** 순수: 화면에 보일 이름 — 카카오 닉네임 → 가린 이메일 → '로그인한 계정' */
export function displayName(u: SessionUserLike | null | undefined): string {
  if (!u) return '';
  const m = u.user_metadata ?? {};
  const nick = [m.nickname, m.name, m.full_name, m.user_name].find((v) => typeof v === 'string' && v.trim());
  if (typeof nick === 'string') return nick.trim().slice(0, 30);
  if (u.email) return maskEmail(u.email);
  return AUTH_COPY.anonymousName;
}

/** 순수: 이메일 모양(보내기 전 가벼운 검사) */
export const looksLikeEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

export const AUTH_COPY = {
  loginTitle: '로그인',
  loginLead: '확인 요청을 보낼 때만 로그인이 필요해요. 조건 입력·리스트·단지 보기는 로그인 없이 쓸 수 있어요.',
  kakao: '카카오로 계속하기',
  emailMore: '카카오 계정이 없으면 — 이메일로 받기',
  inviteLabel: '초대 코드 입력',
  inviteHelp: '받은 초대 코드(예: ABCDE-FGHJK)를 넣으면 테스터가 돼요. 코드는 한 번만 쓸 수 있어요.',
  inviteButton: '확인',
  inviteDone: '테스터가 됐어요.',
  inviteInvalid: '코드가 맞지 않거나 이미 쓰였거나 기간이 지났어요.',
  inviteAlready: '이미 테스터예요.',
  inviteRateLimited: '잠시 뒤 다시 해 주세요.',
  inviteFailed: '지금은 확인하지 못했어요. 잠시 뒤 다시 해 주세요.',
  emailLabel: '이메일',
  emailButton: '이메일로 링크 받기',
  emailSent: '메일함을 확인해 주세요. 링크는 이 브라우저에서 열어 주세요.',
  emailInvalid: '이메일 주소를 다시 확인해 주세요.',
  emailResend: (s: number) => `다시 받기 (${s}초)`,
  testerCodeLabel: '테스터 등록용 코드',
  oauthFailed: '카카오 로그인을 시작하지 못했어요. 잠시 뒤 다시 해 주세요.',
  testerNote: '지금은 초대된 테스터만 확인 요청을 보낼 수 있어요.',
  notReady: '서버 연결 준비 중이에요. 지금은 로그인할 수 없어요.',
  callbackWorking: '로그인을 끝내고 있어요…',
  meTitle: '내 계정',
  meSignedOut: '로그인하지 않았어요.',
  meLoginLink: '로그인하기',
  logout: '로그아웃',
  anonymousName: '로그인한 계정',
  roleTester: '테스터',
  roleOperator: '운영자',
  requestsTitle: '내 확인 요청',
  requestsEmpty: '아직 보낸 확인 요청이 없어요.',
  requestsLoading: '불러오는 중…',
} as const;
