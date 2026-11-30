/**
 * A03b L-3 `npm run fetch:commute` — 오디세이(ODsay) 대중교통 길찾기 `searchPubTransPathT`로 단지 대표점 → 통근 목적지 역의 시간을 **시험으로만** 부른다(D291, H-66).
 * - `--max-calls` 기본 20 · **상한 20**(넘으면 거부, 종료 코드 1). Basic은 하루 30건(약관 제2조 표). 전체 계산(단지 × 20곳)은 H-66 답 뒤 영현 님 지시로만.
 * - 키(ODSAY_API_KEY, 서버 IP 키)가 없으면 부르지 않고 "준비만"(종료 코드 0). 브라우저 키(URI 키)는 쓰지 않는다. apiKey는 URL 인코딩, 로그는 `apiKey=***`.
 * - 입력: data-src/commute-hubs.yaml(확정 20곳)·목적지 역 좌표(src/data/intake/intakeData.json — build:intake-data가 만든 같은 좌표) × 단지 대표점(complex-master.json center가 있는 단지만).
 *   SX·SY = 출발 경도·위도, EX·EY = 도착 경도·위도(오디세이 문서 — X가 경도).
 * - 결과: 받은 경로 중 totalTime이 가장 짧은 경로의 총 시간(분)과 그 경로의 환승(버스 + 지하철 환승 횟수)만 남긴다. 원문은 시험 기간에만 data-src/raw/odsay/<날짜>/ (git 제외, `npm run clean:odsay-raw -- --yes`로 지움).
 * - **오디세이 약관 제4조 5항 10호**가 "회사의 사전 동의 없이 결과 데이터를 저장·가공·배포"를 금지해, 공개 파일(public/data/gangnam/commute/<hub_id>.json, status sample)에 넣는 것은
 *   `--write-sample`을 줄 때만 한다(기본 끔 — 저장 허용 답(H-66) 전). sample은 리스트 계산에 쓰이지 않는다(commuteFact → unknown sample_only).
 * - 상식 범위 검사(지시 L-4): 강남구 안 → 강남역 10~40분, → 판교 20~60분 밖이면 좌표 순서를 의심하고 멈춘다(종료 코드 2).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { getSecret, ROOT } from '../lib/env';
import { argValue, FetchArgsError, parseFetchArgs, runJob, type Classified, type FetchArgs, type FetchTask } from '../lib/fetchKit';
import type { ComplexMasterFile } from '../../src/data/complexMaster';
import { readHubFile, hubFilePath, hubFileText, emptyHubFile } from './build-matrix';

export const ODSAY_URL = 'https://api.odsay.com/v1/api/searchPubTransPathT';
export const ODSAY_MAX_CALLS = 20;
export const ODSAY_RAW = (root: string) => path.join(root, 'data-src', 'raw', 'odsay');
/** 지시 L-4 상식 범위(분) — 이 밖이면 좌표 순서를 의심 */
export const SANE_MINUTES: Record<string, [number, number]> = { gangnam: [10, 40], pangyo: [20, 60] };

export interface Hub {
  id: string;
  name: string;
  lon: number | null;
  lat: number | null;
}
export interface Origin {
  cx_id: string;
  url_id: string;
  name: string;
  households: number | null;
  lng: number;
  lat: number;
}

export const odsayUrl = (key: string, from: { lng: number; lat: number }, to: { lon: number; lat: number }) =>
  `${ODSAY_URL}?SX=${from.lng}&SY=${from.lat}&EX=${to.lon}&EY=${to.lat}&apiKey=${encodeURIComponent(key)}`;

/** 오디세이 응답 → fetchKit 분류. 경로 없음(-98 700m 안·-99 결과 없음·3~6 정류장 없음·서비스 지역 밖)은 empty */
export function classifyOdsay(status: number, body: string): Classified {
  if (status === 429) return { cls: 'too_fast', code: '429' };
  if (status === 401 || status === 403) return { cls: 'auth', code: String(status) };
  if (status >= 500) return { cls: 'transient', code: String(status) };
  let j: { result?: { path?: unknown[] }; error?: unknown };
  try {
    j = JSON.parse(body) as typeof j;
  } catch {
    return { cls: 'transient', code: 'not_json' };
  }
  if (j.result && Array.isArray(j.result.path) && j.result.path.length) return { cls: 'ok', code: null };
  const errs = (Array.isArray(j.error) ? j.error : j.error ? [j.error] : []) as { code?: unknown; msg?: unknown; message?: unknown }[];
  const e = errs[0];
  if (!e) return { cls: 'empty', code: null };
  const code = String(e.code ?? '');
  const msg = String(e.msg ?? e.message ?? '');
  if (/apikey|auth|인증|key/i.test(msg)) return { cls: 'auth', code, message: msg.slice(0, 80) };
  if (/limit|초과|exceed|quota/i.test(msg)) return { cls: 'daily_limit', code, message: msg.slice(0, 80) };
  if (['-98', '-99', '3', '4', '5', '6'].includes(code)) return { cls: 'empty', code, message: msg.slice(0, 80) };
  if (code === '-8' || code === '-9') return { cls: 'bad_request', code, message: msg.slice(0, 80) };
  return { cls: 'transient', code, message: msg.slice(0, 80) };
}

/** 가장 짧은 경로의 분·환승(다른 칸은 버림) */
export function shortestRoute(body: string): { minutes: number; transfers: number | null } | null {
  const j = JSON.parse(body) as { result?: { path?: { info?: { totalTime?: unknown; busTransitCount?: unknown; subwayTransitCount?: unknown } }[] } };
  let best: { minutes: number; transfers: number | null } | null = null;
  for (const p of j.result?.path ?? []) {
    const t = Number(p.info?.totalTime);
    if (!Number.isFinite(t) || t < 0) continue;
    if (best && t >= best.minutes) continue;
    const b = Number(p.info?.busTransitCount);
    const s = Number(p.info?.subwayTransitCount);
    // busTransitCount·subwayTransitCount는 버스·지하철을 **탄 횟수**(2026-12-01 원문: 강남01 버스 1 + 2호선 1 → 1, 1) → 환승 = 탄 횟수 − 1
    const rides = Number.isFinite(b) || Number.isFinite(s) ? (Number.isFinite(b) ? b : 0) + (Number.isFinite(s) ? s : 0) : null;
    best = { minutes: Math.round(t), transfers: rides === null ? null : Math.max(0, rides - 1) };
  }
  return best;
}

export function readOdsayHubs(root: string): Hub[] {
  const ids = (YAML.parse(fs.readFileSync(path.join(root, 'data-src', 'commute-hubs.yaml'), 'utf8')) as { hubs: { id: string; name: string }[] }).hubs;
  const coords = (JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'intake', 'intakeData.json'), 'utf8')) as { hubs: { list: { id: string; lon: number | null; lat: number | null }[] } }).hubs.list;
  return ids.map((h) => {
    const c = coords.find((x) => x.id === h.id);
    return { id: h.id, name: h.name, lon: c?.lon ?? null, lat: c?.lat ?? null };
  });
}

/** 좌표 있는 단지(대표점), 세대수 많은 순 */
export function odsayOrigins(master: Pick<ComplexMasterFile, 'complexes'>): { origins: Origin[]; noCenter: number } {
  const live = master.complexes.filter((c) => !c.retired);
  const origins = live
    .filter((c) => c.center)
    .map((c) => ({ cx_id: c.cx_id, url_id: c.url_id, name: c.name, households: c.households, lng: c.center!.lng, lat: c.center!.lat }))
    .sort((a, b) => (b.households ?? -1) - (a.households ?? -1) || a.name.localeCompare(b.name, 'ko'));
  return { origins, noCenter: live.length - origins.length };
}

export function outOfRange(hubId: string, minutes: number): boolean {
  const r = SANE_MINUTES[hubId];
  return !!r && (minutes < r[0] || minutes > r[1]);
}

async function main(): Promise<number> {
  let args: FetchArgs;
  try {
    args = parseFetchArgs(process.argv, { defaultMaxCalls: ODSAY_MAX_CALLS, capMaxCalls: ODSAY_MAX_CALLS, defaultRate: 1 });
  } catch (e) {
    if (e instanceof FetchArgsError) {
      console.error(`fetch:commute: ${e.message} — Basic 한도 30건이라 상한 20이에요. H-66(업그레이드·저장 허용) 확인 후 영현 님 지시로 상한을 올리세요.`);
      return 1;
    }
    throw e;
  }
  const master = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8')) as ComplexMasterFile;
  const { origins: all, noCenter } = odsayOrigins(master);
  const hubsAll = readOdsayHubs(ROOT).filter((h) => h.lon !== null && h.lat !== null);
  const pickC = argValue(process.argv, '--complexes')?.split(',').filter(Boolean) ?? null;
  const sample = argValue(process.argv, '--sample');
  const origins = pickC ? all.filter((o) => pickC.includes(o.url_id) || pickC.includes(o.cx_id)) : sample ? all.slice(0, Number(sample)) : all;
  const pickH = argValue(process.argv, '--hubs')?.split(',').filter(Boolean) ?? null;
  const hubs = pickH ? hubsAll.filter((h) => pickH.includes(h.id)) : hubsAll;
  const planned = origins.length * hubs.length;
  console.log(`fetch:commute: 단지 ${origins.length}(좌표 없어 뺀 단지 ${noCenter}) × 목적지 ${hubs.length} = 예정 ${planned}건`);
  if (planned > 30) console.log('  Basic 한도 30건을 넘어 실행할 수 없습니다. H-66(업그레이드·저장 허용) 확인 후 영현 님 지시로 상한을 올리세요.');
  const key = getSecret('ODSAY_API_KEY');
  if (!key) {
    console.log('fetch:commute: ODSAY_API_KEY가 없어 준비만 합니다.');
    return 0;
  }
  const day = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const rawDir = path.join(ODSAY_RAW(ROOT), day);
  const tasks: FetchTask[] = [];
  for (const o of origins)
    for (const h of hubs)
      tasks.push({
        key: `${o.url_id}:${h.id}`,
        url: odsayUrl(key, o, { lon: h.lon!, lat: h.lat! }),
        save: (body) => {
          fs.mkdirSync(rawDir, { recursive: true });
          fs.writeFileSync(path.join(rawDir, `${o.url_id}_${h.id}.json`), body);
        },
      });
  const r = await runJob({
    job: 'odsay',
    dir: ODSAY_RAW(ROOT),
    tasks,
    args: { ...args, fresh: args.fresh },
    classify: classifyOdsay,
    authHint: '오디세이 콘솔의 Server IP와 지금 컴퓨터 공인 IP가 같은지, 서버 키를 넣었는지 확인하세요.',
    secrets: [key],
  });
  if (args.dryRun) return 0;
  // 받은 것 표 + 상식 범위 검사
  const rows: { o: Origin; h: Hub; minutes: number | null; transfers: number | null }[] = [];
  for (const o of origins)
    for (const h of hubs) {
      const f = path.join(rawDir, `${o.url_id}_${h.id}.json`);
      if (!fs.existsSync(f)) continue;
      const s = shortestRoute(fs.readFileSync(f, 'utf8'));
      rows.push({ o, h, minutes: s?.minutes ?? null, transfers: s?.transfers ?? null });
    }
  for (const x of rows) console.log(`  ${x.o.name} → ${x.h.name}: ${x.minutes ?? '경로 없음'}${x.minutes !== null ? '분' : ''} · 환승 ${x.transfers ?? '-'}`);
  const odd = rows.filter((x) => x.minutes !== null && outOfRange(x.h.id, x.minutes));
  if (odd.length) {
    console.log(`  상식 범위 밖 ${odd.length}건 — 좌표 순서(SX = 경도)를 의심하고 멈춰요.`);
    return 2;
  }
  if (process.argv.includes('--write-sample')) {
    for (const h of hubs) {
      const mine = rows.filter((x) => x.h.id === h.id && x.minutes !== null);
      if (!mine.length) continue;
      const f = readHubFile(ROOT, h.id) ?? emptyHubFile(h);
      if (f.status === 'ok') continue;
      for (const x of mine) {
        f.minutes[x.o.cx_id] = x.minutes!;
        if (x.transfers !== null) f.transfers[x.o.cx_id] = x.transfers;
      }
      f.status = 'sample';
      f.computed_on = day;
      fs.writeFileSync(hubFilePath(ROOT, h.id), hubFileText(f));
    }
    console.log('  --write-sample: 목적지별 파일에 sample로 넣었어요(리스트 계산에는 쓰지 않음).');
  } else console.log('  공개 파일에는 넣지 않았어요(오디세이 약관 4조 5항 10호 — 저장 허용 답(H-66) 전). 넣으려면 --write-sample.');
  return r.stoppedReason && r.stoppedReason !== 'max_calls' ? 2 : 0;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  main().then(
    (c) => {
      process.exitCode = c;
    },
    (e) => {
      console.error(`fetch:commute 실패: ${e instanceof Error ? e.message : String(e)}`);
      process.exitCode = 1;
    },
  );
}
