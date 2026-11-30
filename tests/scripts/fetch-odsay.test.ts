// A03b L-5 오디세이 시험 스크립트 — 픽스처만(네트워크 없음)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { classifyOdsay, odsayOrigins, odsayUrl, outOfRange, readOdsayHubs, shortestRoute, ODSAY_MAX_CALLS } from '../../scripts/commute/fetch-odsay';
import { FetchArgsError, maskSecrets, parseFetchArgs, runJob, type FetchTask } from '../../scripts/lib/fetchKit';
import { commuteFact } from '../../src/engine/facts/commute';
import { emptyHubFile } from '../../scripts/commute/build-matrix';
import type { ComplexMasterFile } from '../../src/data/complexMaster';

const ROOT = path.resolve(__dirname, '..', '..');
const path0 = (t: number, bus: number, sub: number) => ({ pathType: 3, info: { totalTime: t, busTransitCount: bus, subwayTransitCount: sub, payment: 1500, totalDistance: 9999 }, subPath: [] });
const OK = JSON.stringify({ result: { searchType: 0, path: [path0(25, 1, 1), path0(21, 0, 1), path0(30, 2, 1)] } });

describe('fetch:commute(오디세이)', () => {
  it('최단 경로의 분·환승만 뽑고 다른 칸은 버림(환승 = 탄 횟수 − 1)', () => {
    expect(shortestRoute(OK)).toEqual({ minutes: 21, transfers: 0 });
    expect(shortestRoute(JSON.stringify({ result: { path: [path0(21, 1, 1)] } }))).toEqual({ minutes: 21, transfers: 1 });
    expect(Object.keys(shortestRoute(OK)!)).toEqual(['minutes', 'transfers']);
  });
  it('응답 분류: 정상·경로 없음·인증·한도', () => {
    expect(classifyOdsay(200, OK).cls).toBe('ok');
    expect(classifyOdsay(200, JSON.stringify({ error: { code: '-98', msg: '출, 도착지가 700m이내입니다.' } })).cls).toBe('empty');
    expect(classifyOdsay(200, JSON.stringify({ error: [{ code: '500', message: '[ApiKeyAuthFailed] ApiKey authentication failed.' }] })).cls).toBe('auth');
    expect(classifyOdsay(200, JSON.stringify({ error: [{ code: '429', message: 'Daily limit exceeded' }] })).cls).toBe('daily_limit');
    expect(classifyOdsay(200, JSON.stringify({ error: { code: '-8', msg: '필수 입력값 형식 오류' } })).cls).toBe('bad_request');
  });
  it('인증 오류·한도 초과는 첫 호출에서 멈춤', async () => {
    for (const [body, reason] of [[JSON.stringify({ error: [{ code: '500', message: 'ApiKeyAuthFailed' }] }), 'auth'], [JSON.stringify({ error: [{ code: '9', message: 'limit 초과' }] }), 'daily_limit']] as const) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odsay-'));
      let calls = 0;
      const tasks: FetchTask[] = [1, 2].map((i) => ({ key: `t${i}`, url: `https://x/?apiKey=K${i}`, save: () => {} }));
      const r = await runJob({ job: 'odsay', dir, tasks, args: { maxCalls: 20, dryRun: false, fresh: false, rate: 10 }, classify: classifyOdsay, authHint: 'IP 확인', fetchImpl: async () => (calls++, { status: 200, text: async () => body }), sleepImpl: async () => {}, print: () => {} });
      expect(r.stoppedReason).toBe(reason);
      expect(calls).toBe(1);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  it('--max-calls 21은 거부(상한 20)', () => {
    expect(ODSAY_MAX_CALLS).toBe(20);
    expect(() => parseFetchArgs(['--max-calls', '21'], { defaultMaxCalls: 20, capMaxCalls: ODSAY_MAX_CALLS })).toThrow(FetchArgsError);
    expect(parseFetchArgs([], { defaultMaxCalls: 20, capMaxCalls: ODSAY_MAX_CALLS }).maxCalls).toBe(20);
  });
  it('apiKey URL 인코딩, 로그에서 가림, 경도가 SX', () => {
    const u = odsayUrl('a/b+c=', { lng: 127.06, lat: 37.49 }, { lon: 127.02, lat: 37.49 });
    expect(u).toContain('apiKey=a%2Fb%2Bc%3D');
    expect(u).toContain('SX=127.06&SY=37.49&EX=127.02&EY=37.49');
    expect(maskSecrets(u)).not.toContain('a%2Fb');
  });
  it('--dry-run 예정 수 = 좌표 있는 단지 × 목적지 수(20곳 모두 좌표)', () => {
    const master = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8')) as ComplexMasterFile;
    const { origins, noCenter } = odsayOrigins(master);
    expect(origins.length).toBe(master.complexes.filter((c) => c.center && !c.retired).length);
    expect(noCenter).toBe(master.complexes.filter((c) => !c.center && !c.retired).length);
    const hubs = readOdsayHubs(ROOT);
    expect(hubs).toHaveLength(20);
    expect(hubs.every((h) => h.lon !== null && h.lat !== null)).toBe(true);
  });
  it('상식 범위 밖이면 좌표 순서 의심(강남역 10~40·판교 20~60)', () => {
    expect(outOfRange('gangnam', 21)).toBe(false);
    expect(outOfRange('gangnam', 90)).toBe(true);
    expect(outOfRange('pangyo', 15)).toBe(true);
    expect(outOfRange('jamsil', 999)).toBe(false);
  });
  it('sample 파일은 리스트용 commuteFact가 unknown(sample_only)', () => {
    const f = { ...emptyHubFile({ id: 'gangnam', name: '강남역' }), status: 'sample' as const, computed_on: '2026-12-01', minutes: { 'kapt:A13583507': 21 }, transfers: { 'kapt:A13583507': 1 } };
    expect(commuteFact('kapt:A13583507', 'gangnam', f)).toMatchObject({ value: null, reason: 'sample_only' });
  });
});
