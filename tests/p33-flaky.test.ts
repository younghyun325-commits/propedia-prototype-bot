/**
 * P33 A-1 테스트 실행 설정 고정: 작업자 수 절반(겹치는 무거운 작업이 있어도 시간 초과가 나지 않게), 시간 제한은 늘리지 않음,
 * 건너뛰기(skip)로 덮지 않음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');
const CONFIG = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');

describe('P33 A-1 Vitest 실행 설정', () => {
  it("maxWorkers '50%'와 그 이유 주석", () => {
    expect(CONFIG).toMatch(/maxWorkers: '50%'/);
    expect(CONFIG).toMatch(/P33 A-1/);
  });
  it('시간 제한은 P18 값(30초) 그대로', () => {
    expect(CONFIG).toMatch(/testTimeout: 30_000/);
    expect(CONFIG).not.toMatch(/testTimeout: (?!30_000)/);
  });
  it('테스트를 skip으로 덮지 않는다(조건부 skipIf는 기존 2곳만: review:terms 쓰기 전용·gosi.json 없을 때)', () => {
    const files = fs.readdirSync(path.join(ROOT, 'tests')).filter((f) => /\.test\.tsx?$/.test(f));
    const bad: string[] = [];
    const skipIf: string[] = [];
    for (const f of files) {
      const t = fs.readFileSync(path.join(ROOT, 'tests', f), 'utf8');
      if (/\b(it|test|describe)\.(skip|todo)\(/.test(t)) bad.push(f);
      if (/\.skipIf\(/.test(t)) skipIf.push(f);
    }
    expect(bad).toEqual([]);
    expect(skipIf.sort()).toEqual(['p8-gosi.test.ts', 'review-terms.test.tsx']);
  });
  it('P62 0-1 skipIf 바로 위에 까닭 주석("skip 까닭:")과 다시 켜는 조건이 있다', () => {
    const files = fs.readdirSync(path.join(ROOT, 'tests')).filter((f) => /\.test\.tsx?$/.test(f));
    const missing: string[] = [];
    for (const f of files) {
      const lines = fs.readFileSync(path.join(ROOT, 'tests', f), 'utf8').split('\n');
      lines.forEach((l, i) => {
        if (!/\.skipIf\(/.test(l) || /\/\/ .*\.skipIf/.test(l)) return;
        const above = lines.slice(Math.max(0, i - 3), i).join('\n');
        if (!/skip 까닭:/.test(above) || !/다시 켜는 조건/.test(above)) missing.push(`${f}:${i + 1}`);
      });
    }
    expect(missing).toEqual([]);
  });
});
