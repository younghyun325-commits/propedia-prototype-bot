/**
 * P57 2-3 평면도 결과(complex-floorplans.json)는 첫 화면에서 받지 않는다: 로더는 '평형 정보' 펼친 내용(AreaInfoBody, 지연 묶음)에서만 쓰고,
 * AreaInfoBody는 AreaInfoSection이 동적 import로 받는다. 첫 화면 묶음(엔트리·store·라우터)이 평면도 로더·주소를 가져오지 않는다.
 * 빌드 결과(dist)가 있으면 엔트리 묶음에 주소가 없는지도 본다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');
function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

describe('P57 평면도 결과는 늦게 받기', () => {
  it('loadFloorplans를 가져오는 곳은 AreaInfoBody뿐(정적 import)', () => {
    const users = walk(path.join(ROOT, 'src')).filter((f) => /from ['"][./]+.*loadFloorplans['"]/.test(fs.readFileSync(f, 'utf8')));
    // DS10 S12(D548) 새 상세 평면도 출처 카드(DetailExtraBody — DetailLower가 동적 import로만 받음)
    expect(users.map((f) => path.relative(ROOT, f).replaceAll('\\', '/')).sort()).toEqual(['src/app/v2/list/DetailExtraBody.tsx', 'src/components/area/AreaInfoBody.tsx']);
  });
  it('새 상세 DetailExtraBody는 동적 import로만', () => {
    const users = walk(path.join(ROOT, 'src')).filter((f) => /^import .*DetailExtraBody/m.test(fs.readFileSync(f, 'utf8')));
    expect(users).toEqual([]);
    expect(read('src/app/v2/list/DetailLower.tsx')).toMatch(/import\(['"]\.\/DetailExtraBody['"]\)/);
  });
  it('AreaInfoBody는 동적 import(지연 묶음)', () => {
    const sec = read('src/components/area/AreaInfoSection.tsx');
    expect(sec).toMatch(/import\(['"]\.\/AreaInfoBody['"]\)/);
    expect(sec).not.toMatch(/^import .*AreaInfoBody/m);
  });
  it('빌드 결과가 있으면 엔트리 묶음에 평면도 주소가 없음', () => {
    const dist = path.join(ROOT, 'dist', 'assets');
    if (!fs.existsSync(dist)) return;
    const html = fs.existsSync(path.join(ROOT, 'dist', 'index.html')) ? read('dist/index.html') : '';
    const entry = /assets\/(index-[^"']+\.js)/.exec(html)?.[1];
    if (!entry) return;
    expect(fs.readFileSync(path.join(dist, entry), 'utf8')).not.toContain('complex-floorplans.json');
  });
});
