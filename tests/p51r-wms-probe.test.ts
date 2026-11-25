// @vitest-environment jsdom
/**
 * P51R D157 실행 때 판정(src/features/map/map/wmsProbe.ts): 성공 → ready, 실패 → pending, 세션당 1번, [다시 시도], 자동 켜기가 결과를 기다림,
 * ready 0개면 P48 안내("지금 켤 수 있는 공식 참고 레이어가 없어요").
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { autoTargetFor } from '../src/config/autoLayers';
import { applyRefLayerSwitch, applyWmsSwitch, type Manifest } from '../src/features/map/api/map';
import { ensureWmsProbe, resetWmsProbe, retryWmsProbe, setWmsProbeFetch, useWmsProbe } from '../src/features/map/map/wmsProbe';

const ROOT = path.resolve(__dirname, '..');
const man = applyRefLayerSwitch(JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/map/manifest.json'), 'utf8')) as Manifest);
const official = (probe: Parameters<typeof applyWmsSwitch>[1]) =>
  autoTargetFor([], applyWmsSwitch(man, probe, true).layers.filter((l) => l.status === 'ready').map((l) => l.id)).official;

let calls: string[] = [];
const respond = (status: number, ct: string, body: unknown = {}) => {
  setWmsProbeFetch(async (url) => {
    calls.push(url);
    return { status, headers: new Headers({ 'content-type': ct }), json: async () => body };
  });
};

beforeEach(() => {
  calls = [];
  resetWmsProbe();
});
afterEach(() => setWmsProbeFetch(null));

describe('P51R 시험 그림', () => {
  it('200 + image/png → ready(세 레이어 준비됨)', async () => {
    respond(200, 'image/png');
    expect(await ensureWmsProbe(true)).toBe('ready');
    expect(useWmsProbe.getState()).toMatchObject({ state: 'ready', reason: null });
    expect(calls).toEqual(['/api/wms?layer=lt_c_uq111&width=256&height=256&bbox=14144770,4509096,14145370,4509696']);
    expect(official('ready')).toEqual(['ref-zoning', 'ref-district', 'ref-cadastral']);
  });
  it.each([
    [502, 'application/json', { reason: 'domain_not_registered' }, 'domain_not_registered'],
    [400, 'application/json', { reason: 'bad_bbox' }, 'bad_bbox'],
    [200, 'text/html', null, 'http_200'],
    [404, 'text/html', null, 'http_404'],
  ])('%i %s → pending(사유 %s, 화면에는 보이지 않음)', async (status, ct, body, reason) => {
    respond(status, ct, body);
    expect(await ensureWmsProbe(true)).toBe('pending');
    expect(useWmsProbe.getState()).toMatchObject({ state: 'pending', reason });
  });
  it('네트워크 오류 → pending(network)', async () => {
    setWmsProbeFetch(async () => {
      throw new TypeError('x');
    });
    expect(await ensureWmsProbe(true)).toBe('pending');
    expect(useWmsProbe.getState().reason).toBe('network');
  });
  it('세션당 1번: 동시에 여러 번 불러도 요청 1번, 실패해도 저절로 다시 하지 않음', async () => {
    respond(502, 'application/json', { reason: 'upstream_error' });
    const all = await Promise.all([ensureWmsProbe(true), ensureWmsProbe(true), ensureWmsProbe(true)]);
    expect(all).toEqual(['pending', 'pending', 'pending']);
    await ensureWmsProbe(true);
    await ensureWmsProbe(true);
    expect(calls).toHaveLength(1);
  });
  it('[다시 시도]만 다시 시험(성공하면 ready)', async () => {
    respond(502, 'application/json', { reason: 'domain_not_registered' });
    await ensureWmsProbe(true);
    respond(200, 'image/png');
    expect(await retryWmsProbe()).toBe('ready');
    expect(calls).toHaveLength(2);
    // ready면 다시 시도해도 요청하지 않음
    await retryWmsProbe();
    expect(calls).toHaveLength(2);
  });
  it('스위치가 꺼져 있으면 시험하지 않는다', async () => {
    respond(200, 'image/png');
    expect(await ensureWmsProbe(false)).toBe('idle');
    expect(calls).toHaveLength(0);
  });
  it('시험 중에는 checking — 결과 전에는 자동 켜기 대상 0(ready만 켬), 결과가 오면 대상이 생김', async () => {
    let release: () => void = () => undefined;
    setWmsProbeFetch(
      (url) =>
        new Promise((res) => {
          calls.push(url);
          release = () => res({ status: 200, headers: new Headers({ 'content-type': 'image/png' }) });
        }),
    );
    const p = ensureWmsProbe(true);
    expect(useWmsProbe.getState().state).toBe('checking');
    expect(official(useWmsProbe.getState().state)).toEqual([]);
    release();
    await p;
    expect(official(useWmsProbe.getState().state)).toEqual(['ref-zoning', 'ref-district', 'ref-cadastral']);
  });
  it('ready 0개면 P48 안내(officialReady === 0일 때만), 자동 켜기는 단지 선택 때 시험을 부르고 manifest가 바뀌면 다시 맞춘다', () => {
    expect(official('pending')).toEqual([]);
    const tab = fs.readFileSync(path.join(ROOT, 'src/features/map/panel/LayersTab.tsx'), 'utf8');
    expect(tab).toContain('s.active && s.officialReady === 0');
    expect(tab).toContain('void ensureWmsProbe()');
    const auto = fs.readFileSync(path.join(ROOT, 'src/features/map/state/useAutoLayers.ts'), 'utf8');
    expect(auto).toContain('void ensureWmsProbe()');
    expect(auto).toContain('if (autoLayerSession.active) syncAutoLayers()');
  });
  it('결과는 메모리에만(저장소에 쓰지 않음)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/features/map/map/wmsProbe.ts'), 'utf8');
    expect(src).not.toMatch(/localStorage|sessionStorage|persist\(/);
  });
});
