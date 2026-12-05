/**
 * DS1 TopNav(데스크톱 ≥ 1024px)·MobileTabBar(모바일 < 1024px) 항목 한 곳.
 * '이용 방법'·'요금'·'찜'은 아직 화면이 없어 자리 주소(DS3 이후에 정함). `/pro`는 넣지 않는다(D387).
 */
/** DS3-1 로고·홈 탭: 조건이 있어도 홈을 보여 주는 주소(D389 — `/`만이면 다시 온 사람은 `/list`로 감) */
export const HOME_HREF = '/?home=1';

export type TopNavKey ='find' | 'check' | 'how' | 'pricing' | 'login' | 'start';
export const TOP_NAV_LINKS: readonly { key: TopNavKey; label: string; href: string }[] = [
  { key: 'find', label: '단지 찾기', href: '/list' },
  { key: 'check', label: '확인 요청', href: '/check/new' },
  // DS13(D606) 홈의 아래 상자를 '이용 방법' 안내 묶음으로 옮김 — 홈을 늘 보여 주는 주소 + 안내 자리(#how·#pricing일 때만 늦게 불러옴)
  { key: 'how', label: '이용 방법', href: '/?home=1#how' },
  { key: 'pricing', label: '요금', href: '/?home=1#pricing' },
];
export const TOP_NAV_LOGIN = { key: 'login' as const, label: '로그인', href: '/login' };
/** DS13 H2(D607) 홈에서만: 회원가입 = 지금 가입 흐름(카카오·이메일 — `/login`) · 로그인한 사람은 로그인 자리에 내 정보(`/me`) */
export const TOP_NAV_SIGNUP = { key: 'signup' as const, label: '회원가입', href: '/login' };
export const TOP_NAV_ME = { key: 'me' as const, label: '내 정보', href: '/me' };
/** DS12-A(D586) 옛 '시작하기' → 조건 입력/수정(`/profile` — 조건이 없으면 모든 줄이 빈 채로, 있으면 지금 값이 채워진 채로) */
export const TOP_NAV_START = { key: 'start' as const, label: '조건 입력/수정', href: '/profile' };

export type TabKey = 'home' | 'find' | 'saved' | 'result' | 'me';
export const TAB_ITEMS: readonly { key: TabKey; label: string; href: string }[] = [
  { key: 'home', label: '홈', href: HOME_HREF },
  { key: 'find', label: '단지 찾기', href: '/list' },
  // DS4-5: 찜 = 기존 지켜보기 주소, 확인 결과 = 내 정보(요청·리포트 목록)
  { key: 'saved', label: '찜', href: '/watch' },
  { key: 'result', label: '확인 결과', href: '/me' },
  { key: 'me', label: '내 정보', href: '/me' },
];
