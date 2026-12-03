/**
 * P0-1(D332) 단지 좌표 출처 허용 목록(data-src/coord-sources.yaml).
 * 역 목록(data-src/derived/stations-near.json)·로드뷰 링크·미니 지도(complex-master center)·앱 지도 점(complex-points.json)에 쓰는 좌표의 출처가
 * 모두 허용 목록 안인지 본다. 목록 밖 출처가 하나라도 있으면 그 단지 id를 실패 문구에 낸다. 지오코더 출처 이름은 목록에 없어야 한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const ROOT = path.resolve(__dirname, '../..');
const read = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T;

interface CoordSources {
  sources: { id: string; title: string; used: boolean }[];
}
const allow = (parse(fs.readFileSync(path.join(ROOT, 'data-src', 'coord-sources.yaml'), 'utf8')) as CoordSources).sources;
const ALLOW = new Set(allow.map((s) => s.id));

const base = read<{ points: Record<string, { lat: number; lng: number; source: string }>; no_location: string[] }>('public/data/gangnam/complex-points.json');
// DS5-4(D490) 새 흐름(마스터 center·역 목록)이 읽는 점 = 지도 점 + 채운 점(연속지적도 필지 중심, area_center)
const filled = read<{ points: Record<string, { lat: number; lng: number; source: string }> }>('public/data/gangnam/complex-points-filled.json');
const points = { ...base, points: { ...Object.fromEntries(Object.entries(filled.points).map(([id, p]) => [id, { lat: p.lat, lng: p.lng, source: p.source }])), ...base.points } };
const master = read<{ complexes: { cx_id: string; center: { lat: number; lng: number; source: string } | null }[] }>('public/data/gangnam/complex-master.json');
const near = read<{ complexes: Record<string, unknown[] | null> }>('data-src/derived/stations-near.json');

const outside = (rows: [string, string][]) => rows.filter(([, s]) => !ALLOW.has(s)).map(([id, s]) => `${id}(${s})`);

describe('P0-1 좌표 출처 허용 목록', () => {
  it('목록에 지오코더 출처가 없다 · id가 겹치지 않는다', () => {
    expect(ALLOW.size).toBe(allow.length);
    for (const s of allow) {
      expect(s.id).not.toMatch(/geocod/i);
      expect(s.title).not.toMatch(/지오코더|geocod/i);
    }
  });

  it('앱 지도 점(complex-points.json) 출처가 모두 목록 안', () => {
    const bad = outside(Object.entries(points.points).map(([id, p]) => [id, p.source]));
    expect(bad, `목록 밖 출처: ${bad.slice(0, 20).join(', ')}`).toEqual([]);
  });

  it('단지 마스터 center(로드뷰·미니 지도) 출처가 모두 목록 안 · 점과 같은 좌표', () => {
    const rows = master.complexes.filter((c) => c.center);
    const bad = outside(rows.map((c) => [c.cx_id, c.center!.source]));
    expect(bad, `목록 밖 출처: ${bad.slice(0, 20).join(', ')}`).toEqual([]);
    const differ = rows.filter((c) => {
      const p = points.points[c.cx_id];
      return !p || p.lat !== c.center!.lat || p.lng !== c.center!.lng || p.source !== c.center!.source;
    });
    expect(differ.map((c) => c.cx_id)).toEqual([]);
  });

  it('역 목록은 점이 있는 단지에만 있다(점 출처 = 허용 목록, 다른 좌표 없음)', () => {
    const noPoint = Object.entries(near.complexes)
      .filter(([id, v]) => v !== null && !points.points[id])
      .map(([id]) => id);
    expect(noPoint, `점 없이 역 목록이 있는 단지: ${noPoint.join(', ')}`).toEqual([]);
  });

  it('지금 실제로 쓰는 출처 = used: true 표시', () => {
    const used = new Set(Object.values(points.points).map((p) => p.source));
    expect([...used].sort()).toEqual(allow.filter((s) => s.used).map((s) => s.id).sort());
  });
});
