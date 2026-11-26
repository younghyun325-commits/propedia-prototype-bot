/**
 * P14 B-2 운영용 필지 조회 함수(Vercel Functions, GET /api/parcel-at). **아직 배포하지 않는다**(사람이 정함).
 * 처리는 api/_lib/parcelAt.ts(개발 미들웨어 scripts/map/parcelAtDev.ts와 같음). 서버로 오는 값은 필지번호 또는 좌표 하나뿐이다.
 * 환경 변수: VWORLD_API_KEY(브이월드 데이터 API 키, 서버 전용), VWORLD_DOMAIN(키에 등록한 서비스 URL, 없으면 운영 주소 — P52 D175 WMS 중계와 같은 api/_lib/vworldDomain.ts).
 * 응답은 저장하지 않는다(함수 인스턴스 메모리 캐시 10분·500건만). 오류 내용·키는 로그·응답에 남기지 않는다.
 * (P27) 웹 표준 형식 `export function GET`(GET 밖 메서드는 Vercel이 405), 상대 import는 `.js` — api/map-config.ts 주석.
 */
import { clientIp, createParcelAtHandler, PARCEL_AT_PATH } from './_lib/parcelAt.js';
import { serverHeaders, upstreamHeaders } from './_lib/upstreamDiag.js';
import { httpFetcher, PARCEL_UNAVAILABLE_NOTE } from './_lib/vworld.js';

export const config = { runtime: 'nodejs' };

const handler = createParcelAtHandler({
  fetch: httpFetcher,
  key: () => process.env.VWORLD_API_KEY,
  domain: () => process.env.VWORLD_DOMAIN,
});

export async function GET(req: Request): Promise<Response> {
  // P51S D162 지역·빌드 진단 헤더(모든 응답)
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...serverHeaders() };
  if (req.method !== 'GET') return new Response(JSON.stringify({ status: 'bad_request', message: 'GET만 받아요' }), { status: 405, headers });
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== PARCEL_AT_PATH) return new Response('{}', { status: 404, headers });
    const r = await handler.handle(url.searchParams, clientIp((h) => req.headers.get(h)));
    return new Response(JSON.stringify(r.body), { status: r.status, headers: r.headers });
  } catch {
    return new Response(JSON.stringify({ status: 'unavailable', message: PARCEL_UNAVAILABLE_NOTE }), {
      status: 500,
      headers: { ...headers, ...upstreamHeaders({ status: 0, type: 'none', hint: 'unknown' }) },
    });
  }
}
