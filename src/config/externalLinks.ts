/**
 * 새 화면(src/app·src/copy·src/content)이 바깥으로 거는 링크의 허용 호스트 — DS14-C(D632 보충).
 * 여기에 없는 호스트로 가는 https 링크를 화면 코드에 쓰면 tests/ds14/c-links가 실패한다.
 * - map.kakao.com: 로드뷰(D320)
 * - www.courtauction.go.kr: 경매 안내(D188)
 * - www.realtyprice.kr: 부동산 공시가격 알리미(국토교통부 운영) — 공시가격 원문(D632, 영현 님 승인 2026-12-05)
 * - www.hometax.go.kr: 홈택스 — 오피스텔 기준시가(D632, 영현 님 승인 2026-12-05)
 */
export const EXTERNAL_LINK_HOSTS = ['map.kakao.com', 'www.courtauction.go.kr', 'www.realtyprice.kr', 'www.hometax.go.kr'] as const;

/** 설명 주석에만 나오는 문서 주소(링크로 쓰지 않음) */
export const DOC_ONLY_HOSTS = ['apis.map.kakao.com'] as const;

export function externalLinkOk(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && (EXTERNAL_LINK_HOSTS as readonly string[]).includes(u.hostname);
  } catch {
    return false;
  }
}
