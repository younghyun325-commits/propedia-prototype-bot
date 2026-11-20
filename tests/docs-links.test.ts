/**
 * P19 I HUMAN_TODO 번호(H-nn) 참조가 깨지지 않았는지. HUMAN_TODO.md에 정의된 번호(굵은 "**H-nn ")만 참조할 수 있고,
 * 3단계(배포 전 필수·배포 후 가능·선택) 안에 있다.
 * P23 B 번호 고정: 번호는 한 번 정하면 바꾸지 않는다(새 항목은 가장 큰 번호 다음, 끝난·지운 번호는 다시 쓰지 않음, 문서 안 순서는 묶음 안에서 자유).
 * 그래서 연속성은 검사하지 않고 (1) 겹치지 않음 (2) 참조가 모두 있음 (3) release-gates.yaml id가 모두 있음만 본다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import YAML from 'yaml';

const ROOT = path.resolve(__dirname, '..');
const todo = fs.readFileSync(path.join(ROOT, 'HUMAN_TODO.md'), 'utf8');
const defined = [...todo.matchAll(/\*\*(H-\d{2}) /g)].map((m) => m[1]!);

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', 'vendor', '.git', '.vite'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(md|ts|tsx|yaml)$/.test(e.name)) out.push(p);
  }
  return out;
}

describe('P19 I HUMAN_TODO 번호', () => {
  it('번호가 겹치지 않는다(연속일 필요는 없다)', () => {
    expect(defined.length).toBeGreaterThan(30);
    const dup = defined.filter((id, i) => defined.indexOf(id) !== i);
    expect(dup).toEqual([]);
    for (const id of defined) expect(id).toMatch(/^H-\d{2}$/);
  });
  it('release-gates.yaml의 id가 모두 HUMAN_TODO에 있고 겹치지 않는다', () => {
    const gates = (YAML.parse(fs.readFileSync(path.join(ROOT, 'data-src', 'release-gates.yaml'), 'utf8')) as { id: string }[]).map((g) => g.id);
    expect(gates.length).toBeGreaterThan(0);
    expect(new Set(gates).size).toBe(gates.length);
    const set = new Set(defined);
    expect(gates.filter((id) => !set.has(id))).toEqual([]);
  });
  it('3단계로 묶여 있고 항목마다 누가·어디서·시간', () => {
    for (const h of ['## 1. 배포 전 필수', '## 2. 배포 후 가능', '## 3. 선택']) expect(todo).toContain(h);
    const items = todo.split('\n- [ ] **H-').slice(1);
    for (const it of items) expect(it, it.slice(0, 40)).toMatch(/대략 \d+분|· \d+분|\d+분\(/);
  });
  it('다른 문서·코드의 H-nn 참조가 모두 HUMAN_TODO에 있다', () => {
    const set = new Set(defined);
    const files = [
      path.join(ROOT, 'REVIEW_CHECKLIST.md'),
      path.join(ROOT, 'CLAUDE.md'),
      // P28.1: docs/plan/V3_PLAN.md는 원본 계획 문서의 사본이라 H 번호가 "예정"(만들 때 최대값 다음 번호를 붙임)이다. 그 파일만 뺀다
      ...walk(path.join(ROOT, 'docs')).filter((f) => path.relative(ROOT, f) !== path.join('docs', 'plan', 'V3_PLAN.md')),
      ...walk(path.join(ROOT, 'src')),
      ...walk(path.join(ROOT, 'scripts')),
      ...walk(path.join(ROOT, 'data-src')),
      ...walk(path.join(ROOT, 'tests')).filter((f) => !f.endsWith('docs-links.test.ts')),
    ];
    const broken: string[] = [];
    let refs = 0;
    for (const f of files) {
      const t = fs.readFileSync(f, 'utf8');
      for (const m of t.matchAll(/\bH-(\d{2})\b/g)) {
        refs++;
        if (!set.has(`H-${m[1]}`)) broken.push(`${path.relative(ROOT, f)}: H-${m[1]}`);
      }
    }
    expect(refs).toBeGreaterThan(20);
    expect(broken).toEqual([]);
  });
  it('DEPLOY_PREP 블로커 목록 = HUMAN_TODO 배포 전 필수', () => {
    const pre = todo.slice(todo.indexOf('## 1. 배포 전 필수'), todo.indexOf('## 2. 배포 후 가능'));
    const preIds = [...pre.matchAll(/\*\*(H-\d{2}) /g)].map((m) => m[1]);
    const deploy = fs.readFileSync(path.join(ROOT, 'docs', 'DEPLOY_PREP.md'), 'utf8');
    const blockers = deploy.slice(deploy.indexOf('## 5.'), deploy.indexOf('## 6.'));
    expect([...blockers.matchAll(/\*\*(H-\d{2})\*\*/g)].map((m) => m[1])).toEqual(preIds);
  });
});
