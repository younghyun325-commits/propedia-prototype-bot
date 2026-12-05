/**
 * DS3 문구 파일: 두 줄 제목(title 배열)은 합쳐 20자 이하(공백 제외)·파랑 말(titleHi)이 한 줄 안에 있음,
 * 화면 코드는 모음(plainAll)을 쓰지 않고 자기 화면 문구 파일만(D412 — 묶음 크기).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { plainAll } from '../../src/copy/plainAll';
import { countChars } from '../../src/ui/tokens';

const ROOT = path.resolve(__dirname, '../..');
type Node = Record<string, unknown>;
function titles(o: unknown, p = 'plain'): { path: string; lines: string[]; hi: unknown }[] {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return [];
  const n = o as Node;
  const here = Array.isArray(n.title) ? [{ path: p, lines: n.title as string[], hi: n.titleHi }] : [];
  return [...here, ...Object.entries(n).flatMap(([k, v]) => titles(v, `${p}.${k}`))];
}

describe('DS3 두 줄 제목', () => {
  const all = titles(plainAll);
  // DS13(D605·D610) 홈 제목은 바뀌는 큰 제목(src/content/heroCopy — 3줄, 따로 시험 tests/ds13/hero-copy)이라 두 줄 제목 모음에서 빠짐(11 → 10)
  it('로그인·질문 일곱·가져오기·직접 고르기 제목이 있음', () => {
    expect(all.length).toBeGreaterThanOrEqual(10);
    expect(all.some((t) => t.path.startsWith('plain.home'))).toBe(false);
  });
  it.each(all.map((t) => [t.path, t] as const))('%s: 두 줄 · 20자 이하 · 파랑 말이 한 줄 안', (_p, t) => {
    expect(t.lines.length).toBe(2);
    expect(countChars(t.lines.join(''))).toBeLessThanOrEqual(20);
    expect(typeof t.hi).toBe('string');
    expect(t.lines.some((l) => l.includes(t.hi as string))).toBe(true);
  });
});

describe('DS3 문구 파일 나눔(D412)', () => {
  it('src 안에서 plainAll을 가져오는 곳은 전시·검사용(src/copy)뿐', () => {
    const bad: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name) && !p.includes(`${path.sep}copy${path.sep}`) && /plainAll/.test(fs.readFileSync(p, 'utf8'))) bad.push(path.relative(ROOT, p));
      }
    };
    walk(path.join(ROOT, 'src'));
    expect(bad).toEqual([]);
  });
});
