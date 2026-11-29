// P63-2c §5(D262) 첫 화면 기준선 파일 — 기준 dist 없이 내용(해시 정규화 sha256)으로 비교
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASELINE_FILE, baselineOf, compareFirstScreen, filesFromBaseline, hashedFiles, type FirstScreenBaseline, type FirstScreenFile } from '../scripts/review/firstScreenCompare';

const f = (name: string, text: string, gzip: number): FirstScreenFile => ({ name, file: name, text, gzip });

describe('첫 화면 기준선', () => {
  it('기준선과 같은 내용이면 같음, 한 글자라도 다르면 gzip 증가 0 규칙', () => {
    const base = [f('index-HASH.js', 'a', 100), f('vendor-HASH.js', 'b', 200)];
    const b = baselineOf(base, 'abc1234', 'D262', '시험');
    expect(b.gzip).toBe(300);
    expect(compareFirstScreen(filesFromBaseline(b), hashedFiles(base))).toMatchObject({ same: true, ok: true });
    const grown = compareFirstScreen(filesFromBaseline(b), hashedFiles([f('index-HASH.js', 'a2', 101), base[1]!]));
    expect(grown).toMatchObject({ same: false, ok: false, changed: ['index-HASH.js'] });
    expect(compareFirstScreen(filesFromBaseline(b), hashedFiles([f('index-HASH.js', 'a2', 99), base[1]!])).ok).toBe(true);
  });
  it('저장소의 기준선 파일 = 2f35cdd(D262), 파일마다 sha256·gzip', () => {
    const b = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', BASELINE_FILE), 'utf8')) as FirstScreenBaseline;
    expect(b.commit).toBe('2f35cdd');
    expect(b.decision).toBe('D262');
    expect(b.files.length).toBeGreaterThan(0);
    for (const x of b.files) expect(x.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(b.gzip).toBe(b.files.reduce((s, x) => s + x.gzip, 0));
  });
});
