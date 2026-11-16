/**
 * P13 /api/map-config 응답 본문(배경 지도 키). Vercel 함수(api/map-config.ts)와 개발 미들웨어(scripts/map/mapConfig.ts)가 같이 쓴다.
 * 함수 묶음에 scripts/(vite·fs)가 따라 들어가지 않게 의존 없이 둔다.
 */
export function mapConfigBody(key: string | undefined | null): { basemap: { key: string | null; configured: boolean } } {
  const k = (key ?? '').trim();
  return { basemap: { key: k || null, configured: Boolean(k) } };
}
