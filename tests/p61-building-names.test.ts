/**
 * P61-1 §2-2 동 이름: 기록 안 임시 id(u1·f1 …)는 화면 글자에 나오지 않는다. 탑은 label → "101동", 없으면 "동 번호 확인 전",
 * 저층부·시설은 label 그대로("어린이집"), 없으면 "부대시설". 은마 결과 파일의 모든 동을 누름 글로 바꿔 본다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MassingFile } from '../src/data/massing';
import { MASSING_NAME_COPY, massingBuildingName, massingPopupText } from '../src/features/map/future/model';

const ROOT = path.resolve(__dirname, '..');
const eunma = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'massing', 'daechi-eunma.json'), 'utf8')) as MassingFile;
const TEMP_ID = /\b[uf]\d+\b/;

describe('P61-1 동 이름(임시 번호 숨김)', () => {
  it('이름 규칙', () => {
    expect(massingBuildingName({ part: 'tower', label: '101' })).toBe('101동');
    expect(massingBuildingName({ part: 'tower' })).toBe('동 번호 확인 전');
    expect(massingBuildingName({ part: 'facility', label: '어린이집' })).toBe('어린이집');
    expect(massingBuildingName({ part: 'podium' })).toBe('부대시설');
    expect(MASSING_NAME_COPY).toEqual({ towerNoLabel: '동 번호 확인 전', facilityNoLabel: '부대시설' });
  });
  it('지시 문구: "동 번호 확인 전 · 약 49층 (조감도로 어림)" · "부대시설 · 약 3층 (조감도로 어림)"', () => {
    expect(massingPopupText({ part: 'tower', floors: 49, base_floors: 0, floors_source: 'rendering_estimate' })).toBe('동 번호 확인 전 · 약 49층 (조감도로 어림)');
    expect(massingPopupText({ part: 'facility', floors: 3, base_floors: 0, floors_source: 'rendering_estimate' })).toBe('부대시설 · 약 3층 (조감도로 어림)');
  });
  it('은마 모든 동의 누름 글에 임시 id(u·f + 숫자)가 없다', () => {
    expect(eunma.features.length).toBeGreaterThan(29);
    for (const f of eunma.features) {
      const t = massingPopupText(f.properties);
      expect(t, f.properties.id).not.toMatch(TEMP_ID);
      expect(t).not.toContain(f.properties.id);
      if (f.properties.part === 'tower' && !f.properties.label) expect(t.startsWith('동 번호 확인 전 · 약 ')).toBe(true);
    }
    const names = eunma.features.filter((f) => f.properties.part !== 'tower').map((f) => massingBuildingName(f.properties));
    expect(names.sort()).toEqual(['부대시설', '부대시설', '부대시설', '부대시설', '부대시설', '어린이집', '유치원']);
  });
  it('화면 코드가 모형 동의 id를 글자로 쓰지 않는다(누름 글은 massingPopupText 한 곳)', () => {
    const map = fs.readFileSync(path.join(ROOT, 'src', 'features', 'map', 'map', 'MapView.tsx'), 'utf8');
    expect(map).toContain('massingPopupText(');
    const model = fs.readFileSync(path.join(ROOT, 'src', 'features', 'map', 'future', 'model.ts'), 'utf8');
    expect(model).not.toMatch(/`\$\{p\.id\}동/);
  });
});
