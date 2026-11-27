/**
 * P58 받기는 사람이 한 번(verify·build·CI에서 돌지 않음), 빌드·검사는 네트워크 없음, 판정·충족률·목적은 공시지가를 읽지 않음(D209), 페이지 읽기.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { VERIFY_STEPS } from '../scripts/verify';
import { parseFileList, parseLicense } from '../scripts/fetch-land-price';

const ROOT = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');

describe('P58 스크립트 자리', () => {
  it('fetch:land-price는 predev·prebuild·build·verify·verify:quick 어디에도 없다', () => {
    expect(pkg.scripts['fetch:land-price']).toBe('tsx scripts/fetch-land-price.ts');
    for (const k of ['predev', 'prebuild', 'build', 'postbuild', 'verify', 'verify:quick', 'test']) expect(pkg.scripts[k] ?? '', k).not.toContain('fetch:land-price');
    expect(VERIFY_STEPS.map((s) => s.args.join(' ')).join('\n')).not.toContain('fetch:land-price');
    const ci = path.join(ROOT, '.github');
    if (fs.existsSync(ci)) for (const f of fs.readdirSync(ci, { recursive: true }) as string[]) if (/\.ya?ml$/.test(f)) expect(read(path.join('.github', f))).not.toContain('fetch:land-price');
  });
  it('build:land-price는 predev·prebuild, check:land-price는 verify 단계', () => {
    expect(pkg.scripts.predev).toContain('build:land-price');
    expect(pkg.scripts.prebuild).toContain('build:land-price');
    expect(VERIFY_STEPS.some((s) => s.name === 'check:land-price')).toBe(true);
  });
  it('빌드·검사·변환 코드는 네트워크를 쓰지 않는다', () => {
    for (const f of ['scripts/build-land-price.ts', 'scripts/check-land-price.ts', 'scripts/landPrice/compute.ts', 'scripts/landPrice/io.ts', 'scripts/landPrice/gaps.ts']) {
      const t = read(f);
      expect(t, f).not.toMatch(/\bfetch\(|https?\.request|node:https?/);
    }
  });
  it('판정·충족률·목적 코드는 공시지가 자료를 읽지 않는다(D209)', () => {
    for (const f of ['src/engine/fit.ts', 'src/engine/fitCoverage.ts', 'src/domain/purposeView.ts', 'src/domain/prosConsRules.ts', 'src/engine/matchCount.ts', 'src/domain/countData.ts'])
      expect(read(f), f).not.toMatch(/landPrice|land-price|land_price/);
  });
});

describe('P58 데이터셋 페이지 읽기', () => {
  const html = `<tr><td><span title="공시지가_2026년.zip" onclick="javascript:downloadFile('93');">공시지가_2026년.zip</span></td>
    <td><a href="javascript:downloadFile('93');" title="공시지가_2026년.zip"><span>다운로드</span></a></td></tr>
    <tr><td><a href="javascript:downloadFile('32');" title="공시지가_1990년.zip"></a></td></tr>
    <th>이용허락범위</th><td><!-- x -->이용허락범위 제한 없음</td><th>AI유형</th>`;
  it('연도 파일 목록(연도 오름차순, 같은 연도 한 번)과 이용허락범위 글', () => {
    expect(parseFileList(html)).toEqual([
      { year: 1990, fileName: '공시지가_1990년.zip', seq: '32' },
      { year: 2026, fileName: '공시지가_2026년.zip', seq: '93' },
    ]);
    expect(parseLicense(html)).toBe('이용허락범위 제한 없음');
    expect(parseLicense('<p>없음</p>')).toBeNull();
  });
});
