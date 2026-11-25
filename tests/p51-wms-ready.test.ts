/**
 * P51 D150 '준비됨'은 스위치 켬 + 키 있음일 때만. 키 없음·스위치 끔이면 '준비 중'. 운영 FEATURES.wmsLayers는 false(조사 결과), 서울플랜+·의제처리구역은 그대로.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FEATURES } from '../src/config/features';
import { applyRefLayerSwitch, applyWmsSwitch, WMS_NO_KEY_NOTE, WMS_OFF_NOTE, type Manifest } from '../src/features/map/api/map';
import { wmsEffectiveKey, wmsLayersEnabled, wmsReady, WMS_IDS } from '../src/features/map/map/wmsLayers';

const man = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/map/manifest.json'), 'utf8')) as Manifest;
const st = (m: Manifest, id: string) => m.layers.find((l) => l.id === id)!;

afterEach(() => vi.unstubAllEnvs());

describe('P51 WMS 준비 판정', () => {
  it('운영 스위치 FEATURES.wmsLayers = false(CORS 없음·운영 도메인 미등록 — P51 조사)', () => {
    expect(FEATURES.wmsLayers).toBe(false);
    expect(wmsLayersEnabled(false, false)).toBe(false);
    expect(wmsLayersEnabled(true, false)).toBe(true);
    expect(wmsLayersEnabled(false, true)).toBe(true);
  });
  it('키 있을 때만 ready, 키 없으면 준비 중(키 없음 문구), 스위치 끄면 준비 중(끔 문구)', () => {
    const on = applyWmsSwitch(man, 'K', true);
    for (const id of WMS_IDS) expect(st(on, id).status).toBe('ready');
    const noKey = applyWmsSwitch(man, null, true);
    for (const id of WMS_IDS) expect(st(noKey, id)).toMatchObject({ status: 'pending', note: WMS_NO_KEY_NOTE });
    const off = applyWmsSwitch(man, 'K', false);
    for (const id of WMS_IDS) expect(st(off, id)).toMatchObject({ status: 'pending', note: WMS_OFF_NOTE });
    expect(wmsReady('  ', true)).toBe(false);
  });
  it('서울플랜+·의제처리구역은 바뀌지 않는다(H-06, applyRefLayerSwitch 그대로)', () => {
    const m = applyWmsSwitch(applyRefLayerSwitch(man), 'K', true);
    expect(st(m, 'ref-seoulplan').status).toBe('pending');
    expect(st(m, 'ref-uije').status).toBe('pending');
  });
  it('화면 검사 빌드만 키가 없을 때 자리표 키(운영은 빈 값)', () => {
    expect(wmsEffectiveKey(null)).toBe('');
    vi.stubEnv('VITE_WMS_REVIEW', '1');
    expect(wmsEffectiveKey(null)).toBe('review-placeholder');
    expect(wmsEffectiveKey('K')).toBe('K');
  });
});
