/**
 * A03 F-2 → A03b I `npm run build:commute` — 통근 목적지별 파일 public/data/gangnam/commute/<hub_id>.json(20곳). **경로 API를 부르지 않는다.**
 * 없는 목적지 파일만 `status: empty`로 만들고, 이미 있는 파일(fetch:commute가 넣은 sample 등)은 그대로 둔다. `--check`는 20곳 파일이 있고 모양이 맞는지만 본다.
 * 직선거리로 시간을 짐작하는 대체값은 만들지 않는다(원칙 2). 읽는 함수는 src/engine/facts/commute.ts commuteFact(단지별 사실 파일에는 넣지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { ROOT } from '../lib/env';
import type { ComplexMasterFile } from '../../src/data/complexMaster';
import { COMMUTE_BASIS, COMMUTE_SOURCE, type HubFile } from '../../src/engine/facts/commute';

export const COMMUTE_DIR = (root: string) => path.join(root, 'public', 'data', 'gangnam', 'commute');
export const hubFilePath = (root: string, hubId: string) => path.join(COMMUTE_DIR(root), `${hubId}.json`);

/** 경로 한 건 질문(대표점 → 목적지 역 좌표) */
export interface RouteQuery {
  cxId: string;
  hubId: string;
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
}

/** 단지 × 목적지 질문 목록(좌표 없는 단지·목적지는 뺌) */
export function routeQueries(master: Pick<ComplexMasterFile, 'complexes'>, hubs: readonly { id: string; lat: number | null; lon: number | null }[]): RouteQuery[] {
  const out: RouteQuery[] = [];
  for (const r of master.complexes) {
    if (r.retired || !r.center) continue;
    for (const h of hubs) if (h.lat !== null && h.lon !== null) out.push({ cxId: r.cx_id, hubId: h.id, from: { lat: r.center.lat, lng: r.center.lng }, to: { lat: h.lat, lng: h.lon } });
  }
  return out;
}

export function emptyHubFile(hub: { id: string; name: string }): HubFile {
  return { hub_id: hub.id, hub_name: hub.name, status: 'empty', computed_on: null, source: COMMUTE_SOURCE, basis: COMMUTE_BASIS, minutes: {}, transfers: {} };
}

export const hubFileText = (f: HubFile) => `${JSON.stringify(f, null, 1)}\n`;

/** 모양 검사(잘못된 파일이면 문제 목록) */
export function hubFileProblems(f: HubFile, hubId: string): string[] {
  const out: string[] = [];
  if (f.hub_id !== hubId) out.push(`${hubId}: hub_id가 ${f.hub_id}`);
  if (!['empty', 'sample', 'ok'].includes(f.status)) out.push(`${hubId}: status ${String(f.status)}`);
  if (f.status === 'empty' && (Object.keys(f.minutes).length || Object.keys(f.transfers).length)) out.push(`${hubId}: empty인데 값이 있음`);
  if (f.status !== 'empty' && !f.computed_on) out.push(`${hubId}: computed_on 없음`);
  for (const [cx, m] of Object.entries(f.minutes)) if (!Number.isInteger(m) || m < 0) out.push(`${hubId}: ${cx} 분 ${m}`);
  for (const [cx, t] of Object.entries(f.transfers)) if (!Number.isInteger(t) || t < 0) out.push(`${hubId}: ${cx} 환승 ${t}`);
  return out;
}

export function readHubs(root: string): { id: string; name: string }[] {
  return (YAML.parse(fs.readFileSync(path.join(root, 'data-src', 'commute-hubs.yaml'), 'utf8')) as { hubs: { id: string; name: string }[] }).hubs;
}
export function readHubFile(root: string, hubId: string): HubFile | null {
  const f = hubFilePath(root, hubId);
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as HubFile) : null;
}

/** --check: 목록의 20곳 파일이 모두 있고 모양이 맞고, 목록 밖 파일이 없음 */
export function commuteProblems(root: string): string[] {
  const hubs = readHubs(root);
  const out: string[] = [];
  for (const h of hubs) {
    const f = readHubFile(root, h.id);
    if (!f) out.push(`commute/${h.id}.json 없음 — npm run build:commute`);
    else out.push(...hubFileProblems(f, h.id));
  }
  const dir = COMMUTE_DIR(root);
  if (fs.existsSync(dir)) for (const x of fs.readdirSync(dir)) if (!hubs.some((h) => `${h.id}.json` === x)) out.push(`commute/${x}는 목적지 목록 밖`);
  return out;
}

function main(): void {
  if (process.argv.includes('--check')) {
    const p = commuteProblems(ROOT);
    if (p.length) {
      console.error(`build:commute --check 실패:\n  ${p.join('\n  ')}`);
      process.exitCode = 1;
      return;
    }
    console.log('build:commute --check 통과');
    return;
  }
  fs.mkdirSync(COMMUTE_DIR(ROOT), { recursive: true });
  let made = 0;
  const hubs = readHubs(ROOT);
  for (const h of hubs) {
    if (readHubFile(ROOT, h.id)) continue;
    fs.writeFileSync(hubFilePath(ROOT, h.id), hubFileText(emptyHubFile(h)));
    made++;
  }
  const st = hubs.map((h) => readHubFile(ROOT, h.id)!.status);
  console.log(`build:commute: 목적지 ${hubs.length}곳 · 새로 만든 파일 ${made} · empty ${st.filter((s) => s === 'empty').length} · sample ${st.filter((s) => s === 'sample').length} · ok ${st.filter((s) => s === 'ok').length}`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) main();
