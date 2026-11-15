import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { joinComplexes, officetelCoords, type AppApt, type OriginApt } from './joinComplexes';

const o = (id: string, seq: string | null, pnus: string[], ll: [number, number] | null = [127, 37.5]): OriginApt => ({
  id,
  apt_seq: seq,
  pnus,
  lon: ll?.[0] ?? null,
  lat: ll?.[1] ?? null,
  bjd_code: '1168010100',
});
const a = (id: string, pnu: string | null, seqs: string[] = [], ll: [number, number] | null = [127.1, 37.4]): AppApt => ({
  complex_id: id,
  name: id,
  bjd_code: '1168010100',
  pnu,
  apt_seqs: seqs,
  lon: ll?.[0] ?? null,
  lat: ll?.[1] ?? null,
});

describe('joinComplexes 연결 규칙', () => {
  it('PNU 후보가 하나면 연결, 원본 좌표를 쓴다', () => {
    const r = joinComplexes([o('apt:1', '1', ['P1'])], [a('kapt:A', 'P1')], []);
    expect(r.links.get('kapt:A')).toEqual({ originId: 'apt:1', rule: 'pnu' });
    expect(r.points[0]).toMatchObject({ coord: 'origin', lon: 127, originId: 'apt:1' });
  });
  it('같은 PNU 후보가 여럿이면 aptSeq로 고르고, 못 고르면 잇지 않는다', () => {
    const origin = [o('apt:1', '11680-1', ['P1']), o('apt:2', '11680-2', ['P1'])];
    const r = joinComplexes(origin, [a('kapt:A', 'P1', ['11680-2']), a('kapt:B', 'P1')], []);
    expect(r.links.get('kapt:A')).toEqual({ originId: 'apt:2', rule: 'pnu_aptseq' });
    // B는 남은 후보가 하나(apt:1)라 연결
    expect(r.links.get('kapt:B')?.originId).toBe('apt:1');
    const r2 = joinComplexes(origin, [a('kapt:C', 'P1')], []);
    expect(r2.links.size).toBe(0);
    expect(r2.stats.ambiguous).toBe(1);
  });
  it('원본 단지 하나에는 이 앱 단지 하나만', () => {
    const r = joinComplexes([o('apt:1', '7', ['P1'])], [a('kapt:A', 'P1'), a('aptseq:7', 'P1', ['aptseq:7'])], []);
    expect(r.links.get('aptseq:7')?.originId).toBe('apt:1');
    expect(r.links.has('kapt:A')).toBe(false);
    expect(r.stats).toMatchObject({ linked: 1, appOnly: 1, originOnly: 0 });
  });
  it('원본 좌표가 없으면 GIS 중심점, 둘 다 없으면 위치 없음', () => {
    const r = joinComplexes([o('apt:1', '1', ['P1'], null)], [a('kapt:A', 'P1'), a('kapt:B', null, [], null)], [
      { officetel_id: 'OF-1', name: '오', bjd_code: '1168010100', pnu: 'Q', lat: null, lon: null },
    ]);
    expect(r.points.map((p) => [p.complexId, p.coord])).toEqual([['kapt:A', 'gis_building']]);
    expect(r.noLocation.map((n) => n.complexId)).toEqual(['kapt:B', 'OF-1']);
    expect(r.stats.coord).toEqual({ origin: 0, gis_building: 1, none: 2 });
  });
});

describe('실제 데이터 연결 수(보고용)', () => {
  it('원본 685 단지와 이 앱 단지를 잇는다', () => {
    const root = process.cwd();
    const read = (...p: string[]) => JSON.parse(readFileSync(path.join(root, 'public', 'data', ...p), 'utf8'));
    const origin = (read('map', 'layers', 'apartments.geojson').features as { properties: OriginApt & { id: string } }[]).map(
      (f) => f.properties,
    );
    const apts = read('gangnam', 'complexes.json').complexes as AppApt[];
    const offi = officetelCoords(read('gangnam', 'officetels-complexes.json').complexes, read('gangnam', 'officetels.json').buildings);
    const r = joinComplexes(origin, apts, offi);
    // 숫자는 보고서에 옮긴다(데이터가 바뀌면 같이 바뀐다)
    console.log('joinComplexes', JSON.stringify(r.stats));
    expect(origin).toHaveLength(685);
    expect(r.stats.linked + r.stats.appOnly).toBe(apts.length);
    expect(r.stats.linked + r.stats.originOnly).toBe(685);
    expect(r.stats.linked).toBeGreaterThan(400);
  });
});
