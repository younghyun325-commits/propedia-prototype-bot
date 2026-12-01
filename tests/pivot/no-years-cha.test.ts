/**
 * A07-0 A-1 "n년 차"는 셈법(지난 해 수 / +1)이 사람마다 달라 새 흐름에 쓰지 않는다 — "준공 후 n년"(계산은 지난 해 수, yearsSince).
 * 범위: 새 화면 코드(src/app)·설명 문장 틀(data-src/explain-templates.yaml → explainSpec.json)·설명 엔진. `/pro` 옛 문구는 그대로 둔다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..', '..');
const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const BAD = /\d*\s*년\s*차/u;

describe('A07-0 새 흐름에 "년 차" 없음', () => {
  it('src/app·src/engine/explain·설명 틀', () => {
    const files = [
      ...walk(path.join(ROOT, 'src', 'app')),
      ...walk(path.join(ROOT, 'src', 'engine', 'explain')),
      path.join(ROOT, 'data-src', 'explain-templates.yaml'),
      path.join(ROOT, 'src', 'data', 'explain', 'explainSpec.json'),
    ].filter((f) => /\.(tsx?|ya?ml|json)$/.test(f));
    const hits = files.filter((f) => BAD.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
    expect(hits).toEqual([]);
  });
  it('T09·T24는 "준공 후 n년"', () => {
    const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'explain', 'explainSpec.json'), 'utf8')) as { templates: { id: string; text: string }[] };
    for (const id of ['T09_newish', 'T24_approved']) expect(spec.templates.find((t) => t.id === id)?.text).toBe('{year}년 준공, 준공 후 {age}년이에요.');
  });
});
