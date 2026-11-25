/**
 * P51 D150 → P51R D157 '준비됨'은 스위치 켬 + 실행 때 시험 그림이 왔을 때만. 시험 전·중은 "확인 중…", 실패는 "브이월드 연결 확인 중이에요(준비 중)",
 * 스위치 끔이면 끔 문구. 운영 FEATURES.wmsLayers는 P51R부터 true(같은 출처 /api/wms), 서울플랜+·의제처리구역은 그대로.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FEATURES } from '../src/config/features';
import { applyRefLayerSwitch, applyWmsSwitch, WMS_OFF_NOTE, type Manifest } from '../src/features/map/api/map';
import { wmsLayersEnabled, wmsReady, WMS_IDS } from '../src/features/map/map/wmsLayers';
import { WMS_CHECKING_TEXT, WMS_PENDING_TEXT } from '../src/features/map/map/wmsProbe';

const man = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/map/manifest.json'), 'utf8')) as Manifest;
const st = (m: Manifest, id: string) => m.layers.find((l) => l.id === id)!;

afterEach(() => vi.unstubAllEnvs());

describe('P51 WMS 준비 판정(P51R 실행 때 시험)', () => {
  it('운영 스위치 FEATURES.wmsLayers = true(P51R — 같은 출처 그림 전달)', () => {
    expect(FEATURES.wmsLayers).toBe(true);
    expect(wmsLayersEnabled(false, false)).toBe(false);
    expect(wmsLayersEnabled(true, false)).toBe(true);
    expect(wmsLayersEnabled(false, true)).toBe(true);
  });
  it('시험 그림이 왔을 때만 ready, 시험 전·중은 확인 중, 실패는 준비 중 안내, 스위치 끄면 끔 문구', () => {
    const on = applyWmsSwitch(man, 'ready', true);
    for (const id of WMS_IDS) expect(st(on, id).status).toBe('ready');
    for (const p of ['idle', 'checking'] as const) {
      const m = applyWmsSwitch(man, p, true);
      for (const id of WMS_IDS) expect(st(m, id)).toMatchObject({ status: 'pending', note: WMS_CHECKING_TEXT });
    }
    const failed = applyWmsSwitch(man, 'pending', true);
    for (const id of WMS_IDS) expect(st(failed, id)).toMatchObject({ status: 'pending', note: WMS_PENDING_TEXT });
    const off = applyWmsSwitch(man, 'ready', false);
    for (const id of WMS_IDS) expect(st(off, id)).toMatchObject({ status: 'pending', note: WMS_OFF_NOTE });
    expect(wmsReady('checking', true)).toBe(false);
    expect(wmsReady('ready', false)).toBe(false);
  });
  it('서울플랜+·의제처리구역은 바뀌지 않는다(H-06, applyRefLayerSwitch 그대로)', () => {
    const m = applyWmsSwitch(applyRefLayerSwitch(man), 'ready', true);
    expect(st(m, 'ref-seoulplan').status).toBe('pending');
    expect(st(m, 'ref-uije').status).toBe('pending');
  });
});
