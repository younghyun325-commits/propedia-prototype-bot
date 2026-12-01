/**
 * A07b B-2 로드뷰 링크(카카오맵). 주소 형식은 카카오 지도 API 가이드 "지도 URL › 로드뷰 바로가기"
 * (https://apis.map.kakao.com/web/guide/#roadviewurl, 2026-12-01 확인): `https://map.kakao.com/link/roadview/위도,경도`(WGS84).
 * 카카오 키·SDK를 쓰지 않고 결과를 저장하지 않는다(그냥 링크). 좌표는 단지 대표점(앱 지도와 같은 점, 지오코더 아님) — 없으면 null(링크 숨김).
 */
export const KAKAO_ROADVIEW_BASE = 'https://map.kakao.com/link/roadview/';

export function roadviewUrl(center: { lat: number; lng: number } | null | undefined): string | null {
  if (!center || !Number.isFinite(center.lat) || !Number.isFinite(center.lng)) return null;
  return `${KAKAO_ROADVIEW_BASE}${center.lat},${center.lng}`;
}
