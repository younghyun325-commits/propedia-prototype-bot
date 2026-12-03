/**
 * P50 D-6 영역 파일은 줌 15에 처음 들어갈 때 한 번씩(첫 화면 요청 0, 두 번째 0), 같은 출처 정적 파일만. 실패하면 그 파일만 null(핀 그대로).
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { FOOTPRINTS_URL, PARCELS_URL, loadAreaFiles, peekAreaFiles, resetAreaFilesForTest } from '../src/features/map/areas/loader';

beforeEach(() => resetAreaFilesForTest());

describe('P50 영역 파일 받기', () => {
  it('부르기 전에는 요청 0(모듈만 불러도 안 받음)', () => {
    expect(peekAreaFiles()).toBeNull();
  });
  it('처음 한 번 두 파일, 다시 불러도 0번', async () => {
    const urls: string[] = [];
    const f = async (u: string) => (urls.push(u), { ok: true, json: async () => ({ features: [] }) });
    await loadAreaFiles(f);
    await loadAreaFiles(f);
    await Promise.all([loadAreaFiles(f), loadAreaFiles(f)]);
    expect(urls.sort()).toEqual([FOOTPRINTS_URL, PARCELS_URL].sort());
    expect(peekAreaFiles()).not.toBeNull();
  });
  it('같은 출처 /data/gangnam/만, 실패한 파일은 null', async () => {
    expect(FOOTPRINTS_URL).toBe('/data/gangnam/complex-footprints.json');
    expect(PARCELS_URL).toBe('/data/gangnam/complex-parcels.json');
    const r = await loadAreaFiles(async (u) => (u === PARCELS_URL ? { ok: false, json: async () => null } : { ok: true, json: async () => ({ features: [] }) }));
    expect(r.parcels).toBeNull();
    expect(r.footprints).not.toBeNull();
  });
  it('첫 화면 묶음에 들어가지 않는다(지도 묶음 MapView에서만, MapView 조건 = 대시보드 · 2D · 조건 비교 · 줌 15 이상)', () => {
    const ROOT = path.resolve(__dirname, '..');
    const importers = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) return importers(p);
        return /\.tsx?$/.test(e.name) && /areas\/(loader|useFitAreas|FitAreaLayer)'/.test(fs.readFileSync(p, 'utf8')) ? [path.relative(ROOT, p).replaceAll('\\', '/')] : [];
      });
    const users = importers(path.join(ROOT, 'src')).filter((f) => !f.includes('/features/map/areas/'));
    // P63-1 결정 C: 필지 실시간 조회가 실패했을 때 저장된 필지 경계로(같은 로더, 동적 import — 첫 화면 묶음 아님)
    // DS5-1(D453): 새 리스트 지도(ListMap — `/list` 지도 지연 묶음, 맞는 단지가 있을 때 한 번)도 같은 로더로 단지 경계를 그린다
    expect(users.sort()).toEqual(['src/app/v2/list/ListMap.tsx', 'src/features/map/inspector/Inspector.tsx', 'src/features/map/map/MapView.tsx', 'src/features/map/parcel/useParcelLookup.ts']);
    expect(fs.readFileSync(path.join(ROOT, 'src/features/map/parcel/useParcelLookup.ts'), 'utf8')).toContain("import('../areas/loader')");
    const mv = fs.readFileSync(path.join(ROOT, 'src', 'features', 'map', 'map', 'MapView.tsx'), 'utf8');
    expect(mv).toContain("const areaOn = dash && colorMode === 'fit' && !active3d && !badgeOn && (zoomNow ?? 0) >= FIT_AREA.minZoom");
  });
});
