/**
 * P11 A-2 오피스텔 합치기 사람 결정(data-src/officetel-overrides.yaml) 읽기. 묶기를 쓰는 모든 스크립트
 * (build:officetels·build:rents·build:officetel-estimates)가 같은 결정을 쓰도록 한 곳에 둔다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { OfficetelOverride } from './group';

export const OFFICETEL_OVERRIDES_PATH = path.join(
  process.cwd(),
  'data-src',
  'officetel-overrides.yaml',
);

/** P11 A-2 사람이 정한 합치기 결정. 파일이 없으면 빈 목록. 형식이 틀리면 오류(지어내지 않음) */
export function parseOfficetelOverrides(text: string): OfficetelOverride[] {
  const raw = (parseYaml(text) as unknown) ?? [];
  if (!Array.isArray(raw)) throw new Error('officetel-overrides.yaml: 맨 위가 목록이어야 해요');
  return raw.map((o: unknown, i) => {
    const x = o as Record<string, unknown>;
    const names = x.names;
    if (!Array.isArray(names) || names.length < 2 || !names.every((n) => typeof n === 'string'))
      throw new Error(`officetel-overrides.yaml ${i + 1}번째: names는 이름 2개 이상`);
    if (typeof x.bjd_code !== 'string' || !/^\d{10}$/.test(x.bjd_code))
      throw new Error(`officetel-overrides.yaml ${i + 1}번째: bjd_code는 10자리 문자열`);
    const d = x.decision ?? null;
    if (d !== null && d !== 'split' && d !== 'merge')
      throw new Error(`officetel-overrides.yaml ${i + 1}번째: decision은 split | merge | null`);
    return {
      names: names as string[],
      bjd_code: x.bjd_code,
      decision: d,
      note: typeof x.note === 'string' ? x.note : '',
    };
  });
}

export function readOfficetelOverrides(
  file: string = OFFICETEL_OVERRIDES_PATH,
): OfficetelOverride[] {
  return fs.existsSync(file) ? parseOfficetelOverrides(fs.readFileSync(file, 'utf8')) : [];
}
