/**
 * 강남구 데이터 스크립트 공용: 경로, 출처 머리, 파일 읽기·쓰기(임시 파일 → 검증 → 교체).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import YAML from 'yaml';
import { ROOT } from '../lib/env';
import { commitOutputs } from '../lib/atomic';
import type { GangnamSource } from '../../src/data/gangnam';
import type { NameAlias } from './names';

export const LAWD_CD = '11680'; // 서울특별시 강남구

export const P = {
  rawMolit: path.join(ROOT, 'data-src', 'raw', 'molit'),
  rawKapt: path.join(ROOT, 'data-src', 'raw', 'kapt'),
  derived: path.join(ROOT, 'data-src', 'derived'),
  review: path.join(ROOT, 'data-src', 'review'),
  manual: path.join(ROOT, 'data-src', 'manual'),
  bjdYaml: path.join(ROOT, 'data-src', 'gangnam-bjd.yaml'),
  aliasesYaml: path.join(ROOT, 'data-src', 'name-aliases.yaml'),
  brandYaml: path.join(ROOT, 'data-src', 'brand-map.yaml'),
  gisBuilding: path.join(ROOT, 'data-src', 'manual', 'gis-building'),
  officialApt: path.join(ROOT, 'data-src', 'manual', 'official-apt'),
  officialLayout: path.join(ROOT, 'data-src', 'official-apt-layout.yaml'),
  goldset: path.join(ROOT, 'evals', 'goldset', 'complexes.yaml'),
  public: path.join(ROOT, 'public', 'data', 'gangnam'),
};

export const derivedFile = (name: string) => path.join(P.derived, name);

/** 결과물 공통 머리 */
export interface DerivedHeader {
  generated_at: string;
  sources: GangnamSource[];
}

export function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

export function readJsonIfExists<T>(file: string): T | null {
  return fs.existsSync(file) ? readJson<T>(file) : null;
}

/**
 * 여러 파일을 임시 파일에 쓰고 validate가 통과해야 교체한다. 실패하면 기존 파일을 그대로 둔다.
 * pretty: 사람이 볼 파일(derived)은 들여쓰기, 화면용은 한 줄.
 */
export function writeJsonAtomic(
  files: { file: string; data: unknown; pretty?: boolean }[],
  validate: (parsed: Map<string, unknown>) => string[] = () => [],
): void {
  commitOutputs(
    files.map((f) => ({
      file: f.file,
      content: (f.pretty ? JSON.stringify(f.data, null, 1) : JSON.stringify(f.data)) + '\n',
    })),
    (tmp) => {
      const parsed = new Map<string, unknown>();
      for (const [file, t] of tmp) parsed.set(file, JSON.parse(fs.readFileSync(t, 'utf8')));
      return validate(parsed);
    },
  );
}

export function writeTextAtomic(file: string, content: string): void {
  commitOutputs([{ file, content }], () => []);
}

// ── 법정동 목록(data-src/gangnam-bjd.yaml) ────────────────────

export interface BjdEntry {
  code: string;
  name: string;
}

export function readBjdYaml(file = P.bjdYaml): BjdEntry[] {
  if (!fs.existsSync(file)) return [];
  const doc = YAML.parse(fs.readFileSync(file, 'utf8')) as { dongs?: BjdEntry[] } | null;
  const list = doc?.dongs ?? [];
  for (const d of list) {
    if (!/^11680\d{5}$/.test(String(d.code)) || !d.name) {
      throw new Error(`gangnam-bjd.yaml 형식 오류: ${JSON.stringify(d)}`);
    }
  }
  return list.map((d) => ({ code: String(d.code), name: String(d.name) }));
}

export function bjdYamlText(entries: BjdEntry[], note: string): string {
  const sorted = [...entries].sort((a, b) => (a.code < b.code ? -1 : 1));
  return [
    '# 강남구(11680) 법정동 코드 목록. 사람이 확인해 고정한다(스크립트가 이름 → 코드 변환에 쓴다).',
    `# 출처: ${note}`,
    '# 코드 10자리 = 시군구 5자리(11680) + 읍면동 5자리. 마지막 2자리는 리(里) 코드(서울은 00).',
    'dongs:',
    ...sorted.map((e) => `  - { code: '${e.code}', name: ${e.name} }`),
    '',
  ].join('\n');
}

// ── 이름 별칭(data-src/name-aliases.yaml) ────────────────────

export function readAliases(file = P.aliasesYaml): { from: string; to: string }[] {
  if (!fs.existsSync(file)) return [];
  const doc = YAML.parse(fs.readFileSync(file, 'utf8')) as {
    aliases?: { from: string; to: string }[] | null;
  } | null;
  return (doc?.aliases ?? []).map((a) => ({ from: String(a.from), to: String(a.to) }));
}

// ── 브랜드 표기(data-src/brand-map.yaml) ─────────────────────

/** brand-map.yaml → 정규화용 별칭(brand: true). 정규 표기 자체는 넣지 않는다 */
export function readBrandMap(file = P.brandYaml): NameAlias[] {
  if (!fs.existsSync(file)) return [];
  const doc = YAML.parse(fs.readFileSync(file, 'utf8')) as {
    brands?: { canonical: string; variants: string[] }[] | null;
  } | null;
  const out: NameAlias[] = [];
  for (const b of doc?.brands ?? []) {
    if (!b.canonical || !Array.isArray(b.variants)) {
      throw new Error(`brand-map.yaml 형식 오류: ${JSON.stringify(b)}`);
    }
    for (const v of b.variants) out.push({ from: String(v), to: String(b.canonical), brand: true });
  }
  return out;
}

/** 이름 정규화 규칙 전체: 브랜드 표기 + 단지 별칭 */
export function readNameRules(): NameAlias[] {
  return [...readBrandMap(), ...readAliases()];
}

/** "2026-11-14" (KST 기준 오늘) */
export function todayKst(now = new Date()): string {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}

export function relPath(file: string): string {
  return path.relative(ROOT, file).split(path.sep).join('/');
}

export function fileSizes(file: string): { raw: number; gzip: number } {
  const b = fs.readFileSync(file);
  return { raw: b.length, gzip: zlib.gzipSync(b, { level: 9 }).length };
}
