/**
 * P47 단지 위치(S13 지도와 같은 규칙 — joinComplexes, 교육 거리 build:education과 같은 입력). 지오코더 없음, 읽기만.
 * build:station이 쓴다(교육 build는 지금 코드 그대로 — 같은 입력·같은 함수).
 */
import fs from 'node:fs';
import path from 'node:path';
import { joinComplexes, officetelCoords } from '../../src/features/map/joinComplexes';
import { applyPnuOverrides, forcedLinks } from '../../src/lib/pnuOverrides';
import { officetelDisplayName } from '../../src/lib/officetelNotes';
import type { AppPoint, NoLocation } from '../../src/features/map/state/appLayer';

const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;

export function loadComplexPoints(root: string): { points: AppPoint[]; noLocation: NoLocation[] } {
  const G = path.join(root, 'public', 'data', 'gangnam');
  const cx = readJson<{ complexes: { complex_id: string; name: string; bjd_code: string; pnu: string | null; apt_seqs: string[]; lat: number | null; lon: number | null; build_year?: number | null }[] }>(
    path.join(G, 'complexes.json'),
  );
  const ov = fs.existsSync(path.join(G, 'complex-pnu-overrides.json'))
    ? readJson<{ overrides: { complex_id: string; pnu?: string; originId?: string | null }[] }>(path.join(G, 'complex-pnu-overrides.json')).overrides
    : [];
  // DS10 S12(D550) 원본 이름·건축연도와 이 앱 준공 연도도 넘긴다(같은 자리 이전 단지 기록 판정 — 점 위치는 그대로)
  const origin = readJson<{ features: { properties: { id: string; apt_seq: string | null; pnus: string[]; lat: number | null; lon: number | null; bjd_code: string | null; name?: string | null; build_year?: number | null } }[] }>(
    path.join(root, 'public', 'data', 'map', 'layers', 'apartments.geojson'),
  ).features.map((f) => f.properties);
  const apts = applyPnuOverrides(
    cx.complexes.map((c) => ({ complex_id: c.complex_id, name: c.name, bjd_code: c.bjd_code, pnu: c.pnu, apt_seqs: c.apt_seqs, lat: c.lat, lon: c.lon, build_year: c.build_year ?? null })),
    ov,
  );
  const oc = readJson<{ complexes: (Parameters<typeof officetelDisplayName>[0] & { officetel_id: string; bjd_code: string; pnu?: string | null })[] }>(
    path.join(G, 'officetels-complexes.json'),
  );
  const ob = readJson<{ buildings: { pnu: string; lat: number | null; lon: number | null }[] }>(path.join(G, 'officetels.json'));
  const offi = officetelCoords(
    oc.complexes.map((o) => ({ officetel_id: o.officetel_id, name: officetelDisplayName(o), bjd_code: o.bjd_code, pnu: o.pnu ?? null })),
    ob.buildings,
  );
  const join = joinComplexes(origin, apts, offi, () => 'gray', forcedLinks(ov));
  return { points: join.points, noLocation: join.noLocation };
}
