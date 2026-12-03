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
  it('첫 화면 묶음에 들어가지 않는다(DS8: 새 리스트 지도 ListMap 지연 묶음에서만 — 옛 지도·인스펙터·필지 조회는 지움)', () => {
    const ROOT = path.resolve(__dirname, '..');
    const importers = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) return importers(p);
        return /\.tsx?$/.test(e.name) && /areas\/(loader|useFitAreas|FitAreaLayer)'/.test(fs.readFileSync(p, 'utf8')) ? [path.relative(ROOT, p).replaceAll('\\', '/')] : [];
      });
    const users = importers(path.join(ROOT, 'src')).filter((f) => !f.includes('/features/map/areas/'));
    // DS5-1(D453): 새 리스트 지도(ListMap — `/list` 지도 지연 묶음, 맞는 단지가 있을 때 한 번)가 같은 로더로 단지 경계를 그린다
    expect(users.sort()).toEqual(['src/app/v2/list/ListMap.tsx']);
  });
});
