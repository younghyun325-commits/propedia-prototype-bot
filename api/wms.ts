/**
 * P51R D155 공식 참고 WMS 그림 전달 함수(Vercel Functions, GET /api/wms?layer=&bbox=&width=&height=).
 * 브이월드 WMS가 CORS 헤더를 보내지 않아 브라우저 지도가 직접 받은 그림을 쓸 수 없다 → 같은 출처인 이 함수가 대신 받아 그대로 돌려준다.
 * 처리·검사는 api/_lib/wmsRelay.ts·wmsGuard.ts(개발 미들웨어 scripts/map/wmsDev.ts와 같음). 저장하지 않는다(CDN 임시 캐시만).
 * 키: 배경 지도와 같은 VWORLD_WMTS_KEY(P51 조사 D150 — WMS에도 통함, 새 환경 변수 없음).
 * 도메인(P52 D175): 필지 조회와 같은 규칙 — VWORLD_DOMAIN이 있으면 그 값, 없으면 운영 주소(api/_lib/vworldDomain.ts).
 * (P27) 웹 표준 형식 `export function GET`, 상대 import는 `.js`.
 */
import { serverHeaders, upstreamHeaders } from './_lib/upstreamDiag.js';
import { domainSourceHeaders, resolveVworldDomain } from './_lib/vworldDomain.js';
import { createWmsHandler, WMS_CACHE_ERROR } from './_lib/wmsRelay.js';
import { PROBE_TOKEN, runVworldProbe } from './_lib/vworldProbe.js';

export const config = { runtime: 'nodejs' };

const handler = createWmsHandler({
  fetch: (url, init) => fetch(url, init),
  key: () => process.env.VWORLD_WMTS_KEY,
  domain: () => process.env.VWORLD_DOMAIN,
});

export async function GET(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url, 'http://localhost');
    // P63-1 §1-3 임시 시험(끝나면 지움): 입력 없음·인스턴스마다 한 번만 부름·값 없는 표만
    if (url.searchParams.get('probe') === PROBE_TOKEN) {
      const p = await runVworldProbe(process.env);
      return new Response(JSON.stringify(p), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...serverHeaders() } });
    }
    const r = await handler.handle(url.searchParams);
    return new Response(r.body, { status: r.status, headers: r.headers });
  } catch {
    return new Response(JSON.stringify({ reason: 'upstream_error' }), {
      status: 502,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': WMS_CACHE_ERROR,
        ...serverHeaders(),
        ...domainSourceHeaders(resolveVworldDomain(process.env.VWORLD_DOMAIN).source),
        ...upstreamHeaders({ status: 0, type: 'none', hint: 'unknown' }),
      },
    });
  }
}
