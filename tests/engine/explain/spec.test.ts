/** A06 설명 문장 자료(src/data/explain/explainSpec.json) = 원본(fact-ids.yaml·explain-banned.yaml·explain-templates.yaml)에서 만든 글, 가드·krw가 순수 함수(파일·fetch 없음) */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPEC_JSON, buildExplainSpec, specText } from '../../../scripts/explain/build';
import { knownFactId } from '../../../src/engine/explain/guard';

const ROOT = path.resolve(__dirname, '..', '..', '..');

describe('A06 explainSpec.json', () => {
  it('원본에서 다시 만든 글과 같다(npm run build:explain), 문제 0', () => {
    const { spec, problems } = buildExplainSpec(ROOT);
    expect(problems).toEqual([]);
    expect(fs.readFileSync(SPEC_JSON(ROOT), 'utf8')).toBe(specText(spec));
  });
  it('엔진 결과 사실 id(listup.*)가 목록에 있고 모르는 id는 거른다', () => {
    for (const id of ['listup.price_margin', 'listup.price_group', 'listup.price_note', 'listup.unknown_count', 'price.est.30.p50', 'gosi.daechi-eunma.stage']) expect(knownFactId(id), id).toBe(true);
    for (const id of ['price.est.84.p51', 'listup.score', 'foo']) expect(knownFactId(id), id).toBe(false);
  });
  it('가드·krw는 순수(fs·fetch·Date·eval·Function 없음) — 브라우저·서버 공용', () => {
    for (const f of ['src/engine/explain/guard.ts', 'src/engine/explain/spec.ts', 'src/engine/shared/krw.ts']) {
      const t = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(t, f).not.toMatch(/node:fs|from 'fs'|\bfetch\(|new Date|Date\.now|\beval\(|new Function/);
    }
  });
});
