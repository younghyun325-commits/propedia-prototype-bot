/**
 * P58 3-7 관문 H-60(공시지가 데이터 확인): release-gates.yaml open + preview_condition land_price_source_verified.
 * SOURCE.json verified false면 미리보기를 막고, verified true + checked_on이면 조건 통과. 정식 공개는 confirmed 전까지 막음.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { gatePasses, previewConditions, readGates } from '../scripts/check-release';

const ROOT = path.resolve(__dirname, '..');
const tmp: string[] = [];
afterAll(() => {
  for (const d of tmp) fs.rmSync(d, { recursive: true, force: true });
});
function rootWith(source: object | null): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p58-h60-'));
  tmp.push(d);
  if (source) {
    fs.mkdirSync(path.join(d, 'data-src', 'land-price'), { recursive: true });
    fs.writeFileSync(path.join(d, 'data-src', 'land-price', 'SOURCE.json'), JSON.stringify(source));
  }
  return d;
}

describe('P58 H-60', () => {
  const gates = readGates(path.join(ROOT, 'data-src', 'release-gates.yaml'));
  const g = gates.find((x) => x.id === 'H-60')!;
  it('release-gates.yaml에 열린 관문, 보류 가능 + 미리보기 조건', () => {
    expect(g.status).toBe('open');
    expect(g.preview_waivable).toBe(true);
    expect(g.preview_condition).toBe('land_price_source_verified');
  });
  it('지금(verified false): 미리보기 막음, 정식도 막음', () => {
    const c = previewConditions(ROOT);
    expect(c.met.has('land_price_source_verified')).toBe(false);
    expect(c.notes.join('\n')).toContain('H-60');
    expect(gatePasses(g, 'preview', c.met)).toBe(false);
    expect(gatePasses(g, 'release', c.met)).toBe(false);
  });
  it('verified true + checked_on이면 미리보기 조건 통과(checked_on 없으면 막음)', () => {
    expect(previewConditions(rootWith({ verified: true, checked_on: '2026-12-01' })).met.has('land_price_source_verified')).toBe(true);
    expect(previewConditions(rootWith({ verified: true, checked_on: null })).met.has('land_price_source_verified')).toBe(false);
    expect(previewConditions(rootWith(null)).met.has('land_price_source_verified')).toBe(false);
  });
});
