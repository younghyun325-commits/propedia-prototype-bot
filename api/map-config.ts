/**
 * P13 D-6 운영용 배경 지도 키 함수(Vercel Functions, /api/map-config). **아직 배포하지 않는다**(P14 이후, 사람이 정함).
 * 개발 서버 미들웨어(scripts/map/mapConfig.ts)와 같은 응답 형식. 키는 Vercel 환경 변수 VWORLD_WMTS_KEY(브라우저용 키,
 * 브이월드 서비스 URL에 배포 주소를 등록해야 타일이 나온다). 응답은 캐시하지 않는다.
 * vercel.json rewrites는 /api/를 index.html로 보내지 않게 고쳐야 한다(배포 때, REVIEW_CHECKLIST S13).
 */
import { mapConfigBody } from '../scripts/map/mapConfig';

export const config = { runtime: 'nodejs' };

export default function handler(): Response {
  return new Response(JSON.stringify(mapConfigBody(process.env.VWORLD_WMTS_KEY)), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
