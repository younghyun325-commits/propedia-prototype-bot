/**
 * P52 D174 `npm run vworld:diag [-- <운영 주소>]` — 브이월드 키 설정을 바꾼 뒤 명령 하나로 무엇이 되고 안 되는지 표로 본다(verify·자동 반복에 넣지 않음, 외부 요청).
 *
 * ① 로컬에서 브이월드를 직접 부르기: .env.local의 VWORLD_WMTS_KEY·VWORLD_API_KEY(둘이 같으면 한 번만) × 도메인 변형 4가지 × 대상 2가지
 *    (WMS 용도지역 그림 1장 · 2D 데이터 API 연속지적도 1건 — 필지 조회와 같은 요청 모양) × 3번. 요청 사이 300ms, 많아야 48번.
 *    결과는 P51S hint 규칙(api/_lib/upstreamDiag.ts upstreamHint)으로 나눈다.
 * ② 운영 중계: 운영 /api/wms 세 레이어 1번씩 · /api/parcel-at 은마 좌표 1번 — 상태·hint·x-propedia-region·x-propedia-domain-source.
 * ③ 표 하나 + 마지막 줄에 정해진 결론 문장 하나(CONCLUSIONS, 여러 조건에 맞으면 위쪽).
 * 키 값은 어디에도 찍지 않는다(앞 4글자만). 도메인 값은 이 스크립트가 직접 넣은 시험 변형만 보인다(운영 서버의 값은 출처 env | origin만).
 */
import { pathToFileURL } from 'node:url';
import { getPublicOrigin } from '../../api/_lib/origin';
import { upstreamHint } from '../../api/_lib/upstreamDiag';
import { buildVworldWmsUrl, checkWmsRequest } from '../../api/_lib/wmsGuard';
import { DATA_URL, PARCEL_DATA } from '../../api/_lib/vworld';
import { readEnvFile } from '../lib/env';

/** A01 D269: 도메인 변형은 사이트 주소(PUBLIC_SITE_URL → … → 로컬 개발 주소, api/_lib/origin.ts)에서 만든다 — 원본 운영 주소를 코드에 두지 않음 */
export function domainVariants(site: string): readonly string[] {
  const host = new URL(site).host;
  return [`https://${host}`, `https://${host}/`, host, 'localhost'];
}
export const DOMAIN_VARIANTS = domainVariants(getPublicOrigin('link'));
export const TRIES = 3;
export const GAP_MS = 300;
/** 은마 일대(WMS 시험 그림 범위 — 앱의 시험 그림·basemap:check와 같음)·은마 좌표(필지 조회) */
export const DIAG_BBOX = '14144770,4509096,14145370,4509696';
export const EUNMA: readonly [number, number] = [127.0654, 37.4975];
export const REMOTE_LAYERS = [
  ['용도지역', 'lt_c_uq111'],
  ['지구단위계획구역', 'lt_c_upisuq161'],
  ['지적도', 'lp_pa_cbnd_bubun'],
] as const;

export const CONCLUSIONS = {
  remoteOk: '운영 중계가 정상입니다.',
  // P53 D178: 운영 WMS 1/3·2/3, 또는 WMS는 모두 되는데 필지 조회만 실패
  remotePartial: '운영 중계가 일부만 됩니다. 서비스 URL 변경이 아직 고르게 반영되지 않았을 수 있습니다. 몇 분~몇 시간 뒤 다시 돌리세요.',
  localOnly: '키는 로컬에서 되지만 운영에서 안 됩니다. Vercel 환경 변수의 키나 VWORLD_DOMAIN을 확인하세요.',
  noScheme: '등록 주소는 스킴 없이 적힌 것으로 보입니다. VWORLD_DOMAIN을 스킴 없는 값으로 두는 것을 검토하세요.',
  mixed: '결과가 섞입니다. 서비스 URL 변경이 아직 고르게 반영되지 않았을 수 있습니다. 몇 시간 뒤 다시 돌리세요.',
  // P53 D178: 로컬에서 localhost만 성공, 운영 주소 변형 3개는 모두 0/3
  localhostOnly: '로컬 키는 localhost에서만 됩니다. 로컬 .env의 키와 Vercel의 키가 다른 키일 수 있습니다. 운영 확인은 운영 중계 결과를 보세요.',
  dataOnly: '두 API 중 2D 데이터 API만 실패합니다. 키의 활용 API에 2D데이터 API가 켜져 있는지 확인하세요.',
  allFail: '어느 조합도 되지 않습니다. 키 상태(만료·정지)를 확인하세요.',
} as const;

export type Target = 'wms' | 'data';
export type Outcome = 'ok' | 'foreign_blocked' | 'domain_not_registered' | 'incorrect_key' | 'service_error' | 'unknown' | 'timeout' | 'error';
export interface KeyEntry {
  label: string;
  key: string;
}
export interface LocalCell {
  keyLabel: string;
  domain: string;
  target: Target;
  ok: number;
  tries: number;
  outcomes: Outcome[];
}
export interface RemoteRow {
  what: string;
  kind: 'wms' | 'parcel';
  ok: boolean;
  status: string;
  hint: string;
  region: string;
  domainSource: string;
  /** P56 D193 브이월드를 부른 횟수(x-propedia-upstream-attempts, 재시도 포함). 헤더가 없으면 '-' */
  attempts?: string;
}

export interface Res {
  status: number;
  contentType: string;
  body: Uint8Array;
  header: (name: string) => string | null;
}
export type DiagFetch = (url: string) => Promise<Res>;

/** 키 값 가리기: 앞 4글자만 */
export const maskKey = (k: string): string => `${k.slice(0, 4)}…`;

/** 시험할 키(둘이 같으면 하나만 — "같은 키") */
export function keyEntries(wmts: string | null | undefined, api: string | null | undefined): KeyEntry[] {
  const a = (wmts ?? '').trim();
  const b = (api ?? '').trim();
  if (a && b && a === b) return [{ label: `키 A(${maskKey(a)}, VWORLD_WMTS_KEY·VWORLD_API_KEY 같은 키)`, key: a }];
  const out: KeyEntry[] = [];
  if (a) out.push({ label: `키 A(${maskKey(a)}, VWORLD_WMTS_KEY)`, key: a });
  if (b) out.push({ label: `키 ${a ? 'B' : 'A'}(${maskKey(b)}, VWORLD_API_KEY)`, key: b });
  return out;
}

export function wmsUrl(key: string, domain: string): string {
  const g = checkWmsRequest(new URLSearchParams({ layer: 'lt_c_uq111', bbox: DIAG_BBOX, width: '256', height: '256' }));
  if (!g.ok) throw new Error('WMS 시험 범위가 검사를 통과하지 못했어요');
  return buildVworldWmsUrl(g, key, domain);
}

/** 필지 조회(api/_lib/vworld.ts parcelQuery)와 같은 요청 모양 */
export function dataUrl(key: string, domain: string): string {
  const q = new URLSearchParams({
    service: 'data', request: 'GetFeature', version: '2.0', data: PARCEL_DATA, crs: 'EPSG:4326', format: 'json',
    size: '10', page: '1', geometry: 'true', attribute: 'true', key, domain, geomFilter: `POINT(${EUNMA[0]} ${EUNMA[1]})`,
  });
  return `${DATA_URL}?${q.toString()}`;
}

const isPng = (b: Uint8Array) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

/** 브이월드 직접 응답 → 결과(성공이 아니면 P51S hint) */
export function classifyLocal(target: Target, r: Pick<Res, 'status' | 'contentType' | 'body'>): Outcome {
  if (target === 'wms') {
    if (r.status === 200 && r.contentType.toLowerCase().startsWith('image/png') && isPng(r.body)) return 'ok';
  } else {
    try {
      const j = JSON.parse(new TextDecoder().decode(r.body)) as { response?: { status?: string } };
      const st = j.response?.status;
      if (r.status === 200 && (st === 'OK' || st === 'NOT_FOUND')) return 'ok';
    } catch {
      /* JSON이 아니면 아래 hint */
    }
  }
  return upstreamHint(r.body);
}

const errOutcome = (e: unknown): Outcome => {
  const n = (e as { name?: string } | null)?.name ?? '';
  return n === 'TimeoutError' || n === 'AbortError' ? 'timeout' : 'error';
};

export async function runLocal(keys: readonly KeyEntry[], fetchFn: DiagFetch, sleep: (ms: number) => Promise<void>): Promise<LocalCell[]> {
  const cells: LocalCell[] = [];
  let first = true;
  for (const k of keys)
    for (const domain of DOMAIN_VARIANTS)
      for (const target of ['wms', 'data'] as const) {
        const cell: LocalCell = { keyLabel: k.label, domain, target, ok: 0, tries: TRIES, outcomes: [] };
        for (let i = 0; i < TRIES; i++) {
          if (!first) await sleep(GAP_MS);
          first = false;
          let o: Outcome;
          try {
            o = classifyLocal(target, await fetchFn(target === 'wms' ? wmsUrl(k.key, domain) : dataUrl(k.key, domain)));
          } catch (e) {
            o = errOutcome(e);
          }
          cell.outcomes.push(o);
          if (o === 'ok') cell.ok++;
        }
        cells.push(cell);
      }
  return cells;
}

export async function runRemote(origin: string, fetchFn: DiagFetch, sleep: (ms: number) => Promise<void>): Promise<RemoteRow[]> {
  const rows: RemoteRow[] = [];
  const row = (what: string, kind: RemoteRow['kind'], r: Res | null, ok: boolean, err?: string): RemoteRow => ({
    what,
    kind,
    ok,
    status: r ? String(r.status) : err ?? 'error',
    hint: r?.header('x-propedia-upstream-hint') ?? (ok ? '-' : 'none'),
    region: r?.header('x-propedia-region') ?? '-',
    domainSource: r?.header('x-propedia-domain-source') ?? '-',
    attempts: r?.header('x-propedia-upstream-attempts') ?? '-',
  });
  for (const [name, layer] of REMOTE_LAYERS) {
    try {
      const r = await fetchFn(`${origin}/api/wms?${new URLSearchParams({ layer, bbox: DIAG_BBOX, width: '256', height: '256' })}`);
      rows.push(row(`운영 /api/wms ${name}`, 'wms', r, r.status === 200 && r.contentType.toLowerCase().startsWith('image/png') && isPng(r.body)));
    } catch (e) {
      rows.push(row(`운영 /api/wms ${name}`, 'wms', null, false, errOutcome(e)));
    }
    await sleep(GAP_MS);
  }
  try {
    const r = await fetchFn(`${origin}/api/parcel-at?lon=${EUNMA[0]}&lat=${EUNMA[1]}`);
    let st = '';
    try {
      st = (JSON.parse(new TextDecoder().decode(r.body)) as { status?: string }).status ?? '';
    } catch {
      st = '';
    }
    const out = row('운영 /api/parcel-at 은마', 'parcel', r, r.status === 200 && st === 'ok');
    rows.push({ ...out, status: `${r.status}${st ? ` · ${st}` : ''}` });
  } catch (e) {
    rows.push(row('운영 /api/parcel-at 은마', 'parcel', null, false, errOutcome(e)));
  }
  return rows;
}

const full = (c: LocalCell) => c.ok === c.tries;
const isHttps = (d: string) => d.startsWith('https://');
const isNoScheme = (d: string) => d === DOMAIN_VARIANTS[2];

/** P53 D178 어느 정해진 경우에도 맞지 않을 때 결론 줄(앞 표시 + 다시 읽으라는 문장) */
export const UNMATCHED_MARK = '(정해진 경우에 맞지 않음)';
export const UNMATCHED_TEXT = `${UNMATCHED_MARK} 위 표의 조합별 결과를 보고 판단하세요.`;
/** P53 D178 출력 맨 아래 한 줄 */
export const KEY_NOTE = '로컬 키는 이 PC의 .env 값입니다. 운영 키는 Vercel 환경 변수 값이라 다를 수 있습니다.';

/**
 * 결론 한 문장(표의 위쪽 조건이 먼저). P53 D178: "운영 중계가 정상" 바로 아래에 "일부만 됨", "결과가 섞임" 바로 아래에 "localhost에서만 됨".
 * 어느 조건에도 맞지 않으면 대체 문장 대신 UNMATCHED_TEXT(정해진 경우에 맞지 않음 — 표를 보고 판단).
 */
export function conclusion(local: readonly LocalCell[], remote: readonly RemoteRow[]): string {
  const remoteWms = remote.filter((r) => r.kind === 'wms');
  const parcel = remote.filter((r) => r.kind === 'parcel');
  const wmsOk = remoteWms.filter((r) => r.ok).length;
  const parcelOk = parcel.every((r) => r.ok);
  if (remoteWms.length > 0 && wmsOk === remoteWms.length && parcelOk) return CONCLUSIONS.remoteOk;
  if ((wmsOk > 0 && wmsOk < remoteWms.length) || (remoteWms.length > 0 && wmsOk === remoteWms.length && !parcelOk)) return CONCLUSIONS.remotePartial;
  if (local.some((c) => isHttps(c.domain) && full(c))) return CONCLUSIONS.localOnly;
  const https = local.filter((c) => isHttps(c.domain));
  if (local.some((c) => isNoScheme(c.domain) && full(c)) && https.length > 0 && https.every((c) => c.ok === 0)) return CONCLUSIONS.noScheme;
  if (local.some((c) => c.ok > 0 && c.ok < c.tries)) return CONCLUSIONS.mixed;
  // localhost가 시험한 모든 대상에서 성공했고, 운영 주소 변형(https 두 개·스킴 없음)은 모두 0
  const lh = local.filter((c) => c.domain === 'localhost');
  const prod = local.filter((c) => c.domain !== 'localhost');
  if (lh.length > 0 && lh.every((c) => c.ok > 0) && prod.length > 0 && prod.every((c) => c.ok === 0)) return CONCLUSIONS.localhostOnly;
  const data = local.filter((c) => c.target === 'data');
  if (local.some((c) => c.target === 'wms' && c.ok > 0) && data.length > 0 && data.every((c) => c.ok === 0)) return CONCLUSIONS.dataOnly;
  if (local.length === 0 || local.every((c) => c.ok === 0)) return CONCLUSIONS.allFail;
  return UNMATCHED_TEXT;
}

const countOutcomes = (os: readonly Outcome[]) => {
  const m = new Map<Outcome, number>();
  for (const o of os) m.set(o, (m.get(o) ?? 0) + 1);
  return [...m].map(([o, n]) => `${o}${n > 1 ? `×${n}` : ''}`).join(' · ');
};

export function formatReport(local: readonly LocalCell[], remote: readonly RemoteRow[], origin: string): string {
  const lines = [
    `vworld:diag — 로컬 직접 시험(.env.local 키, 조합마다 ${TRIES}번) + 운영 중계(${origin})`,
    '',
    '| 구분 | 키 | 도메인(DOMAIN 값) | 대상 | 성공 | 결과(hint) | 지역 | domain 출처 | attempts |',
    '|---|---|---|---|---:|---|---|---|---:|',
    ...local.map((c) => `| 로컬 | ${c.keyLabel} | ${c.domain} | ${c.target === 'wms' ? 'WMS 용도지역' : '2D 데이터 API'} | ${c.ok}/${c.tries} | ${countOutcomes(c.outcomes)} | 로컬 | - | - |`),
    ...remote.map(
      (r) => `| 운영 | 서버 환경 변수 | (서버가 정함) | ${r.what.replace(/^운영 /, '')} | ${r.ok ? '1/1' : '0/1'} | HTTP ${r.status} · hint ${r.hint} | ${r.region} | ${r.domainSource} | ${r.attempts ?? '-'} |`,
    ),
    '',
    `결론: ${conclusion(local, remote)}`,
    '',
    KEY_NOTE,
  ];
  return lines.join('\n');
}

async function nodeFetch(url: string): Promise<Res> {
  const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  const body = new Uint8Array(await r.arrayBuffer());
  return { status: r.status, contentType: r.headers.get('content-type') ?? '', body, header: (n) => r.headers.get(n) };
}

async function main(): Promise<void> {
  const env = readEnvFile();
  const keys = keyEntries(process.env.VWORLD_WMTS_KEY ?? env.VWORLD_WMTS_KEY, process.env.VWORLD_API_KEY ?? env.VWORLD_API_KEY);
  const origin = (process.argv[2] ?? getPublicOrigin('link')).replace(/\/+$/, '');
  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  if (!keys.length) console.log('.env.local에 VWORLD_WMTS_KEY·VWORLD_API_KEY가 없어 로컬 직접 시험은 건너뛰어요');
  const local = await runLocal(keys, nodeFetch, sleep);
  const remote = await runRemote(origin, nodeFetch, sleep);
  const text = formatReport(local, remote, origin);
  // 혹시라도 키 값이 섞였으면 가린다(표에는 앞 4글자만 들어간다)
  console.log(keys.reduce((t, k) => t.split(k.key).join(maskKey(k.key)), text));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((e) => {
    console.error(`vworld:diag 실패: ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  });
}
