/**
 * DS5-4 B(D494) 공식 자료 링크 허용 목록 한 곳 — https이고 주인이 정부·지자체 도메인(.go.kr: seoul.go.kr · cleanup.seoul.go.kr · eum.go.kr ·
 * gangnam.go.kr · urban.seoul.go.kr 등)인 주소만. 민간 사이트·뉴스·조합 카페(다음·네이버 등) 주소는 버린다(링크 버튼을 만들지 않음).
 */
export const OFFICIAL_HOST_SUFFIXES = ['.go.kr'] as const;

export function isOfficialUrl(u: string | null | undefined): boolean {
  if (!u) return false;
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && OFFICIAL_HOST_SUFFIXES.some((s) => x.hostname.endsWith(s));
  } catch {
    return false;
  }
}
