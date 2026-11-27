/**
 * P60 계획 모형 파일 경로·읽기(네트워크 없음).
 * 실제: data-src/manual/massing/*.yaml → public/data/massing/(<id>.json · index.json) + 같은 폴더 <id>.meta.json(오차 — YAML은 덮어쓰지 않음).
 * 가상 예시(--fixture, 화면 검사 전용): tests/fixtures/future-view/massing/*.yaml → tests/fixtures/future-view/out/massing/(<id>.fixture.json · index.fixture.json),
 *   구역은 가상 사업 파일(future-projects.fixture.json). build:review가 dist-review/data/massing/으로 복사한다(배포 dist에는 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import type { Poly } from '../future/geo';
import type { ExistingBuilding } from './core';

export interface MassingPaths {
  srcDir: string;
  outDir: string;
  projectsFile: string;
  buildingsDir: string;
  suffix: '' | '.fixture';
}

export function massingPaths(root: string, fixture = false): MassingPaths {
  return fixture
    ? {
        srcDir: path.join(root, 'tests', 'fixtures', 'future-view', 'massing'),
        outDir: path.join(root, 'tests', 'fixtures', 'future-view', 'out', 'massing'),
        projectsFile: path.join(root, 'tests', 'fixtures', 'future-view', 'out', 'future-projects.fixture.json'),
        buildingsDir: path.join(root, 'public', 'data', 'gangnam', 'buildings'),
        suffix: '.fixture',
      }
    : {
        srcDir: path.join(root, 'data-src', 'manual', 'massing'),
        outDir: path.join(root, 'public', 'data', 'massing'),
        projectsFile: path.join(root, 'public', 'data', 'gangnam', 'future-projects.json'),
        buildingsDir: path.join(root, 'public', 'data', 'gangnam', 'buildings'),
        suffix: '',
      };
}

/** 기록 파일 목록(<id>.yaml, _sources·메타 제외) */
export function massingYamlFiles(p: MassingPaths): string[] {
  if (!fs.existsSync(p.srcDir)) return [];
  return fs
    .readdirSync(p.srcDir)
    .filter((f) => f.endsWith('.yaml') && !f.startsWith('_'))
    .sort()
    .map((f) => path.join(p.srcDir, f));
}

export const readYamlFile = (f: string): unknown => YAML.parse(fs.readFileSync(f, 'utf8'));

/** 사업 id → 구역 도형(그려지는 사업만). 자료 대기 사업은 구역이 없어 null */
export function zonesOf(p: MassingPaths): Map<string, Poly[]> {
  const out = new Map<string, Poly[]>();
  if (!fs.existsSync(p.projectsFile)) return out;
  const j = JSON.parse(fs.readFileSync(p.projectsFile, 'utf8')) as { projects?: { id: string; zone?: Poly[] }[] };
  for (const x of j.projects ?? []) if (Array.isArray(x.zone) && x.zone.length) out.set(x.id, x.zone);
  return out;
}

/** 지금 건물(동별 파일 모두, 기록이 있을 때만 읽음) */
export function existingBuildings(p: MassingPaths): ExistingBuilding[] {
  if (!fs.existsSync(p.buildingsDir)) return [];
  const out: ExistingBuilding[] = [];
  for (const f of fs.readdirSync(p.buildingsDir).filter((x) => /^\d{10}\.geojson$/.test(x)).sort()) {
    const j = JSON.parse(fs.readFileSync(path.join(p.buildingsDir, f), 'utf8')) as {
      features: { properties: { id: string; stale?: boolean }; geometry: { type: string; coordinates: unknown } }[];
    };
    for (const ft of j.features) {
      const g = ft.geometry;
      const polys = g.type === 'Polygon' ? [g.coordinates as Poly] : g.type === 'MultiPolygon' ? (g.coordinates as Poly[]) : [];
      if (polys.length) out.push({ id: ft.properties.id, stale: ft.properties.stale === true, polys });
    }
  }
  return out;
}

export const outFile = (p: MassingPaths, project: string) => path.join(p.outDir, `${project}${p.suffix}.json`);
export const indexFile = (p: MassingPaths) => path.join(p.outDir, `index${p.suffix}.json`);
export const metaFile = (p: MassingPaths, project: string) => path.join(p.srcDir, `${project}.meta.json`);
