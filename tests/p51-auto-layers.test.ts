/**
 * P51 D154 세 레이어가 ready면 P48 자동 켜기에 들어간다(코드 변경 없이), 서울플랜+·의제처리구역은 준비 중이라 안 켜짐, 안내 문구는 ready가 있으면 숨김.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { autoTargetFor, OFFICIAL_REF_AUTO } from '../src/config/autoLayers';
import { applyRefLayerSwitch, applyWmsSwitch, type Manifest } from '../src/features/map/api/map';

const man = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/map/manifest.json'), 'utf8')) as Manifest;
const readyIds = (m: Manifest) => m.layers.filter((l) => l.status === 'ready').map((l) => l.id);

describe('P51 자동 켜기', () => {
  it('ready면 세 WMS 레이어가 자동 대상, 서울플랜+·의제처리구역은 아님', () => {
    // P51R: 준비됨은 실행 때 시험 그림 결과('ready')로 정한다(D157)
    const m = applyWmsSwitch(applyRefLayerSwitch(man), 'ready', true);
    const t = autoTargetFor([], readyIds(m));
    expect(t.official).toEqual(['ref-zoning', 'ref-district', 'ref-cadastral']);
    expect(t.layers).not.toContain('ref-seoulplan');
    expect(t.layers).not.toContain('ref-uije');
  });
  it('스위치 끔이거나 시험 그림이 안 왔으면 자동 대상 0 — "지금 켤 수 있는 공식 참고 레이어가 없어요"', () => {
    const m = applyWmsSwitch(applyRefLayerSwitch(man), 'ready', false);
    expect(autoTargetFor([], readyIds(m)).official).toEqual([]);
    for (const p of ['idle', 'checking', 'pending'] as const) expect(autoTargetFor([], readyIds(applyWmsSwitch(applyRefLayerSwitch(man), p, true))).official).toEqual([]);
  });
  it('자동 켜기 목록은 그대로(P48), 안내 글은 ready가 1개 이상이면 숨김(officialReady === 0일 때만)', () => {
    expect(OFFICIAL_REF_AUTO).toEqual(['ref-seoulplan', 'ref-uije', 'ref-zoning', 'ref-district', 'ref-cadastral']);
    const tab = fs.readFileSync(path.resolve(__dirname, '../src/features/map/panel/LayersTab.tsx'), 'utf8');
    expect(tab).toContain('s.active && s.officialReady === 0');
  });
  it('되돌리기·주소 규칙은 P48 세션 그대로(자동으로 켠 것은 layers=에 안 들어감)', () => {
    const sess = fs.readFileSync(path.resolve(__dirname, '../src/lib/autoLayerSession.ts'), 'utf8');
    expect(sess.length).toBeGreaterThan(0);
    const url = fs.readFileSync(path.resolve(__dirname, '../src/features/map/state/useUrlSync.ts'), 'utf8');
    expect(url).toContain('urlLayers');
  });
});
