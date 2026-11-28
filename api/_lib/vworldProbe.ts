/**
 * P63-1 §1-3 임시 시험(시험이 끝나면 지운다). /api/wms?probe=p63-1 로만 돈다.
 * 방식 a~f(vworldRequest.ts)마다 WMS 용도지역 그림 1장 + 필지(연속지적도) 1건을 차례로 보내고, 둘 다 통과한 첫 방식에서 멈춘다(최대 12번).
 * 입력을 받지 않는다(고정된 은마 일대 한 점·한 장). 응답에는 상태·content-type·고정 단어·브이월드 오류 코드(영문 대문자)만 — 주소·키·도메인 값 없음.
 * 함수 인스턴스마다 한 번만 실제로 부르고, 그 뒤에는 같은 결과를 돌려준다(반복 호출로 브이월드 요청이 늘지 않게).
 */
import { upstreamHint, cleanUpstreamType } from './upstreamDiag.js';
import { resolveVworldDomain, cleanEnv } from './vworldDomain.js';
import { VWORLD_MODES, vworldAuth, type VworldMode } from './vworldRequest.js';
import { buildVworldWmsUrl } from './wmsGuard.js';
import { DATA_URL, PARCEL_DATA } from './vworld.js';

export const PROBE_TOKEN = 'p63-1';

/** 은마아파트 일대(경도·위도) */
const LON = 127.0637;
const LAT = 37.4992;
const merc = (lon: number, lat: number): [number, number] => {
  const x = (lon * 20037508.34) / 180;
  const y = (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) * 20037508.34) / Math.PI;
  return [x, y];
};

type Part = { status: number | 'timeout' | 0; type: string; hint: string; code: string | null; ok: boolean };
export type ProbeRow = { mode: VworldMode; at: string; wms: Part; parcel: Part };
export type ProbeResult = { started_at: string; region: string; rows: ProbeRow[]; winner: VworldMode | null; requests: number };

const CODE_RE = /\b([A-Z][A-Z_]{3,30})\b/;
const codeOf = (text: string): string | null => {
  const m = /code="([A-Z_]{3,30})"/.exec(text) ?? /"code"\s*:\s*"([A-Z_]{3,30})"/.exec(text) ?? null;
  if (m) return m[1]!;
  const s = /"status"\s*:\s*"([A-Z_]{2,20})"/.exec(text);
  return s ? s[1]! : (CODE_RE.exec(text.slice(0, 300))?.[1] ?? null);
};

let cached: ProbeResult | null = null;

export async function runVworldProbe(env: Record<string, string | undefined>, f: typeof fetch = fetch): Promise<ProbeResult> {
  if (cached) return cached;
  const domain = resolveVworldDomain(env.VWORLD_DOMAIN).domain;
  const wmsKey = cleanEnv(env.VWORLD_WMTS_KEY);
  const apiKey = cleanEnv(env.VWORLD_API_KEY);
  const [cx, cy] = merc(LON, LAT);
  const half = 305.75; // 줌 16 타일 한 장(약 611.5m)의 절반
  const req = { ok: true as const, layer: 'lt_c_uq111', bbox: [cx - half, cy - half, cx + half, cy + half] as [number, number, number, number], width: 256, height: 256, zoom: 16 };
  const out: ProbeResult = { started_at: new Date().toISOString(), region: env.VERCEL_REGION || 'local', rows: [], winner: null, requests: 0 };
  for (const mode of VWORLD_MODES) {
    const auth = vworldAuth(domain, mode);
    const init = (h: Record<string, string>) => ({ signal: AbortSignal.timeout(6000), ...(Object.keys(h).length ? { headers: h } : {}) });
    const one = async (url: string, isWms: boolean): Promise<Part> => {
      out.requests += 1;
      try {
        const r = await f(url, init(auth.headers));
        const buf = new Uint8Array(await r.arrayBuffer());
        const ct = r.headers.get('content-type') ?? '';
        const png = buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50;
        const text = png ? '' : new TextDecoder().decode(buf.slice(0, 2000));
        const code = png ? null : codeOf(text);
        const ok = isWms ? r.status === 200 && ct.toLowerCase().startsWith('image/png') && png : r.status === 200 && (code === 'OK' || code === 'NOT_FOUND');
        return { status: r.status, type: cleanUpstreamType(ct), hint: png ? 'png' : upstreamHint(buf), code, ok };
      } catch (e) {
        const name = (e as { name?: string } | null)?.name ?? '';
        const t = name === 'TimeoutError' || name === 'AbortError';
        return { status: t ? 'timeout' : 0, type: 'none', hint: 'unknown', code: null, ok: false };
      }
    };
    const at = new Date().toISOString();
    const wms = await one(buildVworldWmsUrl(req, wmsKey, auth.domain, auth), true);
    const q = new URLSearchParams({
      service: 'data', request: 'GetFeature', version: '2.0', data: PARCEL_DATA, crs: 'EPSG:4326', format: 'json',
      size: '1', page: '1', geometry: 'false', attribute: 'true', key: apiKey, domain: auth.domain, geomFilter: `POINT(${LON} ${LAT})`,
    });
    const parcel = await one(`${DATA_URL}?${q.toString()}`, false);
    out.rows.push({ mode, at, wms, parcel });
    if (wms.ok && parcel.ok) {
      out.winner = mode;
      break;
    }
  }
  cached = out;
  return out;
}
