/**
 * P57 조감도·평면도 파일 읽기(check:media·build:floorplans·add:*·list:media-gaps 공용). 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

export function mediaPaths(root = process.cwd()) {
  return {
    floorplans: path.join(root, 'data-src', 'manual', 'floorplans.yaml'),
    renderings: path.join(root, 'data-src', 'manual', 'renderings.yaml'),
    floorplanImages: path.join(root, 'public', 'floorplans'),
    floorplansOut: path.join(root, 'public', 'data', 'gangnam', 'complex-floorplans.json'),
    areas: path.join(root, 'public', 'data', 'gangnam', 'complex-areas.json'),
    complexes: path.join(root, 'public', 'data', 'gangnam', 'complexes.json'),
    future: path.join(root, 'public', 'data', 'gangnam', 'future-projects.json'),
    gapsOut: path.join(root, 'docs', 'review', 'MEDIA_TODO.md'),
  };
}

export interface ComplexRow {
  id: string;
  name: string;
  build_year: number | null;
  bjd_code: string;
}

/** 단지 목록(아파트, complexes.json) */
export function readComplexes(root = process.cwd()): ComplexRow[] {
  const j = JSON.parse(fs.readFileSync(mediaPaths(root).complexes, 'utf8')) as { complexes: Record<string, unknown>[] };
  return j.complexes.map((c) => ({
    id: String(c.complex_id),
    name: String(c.name ?? c.complex_id),
    build_year: typeof c.build_year === 'number' ? c.build_year : null,
    bjd_code: String(c.bjd_code ?? ''),
  }));
}

/** 단지 id → 평형 줄 전용면적(㎡) 목록. 단지 자료에 없는 id는 null, 있는데 평형 줄이 없으면 [] */
export function areasLookup(root = process.cwd()): (id: string) => readonly number[] | null {
  const areas = JSON.parse(fs.readFileSync(mediaPaths(root).areas, 'utf8')) as { complexes: Record<string, { areas: { m2: number }[] }> };
  const ids = new Set(readComplexes(root).map((c) => c.id));
  return (id) => (ids.has(id) ? (areas.complexes[id]?.areas ?? []).map((a) => a.m2) : null);
}

export const readYaml = (file: string): unknown => YAML.parse(fs.readFileSync(file, 'utf8'));
export const listImages = (dir: string): string[] => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => !f.startsWith('.')).sort() : []);
