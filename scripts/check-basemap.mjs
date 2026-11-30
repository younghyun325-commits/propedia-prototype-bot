/**
 * P42f A-3 배경 지도(브이월드) 진단: npm run basemap:check -- https://<사이트 주소>
 * 네트워크를 쓰므로 verify에는 넣지 않는다. 키 값은 출력하지 않는다(있으면 앞 4자리만).
 *
 * 이 앱은 키를 빌드에 넣지 않는다 — 브라우저가 실행 중에 /api/map-config(서버 환경 변수 VWORLD_WMTS_KEY)에서 받아
 * https://api.vworld.kr/req/wmts/1.0.0/{키}/{레이어}/{z}/{y}/{x}.png 를 만든다(src/features/map/map/basemaps.ts tileUrl).
 * 그래서 1) index.html이 부르는 JS에 타일 주소 틀이 있는지·빈 키가 박혀 있지 않은지, 2) /api/map-config가 키를 주는지,
 * 3) 키가 있으면 대표 타일 하나를 그 사이트 주소를 Referer·Origin으로 붙여 받아 본다(도메인이 등록 안 됐으면 이미지 대신 오류 문서).
 * 마지막 줄: 가(키 환경 변수 없음) / 나(키에 이 도메인이 등록 안 됨) / 다(미리보기 주소로 접속) / 라(키 값에 줄바꿈·공백 등이 섞임 —
 * P42f 운영에서 실제로 난 일: 키 줄 뒤에 다른 변수 줄이 붙어 저장됨) 판정과 영현님이 할 일 한 줄.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const KEY_ENV = 'VWORLD_WMTS_KEY';
/** A01 D269: 안내 문장의 Vercel 프로젝트 이름 — 환경 변수 VERCEL_PROJECT_NAME, 없으면 자리 글(새 프로젝트는 H-63에서 정함, 원본 운영 프로젝트 이름을 두지 않음) */
export const VERCEL_PROJECT = process.env.VERCEL_PROJECT_NAME?.trim() || '<이 사이트의 Vercel 프로젝트>';
const TILE_RE = /api\.vworld\.kr\/req\/wmts\/1\.0\.0\//;
const EMPTY_KEY_RE = /api\.vworld\.kr\/req\/wmts\/1\.0\.0\/(\/|undefined\/|null\/)/;
/** 서울 강남 근처(경도 127.05·위도 37.50) z=12 타일 좌표 */
export function tileXY(lon = 127.05, lat = 37.5, z = 12) {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return { z, x: Math.floor(((lon + 180) / 360) * n), y: Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n) };
}

/** 미리보기 배포 주소처럼 보이는지(-git-브랜치- 또는 해시가 붙은 vercel.app) */
export function looksLikePreview(origin) {
  try {
    const h = new URL(origin).hostname;
    // 미리보기 = -git-브랜치- 또는 숫자가 섞인 9자리 배포 해시(예: -a1b2c3d4e-). 'prototype' 같은 글자만 9자는 아님(P42f 고침)
    return /\.vercel\.app$/.test(h) && (/-git-/.test(h) || /-(?=[a-z0-9]*\d)[a-z0-9]{9}-/.test(h));
  } catch {
    return false;
  }
}

export const maskKey = (k) => (k ? `있음(${k.slice(0, 4)}…, ${k.length}자${keyProblem(k) ? `, ${keyProblem(k)} 섞임` : ''})` : '없음');

/** 키 값 모양 문제(값은 내보내지 않음): 줄바꿈·공백·따옴표·'='(다른 변수 줄이 붙음) */
export function keyProblem(k) {
  if (!k) return null;
  if (/[\r\n]/.test(k)) return '줄바꿈';
  if (/\s/.test(k)) return '공백';
  if (/["']/.test(k)) return '따옴표';
  if (k.includes('=')) return "'=' 글자";
  return null;
}

/**
 * 결과 → 판정. config: {ok, configured, key} | null(못 받음), tile: {image} | null(안 받아 봄)
 */
export function verdict(origin, config, tile) {
  const preview = looksLikePreview(origin);
  if (!config || !config.ok) return { cause: '?', text: '판정 못 함: /api/map-config를 받지 못했어요(함수가 배포에 없거나 주소가 틀림)', todo: '배포에 api/map-config.ts 함수가 올라갔는지 Vercel → Deployments → 이 배포 → Functions에서 확인' };
  if (!config.configured) return { cause: '가', text: '가: 이 배포에 배경 지도 키 환경 변수가 없어요', todo: `Vercel \`${VERCEL_PROJECT}\` → Settings → Environment Variables에 \`${KEY_ENV}\`를 Production으로 넣고 Redeploy` };
  if (keyProblem(config.key)) return { cause: '라', text: `라: 키 값에 ${keyProblem(config.key)}이 섞여 있어요(여러 줄을 한 칸에 붙여 넣은 경우 등) — 타일 주소가 깨져요`, todo: `Vercel \`${VERCEL_PROJECT}\` → Settings → Environment Variables에서 \`${KEY_ENV}\` 값을 키 한 줄만 남기고 저장한 뒤 Redeploy` };
  if (tile && tile.image) return { cause: '정상', text: '정상: 키가 있고 이 주소로 타일이 이미지로 와요', todo: '할 일 없음(그래도 안 보이면 브라우저 개발자 도구 네트워크 탭에서 api.vworld.kr 요청을 확인)' };
  if (preview) return { cause: '다', text: '다: 미리보기 주소로 접속했어요(도메인이 배포마다 달라 브이월드 등록과 맞지 않음)', todo: '운영 주소(Production 도메인)로 접속해서 다시 확인' };
  return { cause: '나', text: '나: 키는 있지만 브이월드가 이 도메인의 타일 요청을 거절해요', todo: `브이월드 오픈API 인증키 관리에서 이 키의 서비스 URL에 \`${new URL(origin).origin}\`를 추가` };
}

export async function checkBasemap(base, fetchFn = fetch) {
  const origin = new URL(base).origin;
  const rows = [];
  const push = (step, ok, detail, why = '') => rows.push({ step, ok, detail, why });
  // 1) index.html → JS 파일들
  let scripts = [];
  try {
    const r = await fetchFn(`${origin}/`, { headers: { accept: 'text/html' } });
    const html = await r.text();
    scripts = [...html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)].map((m) => new URL(m[1], `${origin}/`).href);
    push('index.html', r.ok, `HTTP ${r.status} · JS ${scripts.length}개`, r.ok ? '' : '사이트 첫 화면을 받지 못했어요');
  } catch (e) {
    push('index.html', false, String(e?.message ?? e).slice(0, 120), '주소에 닿지 못했어요');
  }
  // 엔트리 JS가 부르는 지연 묶음까지 한 단계 더(지도 묶음에 타일 주소 틀이 있다)
  let found = false;
  let emptyKey = false;
  const seen = new Set();
  const queue = [...scripts];
  while (queue.length && seen.size < 200) {
    const u = queue.shift();
    if (seen.has(u)) continue;
    seen.add(u);
    try {
      const t = await (await fetchFn(u)).text();
      if (TILE_RE.test(t)) found = true;
      if (EMPTY_KEY_RE.test(t)) emptyKey = true;
      for (const m of t.matchAll(/["'`](\.{0,2}\/?assets\/[^"'`]+?\.js)["'`]/g)) {
        try {
          queue.push(new URL(m[1].startsWith('assets/') ? `/${m[1]}` : m[1], u).href);
        } catch {
          /* 무시 */
        }
      }
    } catch {
      /* 다음 파일 */
    }
  }
  push('JS 타일 주소 틀', found && !emptyKey, `JS ${seen.size}개 확인 · 브이월드 타일 주소 틀 ${found ? '있음' : '없음'} · 빈 키 박힘 ${emptyKey ? '있음' : '없음'}`, found ? (emptyKey ? '빈 키가 코드에 박혀 있어요' : '') : '지도 묶음을 찾지 못했어요(지도 화면이 지연 묶음이라 못 찾을 수 있음 — 참고만)');
  // 2) /api/map-config
  let config = null;
  try {
    const r = await fetchFn(`${origin}/api/map-config`, { headers: { accept: 'application/json' } });
    const j = await r.json().catch(() => null);
    const key = typeof j?.basemap?.key === 'string' ? j.basemap.key.trim() : '';
    config = { ok: r.ok && !!j?.basemap, configured: !!key, key };
    const bad = keyProblem(key);
    push('/api/map-config', config.ok && config.configured && !bad, `HTTP ${r.status} · 키 ${maskKey(key)}`, config.ok ? (key ? (bad ? `키 값에 ${bad}이 섞여 있어요` : '') : `서버 환경 변수 ${KEY_ENV}가 비어 있어요`) : '함수 응답이 아니에요');
  } catch (e) {
    push('/api/map-config', false, String(e?.message ?? e).slice(0, 120), '함수에 닿지 못했어요');
  }
  // 3) 대표 타일
  let tile = null;
  if (config?.configured) {
    const { z, x, y } = tileXY();
    const url = `https://api.vworld.kr/req/wmts/1.0.0/${config.key}/white/${z}/${y}/${x}.png`;
    try {
      const r = await fetchFn(url, { headers: { Referer: `${origin}/`, Origin: origin } });
      const ct = r.headers.get('content-type') ?? '';
      const buf = new Uint8Array(await r.arrayBuffer());
      const png = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
      const image = r.ok && (png || ct.startsWith('image/'));
      tile = { image };
      const head = image ? '' : new TextDecoder().decode(buf.slice(0, 600)).replaceAll(config.key, '***').replace(/\s+/g, ' ').slice(0, 200);
      push(`타일 z${z}/${y}/${x}`, image, `HTTP ${r.status} · ${ct || 'Content-Type 없음'} · ${image ? `이미지 ${buf.length}B` : `앞부분: ${head}`}`, image ? '' : '이미지가 아니라 오류 문서가 왔어요');
    } catch (e) {
      push('타일', false, String(e?.message ?? e).slice(0, 120), '브이월드에 닿지 못했어요');
    }
  } else {
    push('타일', false, '키가 없어 요청하지 않음', '');
  }
  // 4) P42g 3D 조건: [2D | 3D] 버튼은 건물 목록 파일(manifest)이 있고 고른 동이 그 안에 있고 WebGL2가 될 때 켜진다
  //    (src/features/map/three/viewState.ts getTilt3dState). /api/map-config에는 3D 관련 값이 없다.
  //    P42h: 목록 404인데 FEATURES.buildingFiles=false면 예상된 상태라 '보류'(버튼은 비활성 + 준비 중 안내), true인데 404면 실패.
  const d3 = await check3d(origin, fetchFn);
  rows.push({ step: '3D 조건', ok: d3.ok, hold: d3.hold, detail: d3.detail, why: d3.why });
  // 5) P51R WMS 3종: 이 사이트의 그림 전달 함수 /api/wms로 그림 1장씩 + 거절 시험 3가지(키는 서버만 — 이 스크립트는 키를 쓰지 않는다)
  const wms = await checkWms(origin, fetchFn);
  rows.push(...wms);
  // 6) P63-1 §1-4 필지 조회 1건(서버 함수 /api/parcel-at — WMS와 같은 브이월드 서버 요청)
  const parcel = await checkParcel(origin, fetchFn);
  rows.push(parcel);
  return { rows, verdict: withServerTodo(verdict(origin, config, tile), wms, parcel), view3d: d3, wms, parcel, vworld: vworldRequestCount({ tileRequested: !!config?.configured, wms, parcel }) };
}

/**
 * P63-2c §4 서버 함수 하나가 브이월드를 부른 횟수(응답 헤더로): CDN 적중(x-vercel-cache HIT·STALE)이면 0,
 * 아니면 시도 헤더(x-propedia-upstream-attempts, 성공 때는 없을 수 있음) 값, 없으면 1.
 */
export function upstreamCountOf(headers) {
  const cache = (headers.get('x-vercel-cache') ?? '').toUpperCase();
  if (cache === 'HIT' || cache === 'STALE') return 0;
  const a = Number(headers.get('x-propedia-upstream-attempts'));
  return Number.isFinite(a) && a > 0 ? a : 1;
}
/** 필지 조회 1건이 연속지적도 말고 더 부르는 토지 정보 수(api/_lib/vworld.ts getLand: 토지이용계획 1 + 토지특성·개별공시지가 각 1~2 — 올해 값이 없으면 지난해) */
export const PARCEL_LAND_CALLS = { min: 3, max: 5 };

/**
 * P63-2c §4 이 스크립트 한 번이 브이월드로 보낸 요청 수(타일은 이 스크립트가 직접, WMS·필지는 서버 함수가 대신).
 * 거절 시험(400)은 서버가 브이월드를 부르지 않아 0.
 */
export function vworldRequestCount({ tileRequested, wms, parcel }) {
  const wmsCalls = (wms ?? []).filter((w) => !w.reject).reduce((n, w) => n + (w.upstream ?? 0), 0);
  const cad = parcel?.upstream ?? 0;
  const land = cad > 0 ? PARCEL_LAND_CALLS : { min: 0, max: 0 };
  const parcelMin = cad + land.min;
  const parcelMax = cad + land.max;
  const tile = tileRequested ? 1 : 0;
  return { tile, wms: wmsCalls, parcelMin, parcelMax, totalMin: tile + wmsCalls + parcelMin, totalMax: tile + wmsCalls + parcelMax };
}
export const formatVworldCount = (c) =>
  `브이월드 요청: 타일 ${c.tile}(이 스크립트가 직접) · WMS ${c.wms}(서버 함수, CDN 적중은 0) · 필지 ${c.parcelMin === c.parcelMax ? c.parcelMin : `${c.parcelMin}~${c.parcelMax}`}(서버 함수 — 연속지적도 + 토지 정보) · 합계 ${c.totalMin === c.totalMax ? c.totalMin : `${c.totalMin}~${c.totalMax}`}`;

/** P63-1 §1-4 은마 일대 한 점(필지 조회 함수가 받는 lon·lat만) */
export const PARCEL_CHECK_POINT = { lon: '127.0637', lat: '37.4992' };

export async function checkParcel(origin, fetchFn = fetch) {
  try {
    const r = await fetchFn(`${origin}/api/parcel-at?${new URLSearchParams(PARCEL_CHECK_POINT)}`);
    const j = await r.json().catch(() => null);
    const st = typeof j?.status === 'string' ? j.status : '';
    const ok = r.ok && (st === 'ok' || st === 'not_found');
    const diag = ['region', 'upstream-status', 'upstream-hint', 'upstream-attempts']
      .map((k) => [k, r.headers.get(`x-propedia-${k}`)])
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}=${v}`)
      .join(' ');
    return {
      step: '필지 조회',
      ok,
      detail: `HTTP ${r.status} · status=${st || '없음'}${diag ? ` · ${diag}` : ''}`,
      why: ok ? '' : '서버의 브이월드 필지 요청이 실패했어요',
      verdict: ok ? '통과' : '실패',
      // P63-2c §4: 필지 1건 = 연속지적도 1번 × 시도 수(+ 토지 정보 3~5번, 응답 헤더로는 셀 수 없어 PARCEL_LAND_CALLS 범위로)
      upstream: upstreamCountOf(r.headers),
    };
  } catch (e) {
    return { step: '필지 조회', ok: false, detail: String(e?.message ?? e).slice(0, 120), why: '/api/parcel-at에 닿지 못했어요', verdict: '실패' };
  }
}

/**
 * P63-1 §1-4 배경 지도가 정상이어도 WMS·필지가 실패하면 "할 일 없음"으로 끝내지 않는다.
 * (WMTS는 브라우저가 직접, WMS·필지는 서버가 브이월드를 부른다 — 서로 다른 길)
 */
export function withServerTodo(v, wms, parcel) {
  const failWms = (wms ?? []).filter((w) => !w.reject && !w.ok).map((w) => w.step.replace('WMS ', ''));
  const failParcel = parcel && !parcel.ok;
  if (!failWms.length && !failParcel) return v;
  const what = [...(failWms.length ? [`WMS ${failWms.join('·')}`] : []), ...(failParcel ? ['필지 조회'] : [])].join(', ');
  const todo = `서버 요청(${what})이 실패해요: /api/map-config의 vworld_status 값(도메인 설정·주소 일치)과 브이월드 인증키 관리의 서비스 URL·활용 API를 확인(REPORT_P63-1.md §1)`;
  return { ...v, serverFailed: true, todo: v.cause === '정상' ? todo : `${v.todo} · 그리고 ${todo}` };
}

/** P51 WMS 3종(레이어 이름은 src/features/map/map/wmsLayers.ts와 같음) */
export const WMS_CHECK_LAYERS = [
  ['용도지역', 'lt_c_uq111'],
  ['지구단위계획구역', 'lt_c_upisuq161'],
  ['지적도', 'lp_pa_cbnd_bubun'],
];
/** 은마 일대 256×256(EPSG:3857) */
export const WMS_CHECK_BBOX = '14144770,4509096,14145370,4509696';

/**
 * P51R 판정(순수, /api/wms 응답): 통과 / 도메인 미등록 / 키 틀림 / 거절 / 브이월드 오류 / 시간 초과.
 * 함수는 브이월드 오류를 502 + {reason}으로 바꿔 준다(api/_lib/wmsRelay.ts D158), 입력 거절은 400 + {reason}(D156).
 */
export function classifyWms({ status, contentType, body }) {
  const ct = (contentType ?? '').toLowerCase();
  const png = body && body[0] === 0x89 && body[1] === 0x50 && body[2] === 0x4e && body[3] === 0x47;
  if (status === 200 && ct.startsWith('image/png') && png) return { verdict: '통과', why: '' };
  let reason = '';
  try {
    reason = JSON.parse(new TextDecoder().decode(body ?? new Uint8Array())).reason ?? '';
  } catch {
    reason = '';
  }
  if (status === 400) return { verdict: '거절', why: `입력 거절(${reason || '사유 없음'})`, reason };
  if (reason === 'domain_not_registered') return { verdict: '도메인 미등록', why: '운영 주소가 키의 서비스 URL에 없어요(브이월드 인증키 관리에서 추가)', reason };
  if (reason === 'incorrect_key') return { verdict: '키 틀림', why: '서버의 VWORLD_WMTS_KEY가 없거나 등록되지 않은 키예요', reason };
  if (reason === 'timeout') return { verdict: '시간 초과', why: '브이월드가 8초 안에 답하지 않았어요', reason };
  // P51S D160 브이월드 국외 접속 제한으로 보이는 응답(함수 지역을 확인 — 진단 헤더 x-propedia-region)
  if (reason === 'foreign_blocked') return { verdict: '브이월드 오류', why: '브이월드가 국외 접속으로 막은 것 같아요(함수 지역 확인)', reason };
  return { verdict: '브이월드 오류', why: `그림이 아니에요(HTTP ${status}${reason ? ` · ${reason}` : ''}${ct ? ` · ${ct}` : ''})`, reason };
}

/** P51R 거절 시험 3가지: 강남 밖 범위 · 허용 안 된 레이어 · 큰 크기 → 모두 400이어야 통과 */
export const WMS_REJECT_CASES = [
  ['강남 밖 범위', { layer: 'lt_c_uq111', bbox: '0,0,600,600', width: '256', height: '256' }, 'bad_bbox'],
  ['허용 안 된 레이어', { layer: 'lt_c_not_allowed', bbox: WMS_CHECK_BBOX, width: '256', height: '256' }, 'bad_layer'],
  ['큰 크기', { layer: 'lt_c_uq111', bbox: WMS_CHECK_BBOX, width: '2048', height: '2048' }, 'bad_size'],
];

const readBody = async (r) => new Uint8Array(await r.arrayBuffer());

/** P51R WMS 단계: 이 사이트 /api/wms로 레이어마다 그림 1장 + 거절 시험 3가지 */
export async function checkWms(origin, fetchFn = fetch) {
  const rows = [];
  for (const [name, layer] of WMS_CHECK_LAYERS) {
    const q = new URLSearchParams({ layer, bbox: WMS_CHECK_BBOX, width: '256', height: '256' });
    try {
      const r = await fetchFn(`${origin}/api/wms?${q}`);
      const body = await readBody(r);
      const ct = r.headers.get('content-type') ?? '';
      const c = classifyWms({ status: r.status, contentType: ct, body });
      const cache = r.headers.get('cache-control') ?? '';
      // P51S D162 진단 헤더(지역·브이월드 상태·hint — 고정 값만, 키 없음)
      const diag = ['region', 'upstream-status', 'upstream-hint']
        .map((k) => [k, r.headers.get(`x-propedia-${k}`)])
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}=${v}`)
        .join(' ');
      rows.push({
        step: `WMS ${name}`,
        ok: c.verdict === '통과',
        detail: `HTTP ${r.status} · ${ct || 'Content-Type 없음'} · ${body.length}B · ${c.verdict}${cache ? ` · ${cache}` : ''}${diag ? ` · ${diag}` : ''}`,
        why: c.why,
        verdict: c.verdict,
        // P63-2c §4 브이월드 요청 수: 서버가 브이월드를 부른 횟수(시도 헤더, 없으면 1) · CDN 적중이면 0
        upstream: upstreamCountOf(r.headers),
      });
    } catch (e) {
      rows.push({ step: `WMS ${name}`, ok: false, detail: String(e?.message ?? e).slice(0, 120), why: '/api/wms에 닿지 못했어요', verdict: '브이월드 오류' });
    }
  }
  for (const [name, params, want] of WMS_REJECT_CASES) {
    try {
      const r = await fetchFn(`${origin}/api/wms?${new URLSearchParams(params)}`);
      const c = classifyWms({ status: r.status, contentType: r.headers.get('content-type') ?? '', body: await readBody(r) });
      const ok = r.status === 400 && c.reason === want;
      rows.push({ step: `WMS 거절 ${name}`, ok, detail: `HTTP ${r.status} · ${c.reason || '사유 없음'}`, why: ok ? '' : `400 ${want}이어야 해요`, verdict: ok ? '거절됨' : '거절 안 됨', reject: true });
    } catch (e) {
      rows.push({ step: `WMS 거절 ${name}`, ok: false, detail: String(e?.message ?? e).slice(0, 120), why: '/api/wms에 닿지 못했어요', verdict: '거절 안 됨', reject: true });
    }
  }
  return rows;
}

export const BUILDINGS_MANIFEST_PATH = '/data/gangnam/buildings/manifest.json';
const FEATURES_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/config/features.ts');

/** 이 저장소의 FEATURES.buildingFiles 값(.ts라 import하지 않고 글자로 읽음, 못 읽으면 false) */
export async function readBuildingFilesFlag() {
  try {
    const { readFile } = await import('node:fs/promises');
    const m = /buildingFiles:\s*(true|false)/.exec(await readFile(FEATURES_PATH, 'utf8'));
    return m?.[1] === 'true';
  } catch {
    return false;
  }
}

/**
 * 3D 버튼이 켜질 조건인지: 목록 파일 HTTP 상태·동 수(WebGL2는 기기 조건이라 여기서 못 봄).
 * 결과 ok(통과) · hold(보류 = 예상된 상태) · 둘 다 false(실패).
 */
export async function check3d(origin, fetchFn = fetch, buildingFiles) {
  const flag = buildingFiles ?? (await readBuildingFilesFlag());
  try {
    const r = await fetchFn(`${origin}${BUILDINGS_MANIFEST_PATH}`, { headers: { accept: 'application/json' } });
    const j = r.ok ? await r.json().catch(() => null) : null;
    const dongs = Array.isArray(j?.dongs) ? j.dongs.length : j?.dongs && typeof j.dongs === 'object' ? Object.keys(j.dongs).length : 0;
    // P63-1 결정 F: 3D 버튼은 언제나 켜짐(WebGL2가 있을 때) — 여기서 보는 것은 건물을 세울 수 있는 동 수
    if (r.ok && j && dongs > 0) return { ok: true, hold: false, detail: `HTTP ${r.status} · 3D 버튼은 언제나 켜짐, 건물 자료 있는 동 ${dongs}개`, why: '' };
    if (!r.ok && !flag)
      return {
        ok: false,
        hold: true,
        detail: `HTTP ${r.status} · 건물 목록 없음 → 3D는 켜지지만 건물 없이(3D 건물 자료 준비 중)`,
        why: '동별 건물 파일은 git·배포에서 빠져 있어요(D25·FEATURES.buildingFiles false). H-54 확정 후 선택지 1로 진행',
      };
    return {
      ok: false,
      hold: false,
      detail: `HTTP ${r.status} · 건물 목록 파일 ${r.ok ? '모양이 달라요' : '없음'} → 3D는 켜지지만 건물 없이(3D 건물 자료 준비 중)`,
      why: flag ? 'FEATURES.buildingFiles=true인데 배포에 목록 파일이 없어요(파일 커밋·빌드 확인)' : '목록 파일 모양이 달라요(build:buildings 결과 확인)',
    };
  } catch (e) {
    return { ok: false, hold: false, detail: String(e?.message ?? e).slice(0, 120), why: '목록 파일 주소에 닿지 못했어요' };
  }
}

export function formatTable(rows) {
  const lines = ['| 단계 | 결과 | 내용 | 까닭 |', '| --- | --- | --- | --- |'];
  for (const r of rows) lines.push(`| ${r.step} | ${r.ok ? '통과' : r.hold ? '보류' : '실패'} | ${r.detail.replaceAll('|', '/')} | ${r.why ?? ''} |`);
  return lines.join('\n');
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const base = process.argv.slice(2).find((a) => /^https?:\/\//.test(a));
  if (!base) {
    console.error('사용법: npm run basemap:check -- https://<사이트 주소>');
    process.exit(2);
  }
  checkBasemap(base)
    .then(({ rows, verdict: v, view3d, wms, parcel, vworld }) => {
      console.log(`basemap:check ${base}\n`);
      console.log(formatTable(rows));
      console.log(`\n판정: ${v.text}`);
      console.log(`영현이 할 일: ${v.todo}`);
      console.log(`3D: ${view3d.ok ? view3d.detail.replace(/^HTTP \d+ · /, '') : `${view3d.hold ? '보류' : '실패'} — 건물 없이 3D · ${view3d.why}`} (배경 지도 판정과 따로)`);
      console.log(`WMS 3종(/api/wms): ${wms.filter((w) => !w.reject).map((w) => `${w.step.replace('WMS ', '')} ${w.verdict}`).join(' · ')} · 거절 시험 ${wms.filter((w) => w.reject && w.ok).length}/${wms.filter((w) => w.reject).length} (배경 지도 판정과 따로)`);
      console.log(`필지 조회: ${parcel.ok ? '통과' : '실패'} · ${parcel.detail}`);
      console.log(formatVworldCount(vworld));
      process.exit(v.cause === '정상' && !v.serverFailed ? 0 : 1);
    })
    .catch((e) => {
      console.error(`실행 불가: ${e?.message ?? e}`);
      process.exit(1);
    });
}
