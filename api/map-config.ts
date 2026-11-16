/**
 * P13 D-6 운영용 배경 지도 키 함수(Vercel Functions, GET /api/map-config).
 * 개발 서버 미들웨어(scripts/map/mapConfig.ts)와 같은 응답 형식. 키는 Vercel 환경 변수 VWORLD_WMTS_KEY(브라우저용 키,
 * 브이월드 서비스 URL에 배포 주소를 등록해야 타일이 나온다). 응답은 캐시하지 않는다.
 *
 * (P27) Vercel Node 런타임의 웹 표준 형식은 HTTP 메서드 이름 내보내기(`export function GET(request)`)다. 기본 내보내기 함수는
 * (req, res) 형식으로 불려 Response를 돌려줘도 응답이 나가지 않는다. 또 package.json "type": "module"이라 상대 경로 import에
 * `.js` 확장자가 있어야 실행 중에 모듈을 찾는다(tests/p27-api-functions.test.ts).
 */
import { mapConfigBody } from './_lib/mapConfig.js';

export const config = { runtime: 'nodejs' };

export function GET(): Response {
  return new Response(JSON.stringify(mapConfigBody(process.env.VWORLD_WMTS_KEY)), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
