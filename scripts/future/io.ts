/**
 * P36 미래 자료 파일 읽기(경로 한 곳). 검사·빌드 로직은 validate.ts·build-core.ts(순수)에 있고 여기서는 디스크만 읽는다.
 * 경로는 모두 path 모듈로 만든다(Windows). 루트를 바꿔 테스트 픽스처(tests/fixtures/future/)로도 돌릴 수 있다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { polygonsOf, type Poly } from './geo';
import type { ValidateInput } from './validate';

export interface FuturePaths {
  /** 사업 파일 폴더(<id>.yaml, geometry/, <id>.extract.json, <id>.demolish-candidates.json) */
  futureDir: string;
  inbox: string;
  renderings: string;
  renderingsDir: string;
  gangnamBoundary: string;
  buildingsDir: string;
  rules: string;
}

export function futurePaths(root: string): FuturePaths {
  return {
    futureDir: path.join(root, 'data-src', 'future'),
    inbox: path.join(root, 'data-src', 'manual', 'gosi-inbox.yaml'),
    renderings: path.join(root, 'data-src', 'manual', 'renderings.yaml'),
    renderingsDir: path.join(root, 'public', 'renderings'),
    gangnamBoundary: path.join(root, 'public', 'data', 'map', 'base', 'gangnam.geojson'),
    buildingsDir: path.join(root, 'public', 'data', 'gangnam', 'buildings'),
    rules: path.join(root, 'public', 'data', 'rules.json'),
  };
}

const readText = (f: string): string | null => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);

/** 동별 건물 파일의 건물 id(파일이 없으면 null) */
export function readBuildingIds(dir: string): Set<string> | null {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => /^\d{10}\.geojson$/.test(f));
  if (!files.length) return null;
  const ids = new Set<string>();
  for (const f of files) {
    const fc = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { features: { properties: { id: string } }[] };
    for (const x of fc.features) ids.add(x.properties.id);
  }
  return ids;
}

export function readGangnamBoundary(file: string): Poly[] {
  const polys = polygonsOf(JSON.parse(fs.readFileSync(file, 'utf8')));
  if (!polys) throw new Error(`${file}: 강남구 경계 도형을 읽지 못했어요`);
  return polys;
}

export function readValidateInput(p: FuturePaths, today: string, opts: { buildings?: boolean } = {}): ValidateInput {
  const projects = fs.existsSync(p.futureDir)
    ? fs
        .readdirSync(p.futureDir)
        .filter((f) => f.endsWith('.yaml'))
        .sort()
        .map((file) => ({ file, text: fs.readFileSync(path.join(p.futureDir, file), 'utf8') }))
    : [];
  return {
    projects,
    inboxText: readText(p.inbox),
    renderingsText: readText(p.renderings),
    readGeometry: (rel) => {
      const f = path.join(p.futureDir, ...rel.split('/'));
      if (!fs.existsSync(f)) return undefined;
      try {
        return JSON.parse(fs.readFileSync(f, 'utf8')) as unknown;
      } catch {
        return null;
      }
    },
    gangnam: readGangnamBoundary(p.gangnamBoundary),
    buildingIds: opts.buildings === false ? null : readBuildingIds(p.buildingsDir),
    renderingFiles: fs.existsSync(p.renderingsDir) ? fs.readdirSync(p.renderingsDir).filter((f) => !f.startsWith('.')).sort() : [],
    today,
  };
}

/** 서울 날짜(YYYY-MM-DD) */
export function todaySeoul(now = new Date()): string {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}
