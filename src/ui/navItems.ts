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
  { key: 'how', label: '이용 방법', href: '/#how' },
  { key: 'pricing', label: '요금', href: '/#pricing' },
];
export const TOP_NAV_LOGIN = { key: 'login' as const, label: '로그인', href: '/login' };
export const TOP_NAV_START = { key: 'start' as const, label: '시작하기', href: '/start' };

export type TabKey = 'home' | 'find' | 'saved' | 'result' | 'me';
export const TAB_ITEMS: readonly { key: TabKey; label: string; href: string }[] = [
  { key: 'home', label: '홈', href: HOME_HREF },
  { key: 'find', label: '단지 찾기', href: '/list' },
  // DS4-5: 찜 = 기존 지켜보기 주소, 확인 결과 = 내 정보(요청·리포트 목록)
  { key: 'saved', label: '찜', href: '/watch' },
  { key: 'result', label: '확인 결과', href: '/me' },
  { key: 'me', label: '내 정보', href: '/me' },
];
